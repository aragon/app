import { addressUtils, normalizeName, validateName } from '@aragon/gov-ui-kit';
import { permissionEntityUtils } from '@/modules/settings/utils/permissionEntityUtils';
import type { IResource, Network } from '@/shared/api/daoService';
import { networkUtils } from '@/shared/utils/networkUtils';
import type {
    IWorkspaceAccount,
    IWorkspaceAccountDetails,
    IWorkspaceAlias,
    IWorkspaceAliasDetails,
} from '../../api/workspaceService/domain';

export interface IWorkspaceAliasInput extends IWorkspaceAliasDetails {
    address: string;
    name: string;
    network: Network | null;
    /**
     * Network of the saved name being edited, when it differs from `network`: the name moves from there, it is not
     * copied.
     */
    previousNetwork?: Network | null;
}

/**
 * An address the workspace names: an alias, or an account with its name.
 */
export interface INamedAddress {
    address: string;
    name: string;
}

const aliasKeys = ['address', 'name', 'network', 'updatedAt'];
const detailKeys = ['description', 'avatar', 'links'];
const linkKeys = ['name', 'url'];
// An IPFS URI of a CIDv0 (base58btc) or a CIDv1 (base32), nothing else.
const avatarPattern = /^ipfs:\/\/(Qm[1-9A-HJ-NP-Za-km-z]{44}|b[a-z2-7]{50,})$/;

class WorkspaceAliasUtils {
    /**
     * Most aliases a workspace holds.
     */
    readonly maxAliasesPerWorkspace = 500;

    /**
     * Longest name read from a file. Names are checked against the stricter rules of `validateName` when the address
     * book is built, this only bounds what is stored.
     */
    readonly maxStoredNameLength = 200;

    /**
     * Bounds of the details of a name, checked on import and on every write.
     */
    readonly maxDescriptionLength = 480;
    /**
     * Longest name of a workspace or of an account in its forms. A saved name is held to `validateName` instead.
     */
    readonly maxDisplayNameLength = 128;
    readonly maxLinks = 10;
    readonly maxLinkNameLength = 128;
    readonly maxLinkUrlLength = 2048;
    readonly maxAvatarLength = 128;

    /**
     * Reads the aliases of an imported workspace. Records are rebuilt from the known fields, anything else rejects the
     * file. Names are not judged here: every stored name is checked again each time the address book is built. Of two
     * names for the same address and network, the newer one is kept (the later one in the file on a tie).
     *
     * @param value - The `aliases` of a file.
     * @param importedAt - Time of the import, the latest `updatedAt` an alias can claim.
     * @throws {Error} when the value is not a valid list of aliases.
     */
    parse = (value: unknown, importedAt: number): IWorkspaceAlias[] => {
        if (!Array.isArray(value)) {
            throw new Error('The aliases of a workspace must be a list.');
        }

        if (value.length > this.maxAliasesPerWorkspace) {
            throw new Error(
                `A workspace holds at most ${this.maxAliasesPerWorkspace} aliases.`,
            );
        }

        const byKey = new Map<string, IWorkspaceAlias>();

        for (const record of value) {
            const alias = this.parseAlias(record, importedAt);
            const key = this.buildKey(alias);
            const stored = byKey.get(key);

            if (stored == null || alias.updatedAt >= stored.updatedAt) {
                byKey.set(key, alias);
            }
        }

        return [...byKey.values()];
    };

