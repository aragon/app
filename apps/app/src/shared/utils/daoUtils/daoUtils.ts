// Server navigation functions come from the react-server entry (see notFoundUtils): this module is
// also bundled into route handlers such as the sitemap, where the client build of next/navigation
// cannot load.
import { notFound } from 'next/navigation-server';
// biome-ignore lint/style/noRestrictedImports: resolveDaoId, isLinkedAccountPlugin and the address fallback of getDaoDisplayName and getPluginName run in Server Components, where the `@aragon/gov-ui-kit` alias is a 'use client' shim and `addressUtils` is not callable; { strict: false } is passed explicitly below.
import { isAddress } from 'viem';
import {
    daoService,
    type IDao,
    type IDaoPlugin,
    type ILinkedAccountSummary,
    type Network,
    PluginInterfaceType,
} from '@/shared/api/daoService';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import {
    type IDaoPageParams,
    type IPluginInfo,
    PluginType,
} from '@/shared/types';
import { networkUtils } from '../networkUtils';
import { notFoundUtils } from '../notFoundUtils';
import { pluginRegistryUtils } from '../pluginRegistryUtils';
import { versionComparatorUtils } from '../versionComparatorUtils';

export interface IGetDaoPluginsParams {
    /**
     * Only returns the plugins with the specified type when set.
     */
    type?: PluginType;
    /**
     * Only returns the plugin with the specified address when set.
     */
    pluginAddress?: string;
    /**
     * Include sub-plugins in the result.
     * @default false
     */
    includeSubPlugins?: boolean;
    /**
     * Include plugins that belong to the linked accounts in the result.
     * @default false
     */
    includeLinkedAccounts?: boolean;
    /**
     * Only returns the plugin with the specified interfaceType when set.
     */
    interfaceType?: PluginInterfaceType;
    /**
     * Only returns the plugin with the specified slug when set.
     */
    slug?: string;
    /**
     * Only returns plugins with full execute permissions when set to true.
     */
    hasExecute?: boolean;
    /**
     * Keeps plugins the app cannot govern with: those whose interface type the
     * app does not know (unresolved, or added by the backend before the app
     * shipped a plugin for it), and those the backend flags as unsupported
     * (`isSupported: false`, e.g. installed outside the standard OSx flow). They
     * are dropped by default because the app has no UI to render them with. Set
     * this to `true` ONLY for surfaces describing what is installed on-chain
     * (permissions, contract versions), where omitting a contract would give a
     * wrong picture of the DAO.
     * @default false
     */
    includeUnsupported?: boolean;
}

export interface IDaoAvailableUpdates {
    /**
     * Defines if the OSx version can be updated.
     */
    osx: boolean;
    /**
     * Defines if the DAO has plugins that can be updated.
     */
    plugins: boolean;
}

// Interface types this build ships a plugin for. A backend may classify a plugin
// with a type the app has no plugin for yet.
const supportedInterfaceTypes = new Set<string>(
    Object.values(PluginInterfaceType).filter(
        (type) => type !== PluginInterfaceType.UNKNOWN,
    ),
);

class DaoUtils {
    hasPluginBody = (dao?: IDao): boolean =>
        dao?.plugins?.some((p) => p.isBody && this.isSupportedPlugin(p)) ??
        false;

    /**
     * Checks if the DAO has at least one plugin the app can render. Plugins the
     * backend cannot resolve or flags as unsupported are dropped first, so this
     * stays in sync with what `getDaoPlugins` returns — otherwise sections and
     * navigation items would be rendered for a DAO with no usable plugin.
     * Client-side only: the plugin registry is populated on demand.
     */
    hasSupportedPlugins = (dao?: IDao): boolean => {
        const pluginIds =
            dao?.plugins
                ?.filter((plugin) => this.isSupportedPlugin(plugin))
                .map(({ interfaceType }) => interfaceType) ?? [];

        return pluginRegistryUtils.listContainsRegisteredPlugins(pluginIds);
    };

    /**
     * Checks if the plugin has an interface type the app ships a plugin for and
     * the backend did not flag it as unsupported (e.g. installed outside the
     * standard OSx flow). Deliberately a static check on the enum and the
     * backend field, not a plugin-registry lookup: the registry is populated on
     * demand, so a registry lookup here would report every plugin as
     * unsupported during server rendering.
     */
    isSupportedPlugin = (
        plugin: Pick<IDaoPlugin, 'interfaceType' | 'isSupported'>,
    ): boolean =>
        supportedInterfaceTypes.has(plugin.interfaceType) &&
        plugin.isSupported !== false;

