import { type AddressNameSource, addressUtils } from '@aragon/gov-ui-kit';
import { zeroAddress } from 'viem';
import {
    type IDaoPlugin,
    type IPermissionEntityRef,
    PermissionEntityExternalBrandId,
} from '@/shared/api/daoService';
import type { IFilterComponentPlugin } from '@/shared/components/pluginFilterComponent';
import type { TranslationFunction } from '@/shared/components/translationsProvider';
import { daoUtils } from '@/shared/utils/daoUtils';
import { ALLOW_FLAG, ANY_ADDR } from '../../constants/permissionSentinels';

/**
 * Classifies a resolved permission entity for display purposes.
 */
export type PermissionEntityType = 'dao' | 'plugin' | 'sentinel' | 'address';

/**
 * Resolved, display-ready representation of a permission `who` / `where` entity.
 */
export interface IPermissionEntity {
    /**
     * Name of the entity (e.g. a DAO name, a plugin name or a sentinel name). Undefined when the entity is only an
     * address: it is then shown by the address widget, which names it from the address book.
     */
    label?: string;
    /**
     * Where the label comes from: `osx` for the own name of a DAO or a plugin, `contract` for a contract's name. None
     * for a label the app writes itself (a sentinel's part, a plugin type, "Safe").
     */
    source?: AddressNameSource;
    /**
     * Short type tag shown next to plugin entities (e.g. `MULTISIG` / `SPP`).
     */
    tag?: string;
    /**
     * The original, unmodified address that was resolved.
     */
    address: string;
    /**
     * Whether the address is an OSx permission sentinel (ANY_ADDR / ALLOW_FLAG)
     * rather than a concrete account.
     */
    isSentinel: boolean;
    /**
     * Entity classification used to pick the right cell visual (avatar / tag /
     * placeholder circle).
     */
    type: PermissionEntityType;
    /**
     * Backend entity layer, when supplied by the permissions endpoint.
     */
    layer?: IPermissionEntityRef['layer'];
    /**
     * Backend lifecycle status, when supplied by the permissions endpoint.
     */
    status?: IPermissionEntityRef['status'];
    /**
     * Avatar source for DAO / linked-account entities.
     */
    avatarSrc?: string;
    /**
     * External voting-body brand identity, mirrored from the backend permission
     * entity enrichment. `safe` marks a Safe process body or external proposer.
     */
    brandId?: IPermissionEntityRef['brandId'];
    /**
     * Secondary detail label shown under the address in the expanded row — the
     * DAO name, or the plugin contract name and version (e.g. `Multisig v1.3`).
     */
    detailName?: string;
    /**
     * Plugin repository name and installed version, when both are available.
     */
    versionName?: string;
}

/**
 * Minimal DAO / linked-account reference used to resolve a permission address to
 * its owning account.
 */
export interface IPermissionAccountRef {
    address: string;
    name: string;
    avatarSrc?: string;
}

type DaoPluginEntries = IFilterComponentPlugin<IDaoPlugin>[];

/**
 * The part an address plays in a permission: the party it is granted to, or the contract it applies to.
 */
export type PermissionEntityRole = 'who' | 'where' | 'condition';

/**
 * The permission sentinel an address is, if any: ANY_ADDR or ALLOW_FLAG.
 */
export type PermissionSentinel = 'anyAddress' | 'allowFlag';

interface IResolvePermissionEntityOptions {
    /**
     * Translates the names of the sentinels.
     */
    t: TranslationFunction;
    /**
     * The part the address plays, which names ANY_ADDR: "Anyone" as the party, "Any contract" as the target.
     * @default who
     */
    role?: PermissionEntityRole;
    /**
     * Installed DAO plugin entries (as returned by `useDaoPlugins`) matched
     * against the address to resolve plugin names and type tags.
     */
    daoPlugins?: DaoPluginEntries;
    /**
     * DAO and linked-account references matched against the address to resolve
     * DAO names and avatars.
     */
    accounts?: IPermissionAccountRef[];
    /**
     * Backend-enriched entity metadata returned with the permission row. When
     * present, this is the source of truth for labels and layers.
     */
    entity?: IPermissionEntityRef;
}

