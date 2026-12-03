import { addressUtils } from '../../utils';
import {
    ADDRESS_SOURCE_TIERS,
    type AddressWarning,
    checkLabel,
    type IAddressEntry,
    normalizeName,
    revealUnsafeCharacters,
} from './addressLabelUtils';

/**
 * Looks up the names of an address. Resolves an empty list when the address has none, and rejects when the lookup
 * failed: a failure is asked again sooner than an answer.
 */
export type AddressResolver = (address: string) => Promise<readonly IAddressEntry[]>;

export interface IResolvedName {
    /**
     * The name. It may fail the checks or come from another network: show it only with its `warnings`, as
     * `AddressOutput` does, or use `getResolvedAddressText` for plain text.
     */
    label: string;
    source: IAddressEntry['source'];
    sourceLabel?: string;
    /**
     * Network the name was saved for: `0` for all networks.
     */
    chainId: number;
    networkLabel?: string;
    /**
     * Set when the entity chose the name for itself: show it marked.
     */
    isSelfReported?: boolean;
    warnings: AddressWarning[];
}

export interface IResolvedAddress {
    /**
     * Every name of the address, best first: the first one is its title.
     */
    names: IResolvedName[];
    /**
     * Whether the resolver is asked about an address it never answered for. More names may follow.
     */
    isLoading: boolean;
}

export const RESOLVE_TIMEOUT_MS = 10_000;
export const MAX_RESOLVED_ADDRESSES = 5000;
// A failed or timed-out lookup is asked again when the address is next shown after this delay, not before.
export const RETRY_AFTER_FAILURE_MS = 60_000;
// An answer of the resolver is used as it is for this long. After that it still shows, and is asked again when needed.
export const RESOLVED_FRESH_MS = 10 * 60_000;

// What the resolver last answered (none yet after a failure), and until when the address is not asked again.
interface ICachedResult {
    entries?: readonly IAddressEntry[];
    freshUntil: number;
}

const NOT_RESOLVED: IResolvedAddress = { names: [], isLoading: false };

// A blank name is no name.
const hasName = (entry?: IAddressEntry): entry is IAddressEntry => (entry?.label?.trim().length ?? 0) > 0;

const isOwn = (entry: IAddressEntry) => entry.source === 'workspace' || entry.source === 'known-account';
const tierOf = (entry: IAddressEntry) => ADDRESS_SOURCE_TIERS.indexOf(entry.source);

const parseKey = (key: string) => {
    const index = key.lastIndexOf(':');
    const address = key.slice(0, index).toLowerCase();
    const chainId = Number(key.slice(index + 1));

    return index > 0 && addressUtils.isAddress(address) && Number.isInteger(chainId) && chainId >= 0
        ? { address, chainId }
        : undefined;
};

const isSameEntry = (a: IAddressEntry, b: IAddressEntry) =>
    a === b ||
    (a.label === b.label &&
        a.source === b.source &&
        a.sourceLabel === b.sourceLabel &&
        a.networkLabel === b.networkLabel &&
        a.isSelfReported === b.isSelfReported);

const isSameList = (a: readonly IAddressEntry[] = [], b: readonly IAddressEntry[] = []) =>
    a === b || (a.length === b.length && a.every((entry, index) => isSameEntry(entry, b[index] as IAddressEntry)));

// The networks whose names count as names here: the given one, then all networks.
const networksHere = (chainId?: number) => (chainId != null && chainId !== 0 ? [chainId, 0] : [0]);

interface IHit {
    entry: IAddressEntry;
    chainId: number;
}

/**
 * Holds the entries of the app and what the resolver returned, and tells each address when its own names change.
 * One store per provider. It has no React in it, so it can be tested alone.
 */
export class AddressResolutionStore {
    // address (lowercase) => chain id => entries, built from the entries of the app.
    private byAddress = new Map<string, Map<number, readonly IAddressEntry[]>>();
    // normalised name of your own entries => keys that carry it.
    private ownNames = new Map<string, Set<string>>();
    private entries: ReadonlyMap<string, readonly IAddressEntry[]> = new Map();

    // What the resolver returned, failures included, oldest first. Keyed by address only.
    private cache = new Map<string, ICachedResult>();
    private pending = new Set<string>();
    private resolver?: AddressResolver;
    // Changes with the resolver, so the results of an older one are ignored.
    private generation = 0;

    // A version per listened address, removed with its last listener so the map holds only shown addresses. Addresses
    // with no listener share one version, so a change between a read and its subscription is still seen.
    private versions = new Map<string, number>();
    private unlistenedVersion = 0;
    private listeners = new Map<string, Set<() => void>>();

    constructor(entries?: ReadonlyMap<string, readonly IAddressEntry[]>, resolver?: AddressResolver) {
        this.resolver = resolver;
        this.index(entries ?? new Map());
    }

