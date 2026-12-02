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
 * Looks up the name of an address. Resolves `null` when the address has no name, and rejects when the lookup failed:
 * a failure is asked again later, a `null` is not.
 */
export type AddressResolver = (address: string) => Promise<IAddressEntry | null>;

export interface IResolvedAddress {
    /**
     * The name found. It may fail the checks or come from another network: show it only with its `warnings`, as
     * `AddressOutput` does, or use `getResolvedAddressText` for plain text.
     */
    label?: string;
    source?: IAddressEntry['source'];
    sourceLabel?: string;
    /**
     * Network of the entry found: `0` for all networks. Set together with the label.
     */
    chainId?: number;
    networkLabel?: string;
    warnings: AddressWarning[];
    isLoading: boolean;
    isResolved: boolean;
}

export const RESOLVE_TIMEOUT_MS = 10_000;
export const MAX_RESOLVED_ADDRESSES = 5000;
// A failed or timed-out lookup is asked again when the address is next shown after this delay, not before.
export const RETRY_AFTER_FAILURE_MS = 60_000;

// A lookup that failed: the address may be asked again from `retryAt`.
interface IFailedLookup {
    retryAt: number;
}

type CachedResult = IAddressEntry | null | IFailedLookup;

const isFailure = (result?: CachedResult): result is IFailedLookup => result != null && 'retryAt' in result;
const entryOf = (result?: CachedResult) => (result == null || isFailure(result) ? undefined : result);

const NOT_RESOLVED: IResolvedAddress = { warnings: [], isLoading: false, isResolved: true };

const isOwn = (entry: IAddressEntry) => entry.source === 'workspace' || entry.source === 'known-account';

const parseKey = (key: string) => {
    const index = key.lastIndexOf(':');
    const address = key.slice(0, index).toLowerCase();
    const chainId = Number(key.slice(index + 1));

    return index > 0 && addressUtils.isAddress(address) && Number.isInteger(chainId) && chainId >= 0
        ? { address, chainId }
        : undefined;
};

const isSameEntry = (a?: IAddressEntry, b?: IAddressEntry) =>
    a === b ||
    (a != null &&
        b != null &&
        a.label === b.label &&
        a.source === b.source &&
        a.sourceLabel === b.sourceLabel &&
        a.networkLabel === b.networkLabel);

/**
 * Holds the entries of the app and what the resolver returned, and tells each address when its own result changes.
 * One store per provider. It has no React in it, so it can be tested alone.
 */
export class AddressResolutionStore {
    // address (lowercase) => chain id => entry, built from the entries of the app.
    private byAddress = new Map<string, Map<number, IAddressEntry>>();
    // normalised name of your own entries => keys that carry it.
    private ownNames = new Map<string, Set<string>>();
    private entries: ReadonlyMap<string, IAddressEntry> = new Map();

    // What the resolver returned, `null` and failures included, oldest first. Keyed by address only.
    private cache = new Map<string, CachedResult>();
    private pending = new Set<string>();
    private resolver?: AddressResolver;
    // Changes with the resolver, so the results of an older one are ignored.
    private generation = 0;

    // A version per listened address, removed with its last listener so the map holds only shown addresses. Addresses
    // with no listener share one version, so a change between a read and its subscription is still seen.
    private versions = new Map<string, number>();
    private unlistenedVersion = 0;
    private listeners = new Map<string, Set<() => void>>();

    constructor(entries?: ReadonlyMap<string, IAddressEntry>, resolver?: AddressResolver) {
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
     * A number that changes when the result for the address may have changed.
     */
    getVersion = (address: string) => this.versions.get(address) ?? this.unlistenedVersion;

    /**
     * Result for a valid address on a network. Anything else is not resolved and has no label.
     */
    get = (value: string | undefined, chainId?: number): IResolvedAddress => {
        if (value == null || !addressUtils.isAddress(value)) {
            return NOT_RESOLVED;
        }

        const address = value.toLowerCase();
        const isLoading = this.needsResolve(address, chainId);
        // A name saved for another network comes last, after every tier here, ENS included: while ENS is asked, the
        // address waits for it.
        const hit =
            this.pick(address, chainId) ??
            this.fromCache(address) ??
            (isLoading ? undefined : this.pickOtherNetwork(address, chainId));

        if (hit == null) {
            return { warnings: [], isLoading, isResolved: !isLoading };
        }

        const { label, source, sourceLabel, networkLabel } = hit.entry;

        // A blank name is no name.
        if (label.trim().length === 0) {
            return { warnings: [], isLoading: false, isResolved: true };
        }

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
            isLoading: false,
            isResolved: true,
            // The workspace name is shown whatever happens to the name: nothing in it stays hidden.
            ...(sourceLabel != null && { sourceLabel: revealUnsafeCharacters(sourceLabel) }),
            ...(networkLabel != null && { networkLabel: show(networkLabel) }),
        };
    };

