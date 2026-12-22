import {
    AddressOutput,
    Avatar,
    DaoAvatar,
    InteractiveAncestorContext,
    Tag,
} from '@aragon/gov-ui-kit';
import type { NodeProps } from '@xyflow/react';
import classNames from 'classnames';
import { PermissionEntityExternalBrandId } from '@/shared/api/daoService';
import { useTranslations } from '@/shared/components/translationsProvider';
import type { IPermissionGraphNode, PermissionNodeKind } from '../../types';
import { permissionEntityUtils } from '../../utils/permissionEntityUtils';
import { MembersAvatarIcon, SafeAccountAvatar } from '../permissionEntityIcons';
import { PermissionGraphHandles } from './permissionGraphHandles';
import type {
    IPermissionFlowNode,
    PermissionNodeSelectionRole,
} from './permissionGraphNodeTypes';

const SUBTITLE_KEY: Record<PermissionNodeKind, string> = {
    dao: 'app.settings.daoPermissionsPage.graphView.node.dao',
    linkedDao: 'app.settings.daoPermissionsPage.graphView.node.linkedDao',
    plugin: 'app.settings.daoPermissionsPage.graphView.node.plugin',
    actor: 'app.settings.daoPermissionsPage.graphView.node.actor',
};

const SELECTION_LABEL_KEY: Record<PermissionNodeSelectionRole, string> = {
    who: 'app.settings.daoPermissionsPage.graphView.node.who',
    where: 'app.settings.daoPermissionsPage.graphView.node.where',
};

type PermissionNodeTypeInput = Pick<
    IPermissionGraphNode,
    'kind' | 'layer' | 'status'
>;

export const getPermissionNodeTypeKey = (
    data: PermissionNodeTypeInput,
): string => {
    if (data.kind === 'plugin') {
        if (data.status === 'uninstalled') {
            return 'app.settings.daoPermissionsPage.graphView.node.uninstalledPlugin';
        }

        if (data.status === 'historical' || data.layer === 'historicalPlugin') {
            return 'app.settings.daoPermissionsPage.graphView.node.historicalPlugin';
        }
    }

    return SUBTITLE_KEY[data.kind];
};

export const PermissionGraphNode: React.FC<NodeProps<IPermissionFlowNode>> = ({
    data,
}) => {
    const { t } = useTranslations();
    const {
        kind,
        label,
        tag,
        avatarSrc,
        brandId,
        address,
        role,
        selectionRole,
        active,
        dimmed,
    } = data;
    const isDaoKind = kind === 'dao' || kind === 'linkedDao';
    const isSafeBody = brandId === PermissionEntityExternalBrandId.SAFE;
    // "Anyone" is ANY_ADDR as the party only; as the target it is "Any contract", with no members icon.
    const isAnyoneActor =
        kind === 'actor' &&
        role === 'who' &&
        permissionEntityUtils.getSentinel(address) === 'anyAddress';
    const isSelected = selectionRole != null || active === true;
    const subtitleKey = getPermissionNodeTypeKey(data);
    return (
        <div
            className={classNames(
                'relative transition-opacity',
                dimmed === true && 'opacity-30',
            )}
        >
            {selectionRole != null && (
                <span className="absolute top-px left-0 -translate-y-full rounded-t-md border border-b-0 border-surface-selected bg-surface-primary px-inset-item-flat py-inset-tight type-caption--unstepped text-surface-secondary uppercase">
                    {t(SELECTION_LABEL_KEY[selectionRole])}
                </span>
            )}
            <div
                className={classNames(
                    'flex min-w-64 cursor-pointer items-center justify-between gap-group border bg-surface-primary px-inset-item-flat py-inset-item-flat transition-state hover:border-surface-hover-graph-node',
                    // biome-ignore lint/plugin/noPrimitiveColors: no shadow role has the lg size
                    isSelected && 'border-surface-selected shadow-primary-lg',
                    selectionRole != null
                        ? 'rounded-surface rounded-tl-none'
                        : 'rounded-surface',
                    !isSelected &&
                        'border-surface-default-graph-node shadow-raised',
                )}
            >
                <InteractiveAncestorContext.Provider value={true}>
                    <PermissionGraphHandles />
                    <div className="flex min-w-0 flex-col gap-tight--fixed-2">
                        {/* A named node shows its name; one that is only an address shows it through the widget. */}
                        {label != null ? (
                            <span className="truncate text-surface-primary">
                                {label}
                            </span>
                        ) : (
                            <AddressOutput
                                address={address}
                                className="text-surface-primary"
                            />
                        )}
                        <span className="truncate type-supporting--compact-detail text-surface-secondary">
                            {data.versionName ?? t(subtitleKey)}
                        </span>
                    </div>
                    {isDaoKind && (
                        <DaoAvatar
                            name={label}
                            size="sm"
                            src={avatarSrc ?? undefined}
                        />
                    )}
                    {isSafeBody && <SafeAccountAvatar />}
                    {kind === 'plugin' && !isSafeBody && tag != null && (
                        <Tag
                            className="self-start"
                            label={tag}
                            variant="primary"
                        />
                    )}
                    {isAnyoneActor && !isSafeBody && <MembersAvatarIcon />}
                    {kind === 'actor' && !isSafeBody && !isAnyoneActor && (
                        <Avatar size="sm" />
                    )}
                </InteractiveAncestorContext.Provider>
            </div>
        </div>
    );
};