    getDaoEns = (dao?: Partial<Pick<IDao, 'ens'>>): string | undefined =>
        dao?.ens != null && dao.ens !== '' ? dao.ens : undefined;

    /**
     * Returns the DAO display name with address fallback when metadata has no usable name. Server safe: page
     * metadata uses it.
     */
    getDaoDisplayName = (dao: {
        name?: IDao['name'];
        address: string;
    }): string => {
        const name = dao.name?.trim();

        return name != null && name !== ''
            ? name
            : this.truncateAddress(dao.address);
    };

    /**
     * Stable identity of a plugin tab, carried in URL filter parameters.
     *
     * A Safe is not installed, so two linked DAOs can share one Safe contract and produce the same
     * address and slug. Those are separate tabs, so a Safe is additionally keyed by the DAO that
     * holds it. Every surface that builds plugin tabs has to agree on this, or a tab selected in a
     * list cannot be found again by the aside or the detail page.
     *
     * A Safe that belongs to no DAO — a Safe workspace account, which is not a plugin and has no `daoAddress` nor
     * root DAO — is keyed by its address and slug alone. The id carries no network: a caller whose tabs span
     * several networks (the workspace members strip) prefixes it with one.
     * @param plugin - Plugin, or plugin-shaped Safe account, to identify.
     * @param rootDaoAddress - Address of the DAO the tab is built for, keying a Safe with no `daoAddress` of its own.
     * @returns The tab id.
     */
    getPluginTabId = (
        plugin: Pick<
            IDaoPlugin,
            'address' | 'slug' | 'interfaceType' | 'daoAddress'
        >,
        rootDaoAddress?: string,
    ): string => {
        const base = `${plugin.address}-${plugin.slug}`;
        const safeDaoAddress = plugin.daoAddress ?? rootDaoAddress;

        return plugin.interfaceType === PluginInterfaceType.SAFE &&
            safeDaoAddress != null
            ? `${base}-${safeDaoAddress}`
            : base;
    };

    /**
     * Returns the custom plugin name, falling back to its contract name. Safe plugins are named by
     * their address because the backend leaves them unnamed and a DAO can hold several.
     */
    getPluginName = (plugin: IDaoPlugin): string => {
        // A DAO can hold several Safes and the backend names none of them, so the address is the
        // only thing that tells two Safe tabs apart.
        if (plugin.interfaceType === PluginInterfaceType.SAFE) {
            return `Safe ${this.truncateAddress(plugin.address)}`;
        }

        return plugin.name || this.getPluginContractName(plugin);
    };

    /**
     * Returns the repository name for contract version labels, falling back to the interface type.
     */
    getPluginContractName = (
        plugin: Pick<IDaoPlugin, 'subdomain' | 'interfaceType'>,
    ): string => {
        if (plugin.subdomain) {
            return this.parsePluginSubdomain(plugin.subdomain);
        }

        return this.parsePluginInterfaceType(plugin.interfaceType);
    };

    /**
     * The process a governance body acts through, out of the given processes.
     *
     * The first match wins. A body configured into two processes
     * resolves to the first plugin based on the plugin order of the DAO
     * @param body - Body to find the process of.
     * @param processes - Processes to look through, e.g. the processes of the DAO the body is installed on.
     * @returns The process the body acts through, or undefined when it belongs to none.
     */
    findPluginProcess = (
        body: IDaoPlugin,
        processes: IDaoPlugin[],
    ): IDaoPlugin | undefined =>
        processes.find(
            (process) =>
                this.isSameAddress(process.address, body.address) ||
                (body.parentPlugin != null &&
                    this.isSameAddress(process.address, body.parentPlugin)) ||
                process.subPlugins?.some((group) =>
                    group.addresses.some((address) =>
                        this.isSameAddress(address, body.address),
                    ),
                ),
        );

    getDaoPlugins = (dao?: IDao, params?: IGetDaoPluginsParams) => {
        const {
            type,
            pluginAddress,
            includeSubPlugins = false,
            includeLinkedAccounts = false,
            interfaceType,
            hasExecute,
            slug,
            includeUnsupported = false,
        } = params ?? {};

        return dao?.plugins?.filter(
            (plugin) =>
                this.filterPluginByAddress(plugin, pluginAddress) &&
                this.filterPluginByType(plugin, type) &&
                this.filterBySubPlugin(plugin, includeSubPlugins) &&
                this.filterByLinkedAccounts(
                    dao?.linkedAccounts,
                    plugin,
                    includeLinkedAccounts,
                ) &&
                this.filterByInterfaceType(plugin, interfaceType) &&
                this.filterByHasExecute(plugin, hasExecute) &&
                this.filterBySlug(plugin, slug) &&
                this.filterBySupported(plugin, includeUnsupported),
        );
    };