    subscribe = (address: string, listener: () => void) => {
        const listeners = this.listeners.get(address) ?? new Set();
        if (listeners.size === 0) {
            this.versions.set(address, this.unlistenedVersion);
        }
        listeners.add(listener);
        this.listeners.set(address, listeners);

        return () => {
            listeners.delete(listener);
            if (listeners.size === 0) {
                this.listeners.delete(address);
                this.versions.delete(address);
            }
        };
    };

    /**
     * A number that changes when the names of the address may have changed.
     */
    getVersion = (address: string) => this.versions.get(address) ?? this.unlistenedVersion;

    /**
     * Names of a valid address on a network, best first: every tier for the network, then for all networks, then
     * your own names saved for another network. Anything else has no name.
     * @param full Whether the full list is wanted (a popover, the alias form), not only the first name.
     */
    get = (value: string | undefined, chainId?: number, full = false): IResolvedAddress => {
        if (value == null || !addressUtils.isAddress(value)) {
            return NOT_RESOLVED;
        }

        const address = value.toLowerCase();
        const isLoading = this.needsResolve(address, chainId, full) && !this.hasAnswer(address);
        const hits = [...this.localHits(address, chainId), ...this.resolvedHits(address)].sort(
            (a, b) => tierOf(a.entry) - tierOf(b.entry),
        );
        // A name saved for another network comes last, after ENS: while ENS is asked for the first time, it waits.
        const otherNetworkHits = isLoading ? [] : this.otherNetworkHits(address, chainId);

        const names = [...hits, ...otherNetworkHits].map((hit) => this.toName(hit, address, chainId));

        return { names, isLoading };
    };

    /**
     * Whether the resolver has to be asked about this address: it has no fresh answer, and the full list is wanted or
     * no name is known here (for the network or all networks).
     */
    needsResolve = (address: string, chainId?: number, full = false) =>
        this.resolver != null && !this.isFresh(address) && (full || this.localHits(address, chainId).length === 0);

    /**
     * Asks the resolver about the address, with a time limit, unless it has a fresh answer or is already asked. The
     * result is ignored when the resolver was replaced in the meantime or when it came after the limit.
     */
    request = (address: string) => {
        const resolver = this.resolver;

        if (resolver == null || this.isFresh(address) || this.pending.has(address)) {
            return;
        }

        const generation = this.generation;
        this.pending.add(address);

        let isSettled = false;
        const settle = (entries: readonly IAddressEntry[] | undefined, freshFor: number) => {
            if (isSettled || generation !== this.generation) {
                return;
            }

            isSettled = true;
            clearTimeout(timer);
            this.pending.delete(address);
            // A failure keeps the last answer, if any.
            this.store(address, {
                entries: entries ?? this.cache.get(address)?.entries,
                freshUntil: Date.now() + freshFor,
            });
        };

        const fail = () => settle(undefined, RETRY_AFTER_FAILURE_MS);
        const timer = setTimeout(fail, RESOLVE_TIMEOUT_MS);

        try {
            resolver(address).then((entries) => settle(entries ?? [], RESOLVED_FRESH_MS), fail);
        } catch {
            fail();
        }
    };

    setResolver = (resolver?: AddressResolver) => {
        if (resolver === this.resolver) {
            return;
        }

        this.resolver = resolver;
        this.generation += 1;
        this.cache.clear();
        this.pending.clear();
        this.notify(new Set(this.listeners.keys()));
    };

    setEntries = (next: ReadonlyMap<string, readonly IAddressEntry[]> = new Map()) => {
        if (next === this.entries) {
            return;
        }

        const previous = this.entries;
        const previousOwnNames = this.ownNames;
        const changed = new Set<string>();

        for (const key of new Set([...previous.keys(), ...next.keys()])) {
            if (!isSameList(previous.get(key), next.get(key))) {
                changed.add(key);
            }
        }

        this.index(next);

        const addresses = new Set<string>();
        for (const key of changed) {
            const parsed = parseKey(key);
            if (parsed != null) {
                addresses.add(parsed.address);
            }
        }

        // A change of your own names can add or remove `same-name-as-yours` on shown names of others.
        const changedNames = new Set<string>();
        for (const name of new Set([...previousOwnNames.keys(), ...this.ownNames.keys()])) {
            const before = previousOwnNames.get(name);
            const after = this.ownNames.get(name);
            if (before?.size !== after?.size || [...(before ?? [])].some((key) => !after?.has(key))) {
                changedNames.add(name);
            }
        }

        if (changedNames.size > 0) {
            for (const address of this.listeners.keys()) {
                if (this.hasCandidateNamed(address, changedNames)) {
                    addresses.add(address);
                }
            }
        }

        this.notify(addresses);
    };