    /**
     * Saves a name and its details: one per address and network, so it replaces the one already saved for them. With
     * `previousNetwork`, the edited name moves from that network. The address is stored in checksum format.
     *
     * @throws {Error} when the alias, or the number of aliases, is not valid.
     */
    upsert = (
        aliases: IWorkspaceAlias[],
        input: IWorkspaceAliasInput,
        now: number,
    ): IWorkspaceAlias[] => {
        const { name, network, previousNetwork } = input;
        const address = this.parseAddress(input.address);
        this.parseNetwork(network);

        const result = validateName(name);

        if (!result.ok) {
            throw new Error(`The name is not valid (${result.reason}).`);
        }

        const key = this.buildKey({ address, network });
        const previousKey =
            previousNetwork === undefined
                ? key
                : this.buildKey({ address, network: previousNetwork });
        const alias: IWorkspaceAlias = {
            ...this.parseDetails(input),
            address,
            name,
            network,
            updatedAt: now,
        };

        const others = aliases.filter(
            (stored) => ![key, previousKey].includes(this.buildKey(stored)),
        );

        if (others.length >= this.maxAliasesPerWorkspace) {
            throw new Error(
                `A workspace holds at most ${this.maxAliasesPerWorkspace} aliases.`,
            );
        }

        return [...others, alias];
    };

    /**
     * Saves the name and details of an account as the alias of its address on its network. A name you already saved for
     * that address and network is kept, never replaced.
     *
     * @throws {Error} when the details are not valid, or the workspace holds too many names.
     */
    addAccount = (
        aliases: IWorkspaceAlias[],
        account: Pick<IWorkspaceAccount, 'address' | 'network'>,
        details?: IWorkspaceAccountDetails,
    ): IWorkspaceAlias[] => {
        const { address, network } = account;
        // A saved name that breaks the rules is not in the address book: it does not count as saved.
        const saved = this.find(
            aliases.filter((alias) => validateName(alias.name).ok),
            address,
            network,
            { exact: true },
        );

        return details == null || saved != null
            ? aliases
            : this.upsert(
                  aliases,
                  { ...details, address, network },
                  Date.now(),
              );
    };

    /**
     * Whether links go over the store's limits: their number, or the length of a name or URL.
     */
    exceedsLinkLimits = (links: IResource[] = []) =>
        links.length > this.maxLinks ||
        links.some(
            (link) =>
                link.name.length > this.maxLinkNameLength ||
                link.url.length > this.maxLinkUrlLength,
        );

    /**
     * The name of an address on a network as the address book shows it: the one saved for the network, else the one
     * for all networks. With `exact`, only the one saved for the network.
     */
    find = (
        aliases: IWorkspaceAlias[] = [],
        address?: string,
        network?: Network,
        options?: { exact?: boolean },
    ): IWorkspaceAlias | undefined => {
        const named = aliases.filter(
            (alias) =>
                address != null &&
                addressUtils.isAddressEqual(alias.address, address),
        );

        return (
            named.find((alias) => alias.network === network) ??
            (options?.exact
                ? undefined
                : named.find((alias) => alias.network == null))
        );
    };

    remove = (
        aliases: IWorkspaceAlias[],
        params: Pick<IWorkspaceAliasInput, 'address' | 'network'>,
    ) => {
        const key = this.buildKey(params);

        return aliases.filter((alias) => this.buildKey(alias) !== key);
    };

    /**
     * Another address the workspace already gives this name (an alias or an account), compared as the address book
     * compares names.
     */
    findSameName = <TNamed extends INamedAddress>(
        named: TNamed[],
        params: Pick<IWorkspaceAliasInput, 'address' | 'name'>,
    ): TNamed | undefined => {
        const name = normalizeName(params.name);

        return named.find(
            (alias) =>
                !addressUtils.isAddressEqual(alias.address, params.address) &&
                normalizeName(alias.name) === name,
        );
    };

    /**
     * A named address that starts and ends like this one (the same first and last 4 characters) but is another
     * address: the shape of an address poisoning attempt.
     */
    findLookAlike = <TNamed extends INamedAddress>(
        named: TNamed[],
        address: string,
    ): TNamed | undefined => {
        const shape = this.buildShape(address);

        return named.find(
            (alias) =>
                !addressUtils.isAddressEqual(alias.address, address) &&
                this.buildShape(alias.address) === shape,
        );
    };

    private buildShape = (address: string) => {
        const hex = address.slice(2).toLowerCase();

        return `${hex.slice(0, 4)}…${hex.slice(-4)}`;
    };