    /**
     * Parses the plugin subdomain to a human readable string.
     * @example
     * parsePluginSubdomain('token-voting') -> 'Token Voting'
     * parsePluginSubdomain('lock-to-vote-plugin') -> 'Lock to Vote Plugin'
     * @param subdomain - The subdomain to parse.
     * @returns The parsed subdomain in Title Case.
     */
    parsePluginSubdomain = (subdomain: string): string => {
        const parts = subdomain.split('-');

        return parts
            .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
            .join(' ');
    };

    /**
     * Parses the plugin interface type to a human readable string.
     * @example
     * parsePluginInterfaceType('tokenVoting') -> 'Token Voting'
     * parsePluginInterfaceType('multisig') -> 'Multisig'
     * parsePluginInterfaceType('lockToVote') -> 'Lock to Vote'
     * @param interfaceType - The interface type to parse.
     * @returns The parsed interface type in Title Case.
     */
    parsePluginInterfaceType = (interfaceType: string): string => {
        const parts = interfaceType.split(/(?=[A-Z])/);

        return parts
            .map(
                (part) =>
                    part.charAt(0).toUpperCase() + part.slice(1).toLowerCase(),
            )
            .join(' ');
    };

    hasAvailableUpdates = (dao?: IDao): IDaoAvailableUpdates => {
        const osx = this.hasAvailableOsxUpdate(dao);
        const plugins = this.getAvailablePluginUpdates(dao);

        return { osx, plugins: plugins.length > 0 };
    };

    hasAvailableOsxUpdate = (dao?: IDao): boolean => {
        const { protocolVersion } =
            dao != null ? networkDefinitions[dao.network] : {};

        return versionComparatorUtils.isLessThan(dao?.version, protocolVersion);
    };

    getAvailablePluginUpdates = (dao?: IDao): IDaoPlugin[] => {
        const registeredPlugins =
            pluginRegistryUtils.getPlugins() as IPluginInfo[];
        const availablePluginUpdates = dao?.plugins?.filter((plugin) => {
            // We need to get the registered plugin by subdomain, not by interfaceType!
            // There might be a plugin with the same interfaceType but from different repository, and we don't want to allow updating such plugins.
            const target = registeredPlugins.find(
                (registeredPlugin) =>
                    registeredPlugin.subdomain === plugin.subdomain,
            );

            // Skip plugins that do not pin down to a single registered entry.
            // Preparing the update looks the plugin info up by interfaceType, so
            // both lookups have to agree, otherwise we would prepare the update
            // against the wrong repository.
            // A Safe is not installed from a plugin repository, so it pins down no install version
            // and can never offer an update.
            if (
                target?.installVersion == null ||
                target.id !== plugin.interfaceType
            ) {
                return false;
            }

            return versionComparatorUtils.isLessThan(
                plugin,
                target.installVersion,
            );
        });

        return availablePluginUpdates ?? [];
    };

    /**
     * Resolves the DAO id from the URL parameters of a DAO route, looking ENS names up on the
     * backend. Both segments come straight from the URL, so a value that is not a supported
     * network plus an address or ENS name (bots probing injection payloads, mangled links)
     * renders the 404 page: sending it to the backend only yields a "Bad parameters" rejection
     * that every page would otherwise report as a server error. Server-only: `notFound` is
     * meaningless outside a render, and the DAO pages and their metadata are its only callers.
     */
    resolveDaoId = async (params: IDaoPageParams) => {
        const { addressOrEns, network } = params;

        if (
            !networkUtils.isValidNetwork(network) ||
            !this.isDaoAddressOrEns(addressOrEns)
        ) {
            notFound();
        }

        if (addressOrEns.endsWith('.eth')) {
            const dao = await notFoundUtils.fetchOrNotFound(() =>
                daoService.getDaoByEns({
                    urlParams: { network, ens: addressOrEns },
                }),
            );

            return `${network}-${dao.address}`;
        }

        return `${network}-${addressOrEns}`;
    };

    /**
     * Not strict about the checksum: the backend accepts any casing of a well-formed address,
     * so a lowercase or mis-cased link must keep working.
     */
    private isDaoAddressOrEns = (value: string) =>
        isAddress(value, { strict: false }) || value.endsWith('.eth');