    private index = (entries: ReadonlyMap<string, readonly IAddressEntry[]>) => {
        this.entries = entries;
        this.byAddress = new Map();
        this.ownNames = new Map();

        for (const [key, list] of entries) {
            const parsed = parseKey(key);
            const named = (list ?? []).filter(hasName);

            if (parsed == null || named.length === 0) {
                continue;
            }

            const chains = this.byAddress.get(parsed.address) ?? new Map<number, readonly IAddressEntry[]>();
            chains.set(parsed.chainId, named);
            this.byAddress.set(parsed.address, chains);

            for (const entry of named.filter(isOwn)) {
                const name = normalizeName(entry.label);
                const keys = this.ownNames.get(name) ?? new Set<string>();
                keys.add(`${parsed.address}:${parsed.chainId}`);
                this.ownNames.set(name, keys);
            }
        }
    };

    // The entries of the app for the network, then for all networks, each tier in that order, then in the app's order.
    private localHits = (address: string, chainId?: number): IHit[] => {
        const chains = this.byAddress.get(address);

        return ADDRESS_SOURCE_TIERS.flatMap((tier) =>
            networksHere(chainId).flatMap((network) =>
                (chains?.get(network) ?? [])
                    .filter((entry) => entry.source === tier)
                    .map((entry) => ({ entry, chainId: network })),
            ),
        );
    };

    // Your own names saved for another network, the lowest chain id first.
    private otherNetworkHits = (address: string, chainId?: number): IHit[] => {
        const here = networksHere(chainId);

        return [...(this.byAddress.get(address) ?? [])]
            .filter(([network]) => !here.includes(network))
            .sort(([a], [b]) => a - b)
            .flatMap(([network, entries]) =>
                entries.filter((entry) => entry.source === 'workspace').map((entry) => ({ entry, chainId: network })),
            );
    };

    // The resolver's names are for all networks. A stale answer still shows until a new one comes.
    private resolvedHits = (address: string): IHit[] =>
        (this.cache.get(address)?.entries ?? []).filter(hasName).map((entry) => ({ entry, chainId: 0 }));

    private toName = (hit: IHit, address: string, chainId?: number): IResolvedName => {
        const { label, source, sourceLabel, networkLabel, isSelfReported } = hit.entry;
        const checked = checkLabel(hit.entry);
        // A name that fails the checks still shows, with a warning and its unsafe characters made visible.
        const show = checked.ok ? (text: string) => text : revealUnsafeCharacters;
        const failure: AddressWarning = !checked.ok && checked.isAddressLike ? 'address-like-name' : 'invalid-label';
        const warnings: AddressWarning[] = checked.ok ? [...checked.warnings] : [failure];

        if (checked.ok && this.isNameOfSomeoneElseThatMatchesYours(hit.entry, address)) {
            warnings.push('same-name-as-yours');
        }

        // The same address can be another contract on another network. With no network known there is nothing to
        // compare with: the name shows as found.
        if (chainId != null && chainId !== 0 && hit.chainId !== 0 && hit.chainId !== chainId) {
            warnings.push('other-network');
        }

        return {
            label: show(label),
            source,
            chainId: hit.chainId,
            warnings,
            // The workspace name is shown whatever happens to the name: nothing in it stays hidden.
            ...(sourceLabel != null && { sourceLabel: revealUnsafeCharacters(sourceLabel) }),
            ...(networkLabel != null && { networkLabel: show(networkLabel) }),
            ...(isSelfReported === true && { isSelfReported }),
        };
    };

    // Whether the resolver answered, now or before, even if the answer is stale.
    private hasAnswer = (address: string) => this.cache.get(address)?.entries != null;

    // An answer is fresh for `RESOLVED_FRESH_MS`, a failure for `RETRY_AFTER_FAILURE_MS`.
    private isFresh = (address: string) => Date.now() < (this.cache.get(address)?.freshUntil ?? 0);

    private store = (address: string, result: ICachedResult) => {
        // Set again, so a retried address counts as the newest.
        this.cache.delete(address);
        this.cache.set(address, result);

        if (this.cache.size > MAX_RESOLVED_ADDRESSES) {
            const oldest = this.cache.keys().next().value;
            if (oldest != null) {
                this.cache.delete(oldest);
            }
        }

        this.notify(new Set([address]));
    };

    // Your name for this address on any network is yours for this address: it is found by address.
    private isNameOfSomeoneElseThatMatchesYours = (entry: IAddressEntry, address: string) => {
        if (isOwn(entry)) {
            return false;
        }

        const keys = this.ownNames.get(normalizeName(entry.label));

        return keys != null && ![...keys].some((key) => key.startsWith(`${address}:`));
    };

    private hasCandidateNamed = (address: string, names: Set<string>) => {
        const candidates = [
            ...[...(this.byAddress.get(address)?.values() ?? [])].flat(),
            ...this.resolvedHits(address).map((hit) => hit.entry),
        ];

        return candidates.some((entry) => !isOwn(entry) && names.has(normalizeName(entry.label)));
    };

    private notify = (addresses: Set<string>) => {
        for (const address of addresses) {
            const listeners = this.listeners.get(address);

            if (listeners == null) {
                this.unlistenedVersion += 1;
                continue;
            }

            this.versions.set(address, this.getVersion(address) + 1);
            for (const listener of listeners) {
                listener();
            }
        }
    };
}