    private parseAlias = (
        record: unknown,
        importedAt: number,
    ): IWorkspaceAlias => {
        if (
            record == null ||
            typeof record !== 'object' ||
            Array.isArray(record)
        ) {
            throw new Error('An alias must be an object.');
        }

        const keys = Object.keys(record);

        if (
            !aliasKeys.every((key) => keys.includes(key)) ||
            !keys.every((key) => [...aliasKeys, ...detailKeys].includes(key))
        ) {
            throw new Error('An alias has missing or unknown fields.');
        }

        const { address, name, network, updatedAt } = record as Record<
            string,
            unknown
        >;

        if (
            typeof name !== 'string' ||
            name.length > this.maxStoredNameLength
        ) {
            throw new Error('The name of an alias must be a short text.');
        }

        if (
            typeof updatedAt !== 'number' ||
            !Number.isFinite(updatedAt) ||
            updatedAt < 0
        ) {
            throw new Error('The time of an alias must be a positive number.');
        }

        return {
            ...this.parseDetails(record),
            address: this.parseAddress(address),
            name,
            network: this.parseNetwork(network),
            updatedAt: Math.min(updatedAt, importedAt),
        };
    };

    /**
     * The details of a record, each checked against its bounds: text, an IPFS avatar, http or https links. The
     * workspace's own details are held to the same bounds.
     *
     * @throws {Error} when a detail is not valid.
     */
    parseDetails = (record: object): IWorkspaceAliasDetails => {
        const { description, avatar, links } = record as Record<
            string,
            unknown
        >;

        if (
            description !== undefined &&
            (typeof description !== 'string' ||
                description.length > this.maxDescriptionLength)
        ) {
            throw new Error('The description of an alias is not valid.');
        }

        if (
            avatar !== undefined &&
            (typeof avatar !== 'string' ||
                avatar.length > this.maxAvatarLength ||
                !avatarPattern.test(avatar))
        ) {
            throw new Error('The avatar of an alias must be an IPFS URI.');
        }

        if (
            links !== undefined &&
            (!Array.isArray(links) || links.length > this.maxLinks)
        ) {
            throw new Error('The links of an alias are not valid.');
        }

        return {
            ...(description !== undefined && { description }),
            ...(avatar !== undefined && { avatar }),
            ...(links !== undefined && { links: links.map(this.parseLink) }),
        };
    };

    private parseLink = (value: unknown): IResource => {
        const { name, url } = (value ?? {}) as Record<string, unknown>;
        const isValid =
            typeof value === 'object' &&
            Object.keys(value as object).every((key) =>
                linkKeys.includes(key),
            ) &&
            typeof name === 'string' &&
            name.length <= this.maxLinkNameLength &&
            typeof url === 'string' &&
            url.length <= this.maxLinkUrlLength &&
            URL.canParse(url) &&
            ['http:', 'https:'].includes(new URL(url).protocol);

        if (!isValid) {
            throw new Error('A link of an alias is not valid.');
        }

        return { name: name as string, url: url as string };
    };

    // A mixed-case address must match its checksum; an all-lowercase one is accepted and checksummed. A sentinel
    // (the zero address, ANY_ADDR, ALLOW_FLAG) stands for no address or for any: it is never named.
    private parseAddress = (value: unknown): string => {
        if (
            typeof value !== 'string' ||
            !addressUtils.isAddress(value, { strict: true })
        ) {
            throw new Error('The address of an alias is not valid.');
        }

        if (permissionEntityUtils.isUnnameable(value)) {
            throw new Error('A sentinel address cannot be named.');
        }

        return addressUtils.getChecksum(value);
    };

    private parseNetwork = (value: unknown): Network | null => {
        if (value === null) {
            return null;
        }

        if (!networkUtils.isValidNetwork(value)) {
            throw new Error('The network of an alias is not supported.');
        }

        return value as Network;
    };

    private buildKey = (
        params: Pick<IWorkspaceAliasInput, 'address' | 'network'>,
    ) => `${params.address.toLowerCase()}:${params.network ?? ''}`;
}

export const workspaceAliasUtils = new WorkspaceAliasUtils();