class PermissionEntityUtils {
    /**
     * Resolves a permission `who` / `where` address to a display-ready entity.
     *
     * Resolution order:
     * 1. {@link ANY_ADDR} sentinel -> "Anyone" as the party, "Any contract" as the target.
     * 2. {@link ALLOW_FLAG} sentinel -> "No condition".
     * 3. Backend-enriched permission entity metadata.
     * 4. A matching installed DAO plugin -> the plugin name plus its interface
     *    type as an uppercase tag (e.g. `MULTISIG`) and a `name vX.Y` detail.
     * 5. A matching DAO / linked account -> the account name and avatar.
     * 6. Otherwise -> the truncated address.
     */
    /**
     * The permission sentinel an address is, compared lowercased: the kit validates the checksum before folding the
     * case, so `0XFF…` would not match otherwise.
     */
    getSentinel = (address: string): PermissionSentinel | undefined => {
        const lowerAddress = address.toLowerCase();

        return lowerAddress === ANY_ADDR
            ? 'anyAddress'
            : lowerAddress === ALLOW_FLAG
              ? 'allowFlag'
              : undefined;
    };

    /**
     * Whether an address stands for no address (the zero address) or for any (a permission sentinel): it is never
     * named, edited or held as an account.
     */
    isUnnameable = (address: string): boolean =>
        address.toLowerCase() === zeroAddress ||
        this.getSentinel(address) != null;

    resolvePermissionEntity = (
        address: string,
        options: IResolvePermissionEntityOptions,
    ): IPermissionEntity => {
        const { daoPlugins, accounts, entity, t, role = 'who' } = options;
        const sentinel = this.getSentinel(address);
        const sentinelKey =
            sentinel === 'anyAddress' && role !== 'condition'
                ? role === 'where'
                    ? 'anyContract'
                    : 'anyone'
                : sentinel === 'allowFlag' && role === 'condition'
                  ? 'noCondition'
                  : undefined;

        // The sentinels are named by the part they play here; anywhere else they show as their raw address.
        if (sentinelKey != null) {
            return {
                label: t(`app.settings.permissionSentinel.${sentinelKey}`),
                address,
                isSentinel: true,
                type: 'sentinel',
            };
        }

        if (entity != null) {
            return this.resolveBackendEntity(address, entity, daoPlugins);
        }

        const matchedPlugin = daoPlugins?.find((plugin) =>
            addressUtils.isAddressEqual(plugin.meta.address, address),
        );

        if (matchedPlugin != null) {
            const { meta } = matchedPlugin;
            const label = daoUtils.getPluginName(meta);
            const versionName = this.formatPluginVersion(meta);

            return {
                label,
                source: 'osx',
                tag: meta.interfaceType
                    ? daoUtils
                          .parsePluginInterfaceType(meta.interfaceType)
                          .toUpperCase()
                    : undefined,
                address,
                isSentinel: false,
                type: 'plugin',
                detailName: versionName ?? label,
                versionName,
            };
        }

        const matchedAccount = accounts?.find((account) =>
            addressUtils.isAddressEqual(account.address, address),
        );

        if (matchedAccount != null) {
            return {
                label: matchedAccount.name,
                source: 'osx',
                address,
                isSentinel: false,
                type: 'dao',
                avatarSrc: matchedAccount.avatarSrc,
                detailName: matchedAccount.name,
            };
        }

        return {
            address,
            isSentinel: false,
            type: 'address',
        };
    };