    parseDaoId = (daoId: string) => {
        const lastDash = daoId.lastIndexOf('-');
        const network = daoId.slice(0, lastDash) as Network;
        const address = daoId.slice(lastDash + 1);

        return { network, address };
    };

    /**
     * Checks whether a plugin belongs to a linked account relative to the given DAO context.
     * Server safe.
     */
    isLinkedAccountPlugin = (
        plugin: Pick<IDaoPlugin, 'daoAddress'>,
        dao?: IDao,
    ): boolean =>
        plugin.daoAddress != null &&
        dao != null &&
        !this.isSameAddress(plugin.daoAddress, dao.address);

    /**
     * Server-safe short address, as `addressUtils.truncateAddress` of the kit writes it (`0x1234…abcd`): the
     * value as is when it is not an address.
     */
    private truncateAddress = (address: string): string =>
        isAddress(address, { strict: false })
            ? `${address.slice(0, 6)}…${address.slice(-4)}`
            : address;

    /**
     * Server-safe, case-insensitive address equality.
     */
    private isSameAddress = (addressOne: string, addressTwo: string): boolean =>
        isAddress(addressOne, { strict: false }) &&
        isAddress(addressTwo, { strict: false }) &&
        addressOne.toLowerCase() === addressTwo.toLowerCase();

    /**
     * Returns the `daoId` that should be used for API calls targeting this plugin.
     * For linked account plugins returns `{network}-{plugin.daoAddress}` so the backend
     * queries the correct DAO context; otherwise returns the original `daoId`.
     */
    resolvePluginDaoId = (
        daoId: string,
        plugin: Pick<IDaoPlugin, 'daoAddress'>,
        dao?: IDao,
    ): string => {
        if (!this.isLinkedAccountPlugin(plugin, dao)) {
            return daoId;
        }

        const { network } = this.parseDaoId(daoId);

        return `${network}-${plugin.daoAddress}`;
    };

    getDaoUrl = (
        dao?: Pick<IDao, 'network' | 'address'> & Partial<Pick<IDao, 'ens'>>,
        path?: string,
    ): string | undefined => {
        if (dao == null) {
            return;
        }

        const { network, address } = dao;

        const ensName = this.getDaoEns(dao);
        // biome-ignore lint/plugin/noLegacyDaoUrl: the legacy URL builder
        const baseUrl = `/dao/${network}/${ensName ?? address}`;
        const fullPath = path != null ? `${baseUrl}/${path}` : baseUrl;

        return fullPath;
    };

    /** Member links keep the selected members tab so the member page resolves against the body the member was listed under. */
    withMemberTab = (
        url: string | undefined,
        memberSourceId?: string,
    ): string | undefined =>
        url == null || memberSourceId == null
            ? url
            : `${url}?members=${encodeURIComponent(memberSourceId)}`;

    private filterPluginByAddress = (plugin: IDaoPlugin, address?: string) =>
        address == null ||
        plugin.address.toLowerCase() === address.toLowerCase();

    private filterPluginByType = (plugin: IDaoPlugin, type?: PluginType) =>
        type == null ||
        (type === PluginType.BODY && plugin.isBody) ||
        (type === PluginType.PROCESS && plugin.isProcess);

    private filterBySubPlugin = (
        plugin: IDaoPlugin,
        includeSubPlugins: boolean,
    ) => includeSubPlugins || !plugin.isSubPlugin;

    private filterByLinkedAccounts = (
        linkedAccounts: ILinkedAccountSummary[] | undefined,
        plugin: IDaoPlugin,
        includeLinkedAccounts: boolean,
    ) =>
        includeLinkedAccounts ||
        !linkedAccounts?.some(
            (linkedAccount) =>
                linkedAccount.address.toLowerCase() ===
                plugin.daoAddress?.toLowerCase(),
        );

    private filterByInterfaceType = (
        plugin: IDaoPlugin,
        interfaceType?: PluginInterfaceType,
    ) => interfaceType == null || plugin.interfaceType === interfaceType;

    private filterBySlug = (plugin: IDaoPlugin, slug?: string) =>
        slug == null || plugin.slug === slug;

    private filterByHasExecute = (plugin: IDaoPlugin, hasExecute?: boolean) =>
        !hasExecute || plugin.conditionAddress == null;

    private filterBySupported = (
        plugin: IDaoPlugin,
        includeUnsupported: boolean,
    ) => includeUnsupported || this.isSupportedPlugin(plugin);
}

export const daoUtils = new DaoUtils();
