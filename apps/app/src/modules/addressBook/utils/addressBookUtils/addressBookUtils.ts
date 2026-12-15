import {
    addressEntryKey,
    type IAddressEntry,
    type IAddressPickerGroup,
    validateName,
} from '@aragon/gov-ui-kit';
import { permissionEntityUtils } from '@/modules/settings/utils/permissionEntityUtils';
import type {
    IWorkspace,
    IWorkspaceAlias,
} from '@/modules/workspace/api/workspaceService';
import type { Network } from '@/shared/api/daoService';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { daoUtils } from '@/shared/utils/daoUtils';
import { networkUtils } from '@/shared/utils/networkUtils';

/**
 * The name of a DAO or plugin the app has loaded, for the DAO tier of the address book.
 */
export interface IEntityName {
    address: string;
    network: Network;
    name: string;
}

/**
 * Most names of one workspace an address field offers: the field reads the name of each, so the list stays bounded.
 */
export const maxPickerRowsPerWorkspace = 200;

class AddressBookUtils {
    /**
     * Chain id of a stored network, as used in the keys of the address book: `0` for all networks (`null`), undefined
     * for a network the app no longer knows.
     */
    getChainId = (network: Network | null): number | undefined => {
        if (network === null) {
            return 0;
        }

        return networkUtils.isValidNetwork(network)
            ? networkDefinitions[network].id
            : undefined;
    };

    /**
     * Chain id of the network a page is about: the network of a DAO or account route, else the one of the account the
     * page is scoped to (`scope`, `{network}-{address}`). Undefined elsewhere, e.g. on a page of all accounts, and for
     * a network the app does not know, since the route is parsed, not validated.
     */
    getRouteChainId = (params: {
        network?: string;
        scope?: string;
    }): number | undefined => {
        const { network, scope } = params;
        const routeNetwork =
            network ??
            (scope == null ? undefined : daoUtils.parseDaoId(scope).network);

        return routeNetwork == null
            ? undefined
            : this.getChainId(routeNetwork as Network);
    };

    /**
     * Builds the entries the kit reads, in one pass over the workspaces: the own names of the current workspace (the
     * one the URL names, else the default one), then the names of the other workspaces, the most recently updated first (ties
     * go to the lowest workspace ID), then the names of DAOs and plugins, each on its own network. A key keeps every
     * name, in that order. Every stored name is checked with `validateName` each time, so a name that fails the rules
     * is left out whatever way it was stored. The kit checks every name it shows, those of DAOs included.
     */
    buildEntries = (
        workspaces: IWorkspace[],
        currentWorkspaceId?: string,
        entityNames: readonly IEntityName[] = [],
    ): ReadonlyMap<string, readonly IAddressEntry[]> => {
        const entries = new Map<string, IAddressEntry[]>();
        const current = this.getCurrentWorkspace(
            workspaces,
            currentWorkspaceId,
        );

        // The popover names the open workspace on the source line of its own names.
        for (const alias of this.readAliases(current)) {
            this.addAlias(entries, alias, {
                label: alias.name,
                source: 'workspace',
                sourceLabel: current?.name,
            });
        }

        const others = workspaces
            .filter((workspace) => workspace !== current)
            .flatMap((workspace) =>
                this.readAliases(workspace).map((alias) => ({
                    workspace,
                    alias,
                })),
            )
            .sort(
                (x, y) =>
                    y.alias.updatedAt - x.alias.updatedAt ||
                    (x.workspace.id < y.workspace.id
                        ? -1
                        : x.workspace.id > y.workspace.id
                          ? 1
                          : 0),
            );

        for (const { workspace, alias } of others) {
            this.addAlias(entries, alias, {
                label: alias.name,
                source: 'other-workspace',
                sourceLabel: workspace.name,
            });
        }

        for (const { address, network, name } of entityNames) {
            const chainId = this.getChainId(network);

            if (chainId != null && name.trim().length > 0) {
                this.addKey(entries, addressEntryKey(address, chainId), {
                    label: name,
                    source: 'dao',
                });
            }
        }

        return entries;
    };

    /**
     * The groups an address field offers to pick from: the names of the current workspace, then those of each other
     * workspace, one group per workspace in the order of the registry, each A–Z. Names are read as for the entries:
     * a name that fails the rules, a sentinel or an unknown network is left out. A name for all networks has network 0.
     * Each group holds the first `maxPickerRowsPerWorkspace` names A–Z.
     */
    buildPickerGroups = (
        workspaces: IWorkspace[],
        currentWorkspaceId?: string,
    ): IAddressPickerGroup[] => {
        const current = this.getCurrentWorkspace(
            workspaces,
            currentWorkspaceId,
        );
        const ordered =
            current == null
                ? []
                : [
                      current,
                      ...workspaces.filter(
                          (workspace) => workspace !== current,
                      ),
                  ];

        return ordered.map((workspace) => ({
            id: workspace.id,
            label: workspace.name,
            isCurrent: workspace === current,
            rows: this.readAliases(workspace)
                .sort((x, y) => x.name.localeCompare(y.name))
                .slice(0, maxPickerRowsPerWorkspace)
                .map((alias) => ({
                    address: alias.address,
                    chainId: this.getChainId(alias.network) ?? 0,
                })),
        }));
    };

    /**
     * The workspace the URL names, whose names come first and where a new name is saved. Pages that name none, or an
     * unknown one, run in the default workspace: the first one of the registry.
     */
    getCurrentWorkspace = (
        workspaces: IWorkspace[],
        currentWorkspaceId?: string,
    ): IWorkspace | undefined =>
        workspaces.find((workspace) => workspace.id === currentWorkspaceId) ??
        workspaces[0];

    // The aliases of a stored workspace that can be used: well-formed, with a known network and a name that passes.
    private readAliases = (workspace?: IWorkspace): IWorkspaceAlias[] => {
        const aliases: unknown = workspace?.aliases;

        if (!Array.isArray(aliases)) {
            return [];
        }

        return aliases.filter(
            (alias): alias is IWorkspaceAlias =>
                alias != null &&
                typeof alias.address === 'string' &&
                // A sentinel is never named, even one stored before or planted in the storage.
                !permissionEntityUtils.isUnnameable(alias.address) &&
                typeof alias.name === 'string' &&
                typeof alias.updatedAt === 'number' &&
                this.getChainId(alias.network) != null &&
                validateName(alias.name).ok,
        );
    };

    private addAlias = (
        entries: Map<string, IAddressEntry[]>,
        alias: IWorkspaceAlias,
        entry: IAddressEntry,
    ) => {
        const chainId = this.getChainId(alias.network);

        if (chainId == null) {
            return;
        }

        this.addKey(entries, addressEntryKey(alias.address, chainId), {
            ...entry,
        });
    };

    private addKey = (
        entries: Map<string, IAddressEntry[]>,
        key: string,
        entry: IAddressEntry,
    ) => {
        entries.set(key, [...(entries.get(key) ?? []), entry]);
    };
}

export const addressBookUtils = new AddressBookUtils();
