import { addressUtils } from '@aragon/gov-ui-kit';
import type {
    IDao,
    IDaoPermission,
    IDaoPlugin,
    IPermissionEntityRef,
} from '@/shared/api/daoService';
import { PermissionEntityExternalBrandId } from '@/shared/api/daoService';
import type { IFilterComponentPlugin } from '@/shared/components/pluginFilterComponent';
import type { TranslationFunction } from '@/shared/components/translationsProvider';
import { permissionNameUtils } from '@/shared/utils/permissionNameUtils';
import { ALLOW_FLAG } from '../../constants/permissionSentinels';
import type {
    IPermissionGraph,
    IPermissionGraphEdge,
    IPermissionGraphNode,
} from '../../types';
import { conditionTypeUtils, NO_CONDITION } from '../conditionTypeUtils';
import {
    type IPermissionAccountRef,
    type PermissionEntityRole,
    permissionEntityUtils,
} from '../permissionEntityUtils';

const GOVERNING_BODY_ACTOR_NODE_PREFIX = 'governing-body-actor';

/**
 * Condition contracts are already conveyed as the `if …` label on the
 * permission edge, so rendering them as their own graph node is pure
 * duplication. Drop any permission whose actor or target *is* a condition
 * contract from the graph (the condition annotation on real permissions is
 * unaffected). `unknown` / unresolved `contract` endpoints stay because page
 * selection hides only DAO-granted and true subplugin-touching rows.
 */
const isGraphExcludedEndpoint = (entity?: IPermissionEntityRef): boolean =>
    entity?.layer === 'condition';

export interface IBuildPermissionGraphParams {
    rows: IDaoPermission[];
    dao: IDao;
    daoPlugins?: IFilterComponentPlugin<IDaoPlugin>[];
    accountRefs?: IPermissionAccountRef[];
    t: TranslationFunction;
}

type IResolveNodeContext = Omit<IBuildPermissionGraphParams, 'rows'>;

// A node is one address, except a sentinel: one node per part it plays, so "Anyone" and "Any contract" never merge.
const getNodeId = (address: string, role: PermissionEntityRole) =>
    permissionEntityUtils.getSentinel(address) == null
        ? address.toLowerCase()
        : `${address.toLowerCase()}-${role}`;

const resolveNode = (
    address: string,
    context: IResolveNodeContext,
    enrichedEntity: IPermissionEntityRef | undefined,
    role: PermissionEntityRole,
): IPermissionGraphNode => {
    const { dao, daoPlugins, accountRefs, t } = context;
    const id = getNodeId(address, role);

    // A sentinel first: no DAO, account or backend label can rename it.
    if (permissionEntityUtils.getSentinel(address) != null) {
        const { label } = permissionEntityUtils.resolvePermissionEntity(
            address,
            { t, role },
        );

        return { id, kind: 'actor', label, address, role };
    }

    if (addressUtils.isAddressEqual(address, dao.address)) {
        const account = accountRefs?.find((item) =>
            addressUtils.isAddressEqual(item.address, address),
        );

        return {
            id,
            kind: 'dao',
            label: account?.name ?? (dao.name || undefined),
            avatarSrc: account?.avatarSrc ?? dao.avatar ?? undefined,
            address,
        };
    }

    const linkedAccount = accountRefs?.find((item) =>
        addressUtils.isAddressEqual(item.address, address),
    );

    if (linkedAccount != null) {
        return {
            id,
            kind: 'linkedDao',
            label: linkedAccount.name,
            avatarSrc: linkedAccount.avatarSrc,
            address,
        };
    }

    if (enrichedEntity?.layer === 'dao') {
        // No name: the node is only its address, shown through the widget.
        const label =
            enrichedEntity.label === 'Unknown address'
                ? undefined
                : (enrichedEntity.label ?? undefined);

        return {
            id,
            kind: 'linkedDao',
            label,
            avatarSrc: enrichedEntity.avatarSrc,
            address,
        };
    }

    const entity = permissionEntityUtils.resolvePermissionEntity(address, {
        daoPlugins,
        accounts: accountRefs,
        entity: enrichedEntity,
        t,
        role,
    });

    if (entity.type === 'plugin') {
        const isOsxPlugin =
            entity.brandId !== PermissionEntityExternalBrandId.SAFE &&
            (entity.layer == null ||
                entity.layer === 'topLevelPlugin' ||
                entity.layer === 'historicalPlugin' ||
                entity.versionName != null);

        return {
            id,
            kind: 'plugin',
            label: entity.label,
            tag: isOsxPlugin ? 'OSx' : entity.tag,
            versionName: entity.versionName,
            layer: entity.layer,
            status: entity.status,
            brandId: entity.brandId,
            address,
        };
    }

    return {
        id,
        kind: 'actor',
        label: entity.label,
        layer: entity.layer,
        status: entity.status,
        brandId: entity.brandId,
        address,
    };
};