    /**
     * Whether the resolver has to be asked about this address: nothing is known for the network and the resolver has
     * no answer for it, or only a failure older than `RETRY_AFTER_FAILURE_MS`.
     */
    needsResolve = (address: string, chainId?: number) =>
        this.resolver != null && !this.hasAnswer(address) && this.pick(address, chainId) == null;

    /**
     * Asks the resolver about the address, with a time limit: once, or again after a failure. The result is ignored
     * when the resolver was replaced in the meantime or when it came after the limit.
     */
    request = (address: string) => {
        const resolver = this.resolver;

        if (resolver == null || this.hasAnswer(address) || this.pending.has(address)) {
            return;
        }

        const generation = this.generation;
        this.pending.add(address);

        let isSettled = false;
        const settle = (entry: CachedResult) => {
            if (isSettled || generation !== this.generation) {
                return;
            }

            isSettled = true;
            clearTimeout(timer);
            this.pending.delete(address);
            this.store(address, entry);
        };

        const fail = () => settle({ retryAt: Date.now() + RETRY_AFTER_FAILURE_MS });
        const timer = setTimeout(fail, RESOLVE_TIMEOUT_MS);

        try {
            resolver(address).then((entry) => settle(entry ?? null), fail);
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

    setEntries = (next: ReadonlyMap<string, IAddressEntry> = new Map()) => {
        if (next === this.entries) {
            return;
        }

        const previous = this.entries;
        const previousOwnNames = this.ownNames;
        const changed = new Set<string>();

        for (const [key, entry] of previous) {
            if (!isSameEntry(entry, next.get(key))) {
                changed.add(key);
            }
        }

        for (const [key, entry] of next) {
            if (!isSameEntry(entry, previous.get(key))) {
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

    private index = (entries: ReadonlyMap<string, IAddressEntry>) => {
        this.entries = entries;
        this.byAddress = new Map();
        this.ownNames = new Map();

        for (const [key, entry] of entries) {
            const parsed = parseKey(key);

            if (parsed == null || !entry?.label) {
                continue;
            }

            const chains = this.byAddress.get(parsed.address) ?? new Map<number, IAddressEntry>();
            chains.set(parsed.chainId, entry);
            this.byAddress.set(parsed.address, chains);

            if (isOwn(entry)) {
                const name = normalizeName(entry.label);
                const keys = this.ownNames.get(name) ?? new Set<string>();
                keys.add(`${parsed.address}:${parsed.chainId}`);
                this.ownNames.set(name, keys);
            }
        }
    };

    // The entry of the first tier that has one: the one for the network, then the one for all networks.
    private pick = (address: string, chainId?: number) => {
        const chains = this.byAddress.get(address);

        if (chains == null) {
            return undefined;
        }

        const candidates = chainId != null && chainId !== 0 ? [chainId, 0] : [0];

        for (const tier of ADDRESS_SOURCE_TIERS) {
            for (const candidate of candidates) {
                const entry = chains.get(candidate);

                if (entry?.source === tier) {
                    return { entry, chainId: candidate };
                }
            }
        }

        return undefined;
    };

    // Your own names are found by address: one saved for another network, the lowest chain id first.
    private pickOtherNetwork = (address: string, chainId?: number) => {
        const here = chainId != null && chainId !== 0 ? [chainId, 0] : [0];
        const [otherNetwork] = [...(this.byAddress.get(address) ?? [])]
            .filter(([chain, entry]) => !here.includes(chain) && entry.source === 'workspace')
            .sort(([a], [b]) => a - b);

        return otherNetwork == null ? undefined : { entry: otherNetwork[1], chainId: otherNetwork[0] };
    };

    // A name or a `null` is kept for the session; a failure until its retry time.
    private hasAnswer = (address: string) => {
        const result = this.cache.get(address);

        return isFailure(result) ? Date.now() < result.retryAt : result !== undefined;
    };

    private fromCache = (address: string) => {
        const entry = entryOf(this.cache.get(address));

        return entry?.label ? { entry, chainId: 0 } : undefined;
    };

    private store = (address: string, result: CachedResult) => {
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
        const candidates = [...(this.byAddress.get(address)?.values() ?? []), entryOf(this.cache.get(address))];

        return candidates.some((entry) => entry != null && !isOwn(entry) && names.has(normalizeName(entry.label)));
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