    private resolveBackendEntity = (
        address: string,
        entity: IPermissionEntityRef,
        daoPlugins?: DaoPluginEntries,
    ): IPermissionEntity => {
        // The backend hardcodes a generic label for addresses it cannot resolve;
        // treat it as "no name" so unknowns present as their address instead.
        const backendLabel =
            entity.label !== 'Unknown address' ? entity.label : undefined;
        const label =
            backendLabel ??
            (entity.layer === 'contract' ? 'Unresolved contract' : undefined);
        const tag = entity.interfaceType?.toUpperCase();

        if (entity.brandId === PermissionEntityExternalBrandId.SAFE) {
            return {
                label: 'Safe',
                tag: undefined,
                address,
                isSentinel: false,
                type: 'plugin',
                // `parentPluginName` names the process this body sits in, not the
                // address, so a Safe keeps its own identity as the detail line.
                detailName: 'Safe',
                layer: entity.layer,
                status: entity.status,
                brandId: entity.brandId,
            };
        }

        if (entity.layer === 'dao') {
            return {
                label,
                source: backendLabel == null ? undefined : 'osx',
                address,
                isSentinel: false,
                type: 'dao',
                avatarSrc: entity.avatarSrc,
                detailName: label,
                layer: entity.layer,
                status: entity.status,
                brandId: entity.brandId,
            };
        }

        const matchedPlugin = daoPlugins?.find((plugin) =>
            addressUtils.isAddressEqual(plugin.meta.address, address),
        );
        const versionName =
            matchedPlugin != null
                ? this.formatPluginVersion(matchedPlugin.meta)
                : undefined;

        if (entity.layer === 'processInternal') {
            const bodyInterfaceType = entity.interfaceType;
            const parsedType =
                bodyInterfaceType != null
                    ? daoUtils.parsePluginInterfaceType(bodyInterfaceType)
                    : undefined;
            // The backend hardcodes a generic label for bodies it cannot name.
            // Treat that as "no name" and derive a title from the interface type
            // (front-run until the backend resolves the body's real name).
            const backendName =
                entity.label != null && entity.label !== 'Process internal'
                    ? entity.label
                    : undefined;
            const bodyName = backendName ?? parsedType ?? label;

            return {
                label: bodyName,
                source: backendName == null ? undefined : 'osx',
                // Show a type chip only when the title is a real name — otherwise
                // the derived title already is the type and the chip is redundant.
                tag: backendName ? bodyInterfaceType?.toUpperCase() : undefined,
                address,
                isSentinel: false,
                type: 'plugin',
                detailName: versionName ?? entity.parentPluginName ?? bodyName,
                versionName,
                layer: entity.layer,
                status: entity.status,
                brandId: entity.brandId,
            };
        }

        if (
            entity.layer === 'topLevelPlugin' ||
            entity.layer === 'historicalPlugin'
        ) {
            const backendLabelIsRawType =
                entity.interfaceType != null &&
                entity.label === entity.interfaceType;
            const pluginLabel =
                backendLabelIsRawType && matchedPlugin != null
                    ? daoUtils.getPluginName(matchedPlugin.meta)
                    : label;

            return {
                label: pluginLabel,
                // A raw interface type is no name: the plugin's own name replaces it when the plugin is known.
                source: (
                    backendLabelIsRawType
                        ? matchedPlugin != null
                        : backendLabel != null
                )
                    ? 'osx'
                    : undefined,
                tag,
                address,
                isSentinel: false,
                type: 'plugin',
                detailName:
                    versionName ??
                    (pluginLabel !== label
                        ? pluginLabel
                        : (entity.parentPluginName ?? pluginLabel)),
                versionName,
                layer: entity.layer,
                status: entity.status,
                brandId: entity.brandId,
            };
        }

        return {
            label,
            // Only the contract and condition layers are contracts the backend names; any other layer (an external
            // actor, an unknown address) may be a wallet, so its label says no source.
            source:
                backendLabel != null &&
                (entity.layer === 'contract' || entity.layer === 'condition')
                    ? 'contract'
                    : undefined,
            address,
            isSentinel: false,
            type: 'address',
            layer: entity.layer,
            status: entity.status,
            brandId: entity.brandId,
        };
    };

    private formatPluginVersion = (plugin: IDaoPlugin): string | undefined => {
        const { release, build } = plugin;

        if (release != null && build != null) {
            const name = daoUtils.getPluginContractName(plugin);
            return `${name} v${release}.${build}`;
        }

        return undefined;
    };
}

export const permissionEntityUtils = new PermissionEntityUtils();