interface IResolveEdgeOptions {
    sourceId?: string;
}

const getGoverningBodyActorNodeId = (row: IDaoPermission): string =>
    [GOVERNING_BODY_ACTOR_NODE_PREFIX, row.whoAddress, row.whereAddress]
        .map((part) => part.toLowerCase())
        .join('-');

// A permission acting *on* a governance body (a top-level or historical OSx
// plugin). Its actor renders as a per-body node keyed by (who, where), so every
// permission the same actor holds on that body stacks into one node — and the
// ANY_ADDR quantifier never collapses across different bodies.
const targetsGovernanceBody = (row: IDaoPermission): boolean =>
    row.where?.layer === 'topLevelPlugin' ||
    row.where?.layer === 'historicalPlugin';

const resolveGoverningBodyActorNode = (
    row: IDaoPermission,
    context: IResolveNodeContext,
): IPermissionGraphNode => {
    const baseNode = resolveNode(row.whoAddress, context, row.who, 'who');
    // DAO and linked-DAO actors identify canonically by address, so the same
    // DAO never duplicates across the governance bodies it holds permissions
    // on. Every other actor keeps its per-body synthetic id.
    const isDaoActor = baseNode.kind === 'dao' || baseNode.kind === 'linkedDao';
    const id = isDaoActor ? baseNode.id : getGoverningBodyActorNodeId(row);
    const isMultisigMembers =
        baseNode.brandId !== PermissionEntityExternalBrandId.SAFE &&
        row.who?.interfaceType?.toLowerCase() === 'multisig';

    if (!isMultisigMembers) {
        return { ...baseNode, id };
    }

    return {
        id,
        kind: 'actor',
        // A multisig plugin always has a name; the short address only covers a body the backend could not name.
        label: context.t('app.settings.permissionsGraph.membersOf', {
            name:
                baseNode.label ??
                addressUtils.truncateAddress(baseNode.address),
        }),
        layer: baseNode.layer,
        status: baseNode.status,
        brandId: baseNode.brandId,
        address: row.whoAddress,
    };
};

const resolveEdge = (
    row: IDaoPermission,
    options: IResolveEdgeOptions = {},
): IPermissionGraphEdge => {
    const { sourceId } = options;
    const conditionAddress = row.conditionAddress ?? ALLOW_FLAG;
    const conditionType = conditionTypeUtils.resolveConditionType(
        conditionAddress,
        row.condition,
    );
    const conditionLabel = conditionTypeUtils.getConditionLabel(conditionType);

    const whoAddress = row.whoAddress.toLowerCase();
    const whereAddress = row.whereAddress.toLowerCase();
    const conditionNodeAddress = conditionAddress.toLowerCase();

    return {
        id: `${row.permissionId}-${whoAddress}-${whereAddress}-${conditionNodeAddress}`,
        source: sourceId ?? getNodeId(row.whoAddress, 'who'),
        target: getNodeId(row.whereAddress, 'where'),
        permissionName: permissionNameUtils.getPermissionName(row.permissionId),
        permissionDisplayName: permissionNameUtils.getPermissionDisplayName(
            row.permissionId,
        ),
        conditionLabel:
            conditionType === NO_CONDITION ? undefined : conditionLabel,
        row,
    };
};

export const buildPermissionGraph = (
    params: IBuildPermissionGraphParams,
): IPermissionGraph => {
    const { rows, ...context } = params;
    const nodesById = new Map<string, IPermissionGraphNode>();

    const ensureNode = (
        address: string,
        entity: IPermissionEntityRef | undefined,
        role: PermissionEntityRole,
    ): void => {
        const id = getNodeId(address, role);

        if (!nodesById.has(id)) {
            nodesById.set(id, resolveNode(address, context, entity, role));
        }
    };

    const graphRows = rows.filter(
        (row) =>
            !isGraphExcludedEndpoint(row.who) &&
            !isGraphExcludedEndpoint(row.where),
    );

    const edges: IPermissionGraphEdge[] = [];

    for (const row of graphRows) {
        if (!targetsGovernanceBody(row)) {
            ensureNode(row.whoAddress, row.who, 'who');
            ensureNode(row.whereAddress, row.where, 'where');
            edges.push(resolveEdge(row));
            continue;
        }

        const actorNode = resolveGoverningBodyActorNode(row, context);
        if (!nodesById.has(actorNode.id)) {
            nodesById.set(actorNode.id, actorNode);
        }
        ensureNode(row.whereAddress, row.where, 'where');
        edges.push(resolveEdge(row, { sourceId: actorNode.id }));
    }

    return { nodes: [...nodesById.values()], edges };
};
