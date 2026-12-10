import { act, render, renderHook } from '@testing-library/react';
import { memo, type ReactNode } from 'react';
import { addressEntryKey } from './addressLabelUtils';
import { AddressNetworkProvider } from './addressNetworkProvider';
import {
    AddressResolutionContext,
    AddressResolutionProvider,
    type AddressResolver,
    type IAddressEntry,
} from './addressResolutionProvider';
import {
    AddressResolutionStore,
    type IResolvedAddress,
    RESOLVE_TIMEOUT_MS,
    RESOLVED_FRESH_MS,
    RETRY_AFTER_FAILURE_MS,
} from './addressResolutionStore';
import { useFallbackName, useResolveAddress } from './useResolveAddress';
import { useResolveAddressText, useResolveAddressTexts } from './useResolveAddressText';

describe('address resolution', () => {
    const a = '0xd8da6bf26964af9d7eed9e03e53415d37aa96045';
    const b = '0x1111111111111111111111111111111111111111';
    const c = '0x2222222222222222222222222222222222222222';

    const own = (label: string, extra?: Partial<IAddressEntry>): IAddressEntry => ({
        label,
        source: 'workspace',
        ...extra,
    });
    const other = (label: string, extra?: Partial<IAddressEntry>): IAddressEntry => ({
        label,
        source: 'other-workspace',
        sourceLabel: 'Workspace C',
        ...extra,
    });
    type Entries = ReadonlyMap<string, readonly IAddressEntry[]>;
    // Rows that share a key are names of the same key, in the order given.
    const entriesOf = (...rows: [string, number, IAddressEntry][]): Entries => {
        const entries = new Map<string, IAddressEntry[]>();
        for (const [address, chainId, entry] of rows) {
            const key = addressEntryKey(address, chainId);
            entries.set(key, [...(entries.get(key) ?? []), entry]);
        }
        return entries;
    };

    // The first name of an address, what most places show, with the loading state.
    const titleOf = ({ names, isLoading }: IResolvedAddress) => ({ ...names[0], isLoading });

    const wrapper =
        (props: { entries?: Entries; resolve?: AddressResolver; chainId?: number }) =>
        ({ children }: { children: ReactNode }) => (
            <AddressResolutionProvider entries={props.entries} resolve={props.resolve}>
                <AddressNetworkProvider chainId={props.chainId}>{children}</AddressNetworkProvider>
            </AddressResolutionProvider>
        );

    const hook = (address: string | undefined, props: Parameters<typeof wrapper>[0] = {}, chainId?: number) =>
        renderHook(() => titleOf(useResolveAddress(address, chainId)), { wrapper: wrapper(props) });
    const list = (address: string, props: Parameters<typeof wrapper>[0] = {}, chainId?: number, full = false) =>
        renderHook(() => useResolveAddress(address, chainId, { full }), { wrapper: wrapper(props) });

    afterEach(() => {
        jest.useRealTimers();
    });

    describe('lookup', () => {
        it('returns an entry at once and never calls resolve', () => {
            const resolve = jest.fn();
            const { result } = hook(a, { entries: entriesOf([a, 0, own('Treasury')]), resolve });
            expect(result.current).toMatchObject({
                label: 'Treasury',
                source: 'workspace',
                chainId: 0,
                warnings: [],
                isLoading: false,
            });
            expect(resolve).not.toHaveBeenCalled();
        });

        it('is blind to the case of the address, in entries and in the lookup', () => {
            const entries = new Map([[`${a.toUpperCase().replace('0X', '0x')}:0`, [own('Treasury')]]]);
            const { result } = hook(a.toUpperCase().replace('0X', '0x'), { entries });
            expect(result.current.label).toBe('Treasury');
        });

        it.each([undefined, 'You', 'vitalik.eth', '0x1234'])('never resolves %p', (value) => {
            const resolve = jest.fn();
            const { result } = hook(value, { resolve });
            expect(result.current).toEqual({ isLoading: false });
            expect(resolve).not.toHaveBeenCalled();
        });

        it('resolves nothing without a provider or with an empty one', () => {
            const bare = renderHook(() => useResolveAddress(a));
            expect(bare.result.current).toEqual({ names: [], isLoading: false });
            const empty = renderHook(() => useResolveAddress(a), {
                wrapper: ({ children }) => <AddressResolutionProvider>{children}</AddressResolutionProvider>,
            });
            expect(empty.result.current).toEqual({ names: [], isLoading: false });
        });

        it('ignores an entry without a label', () => {
            const { result } = hook(a, { entries: entriesOf([a, 0, { label: '', source: 'workspace' }]) });
            expect(result.current).toEqual({ isLoading: false });
        });
    });

    describe('lazy resolution', () => {
        it('calls resolve once for 100 components and updates all of them', async () => {
            let finish: (entry: readonly IAddressEntry[]) => void = () => undefined;
            const resolve = jest.fn(
                () =>
                    new Promise<readonly IAddressEntry[]>((res) => {
                        finish = res;
                    }),
            );
            const seen: string[] = [];
            const Row = () => {
                const { names, isLoading } = useResolveAddress(a);
                seen.push(`${names[0]?.label ?? '-'}:${isLoading}`);
                return null;
            };
            render(
                <AddressResolutionProvider resolve={resolve}>
                    {Array.from({ length: 100 }, (_, i) => (
                        // biome-ignore lint/suspicious/noArrayIndexKey: fixed list in a test
                        <Row key={i} />
                    ))}
                </AddressResolutionProvider>,
            );
            expect(resolve).toHaveBeenCalledTimes(1);
            expect(seen.every((s) => s === '-:true')).toBe(true);

            seen.length = 0;
            await act(async () => finish([{ label: 'vitalik.eth', source: 'ens' }]));
            expect(seen.length).toBeGreaterThanOrEqual(100);
            expect(seen.every((s) => s === 'vitalik.eth:false')).toBe(true);
            expect(resolve).toHaveBeenCalledTimes(1);
        });

        it('entries beat the resolved cache, and removing an entry falls back to it', async () => {
            const resolve = jest.fn().mockResolvedValue([{ label: 'vitalik.eth', source: 'ens' }]);
            const Probe = ({ entries }: { entries?: Entries }) => (
                <AddressResolutionProvider entries={entries} resolve={resolve}>
                    <Show address={a} />
                </AddressResolutionProvider>
            );
            const out: { current?: string } = {};
            const Show = ({ address }: { address: string }) => {
                out.current = useResolveAddress(address).names[0]?.label;
                return null;
            };
            const { rerender } = render(<Probe />);
            await act(async () => undefined);
            expect(out.current).toBe('vitalik.eth');

            rerender(<Probe entries={entriesOf([a, 0, own('Treasury')])} />);
            expect(out.current).toBe('Treasury');

            rerender(<Probe entries={new Map()} />);
            expect(out.current).toBe('vitalik.eth');
            expect(resolve).toHaveBeenCalledTimes(1);
        });

        it('falls back to a first resolve call when an entry that was never resolved is removed', async () => {
            const resolve = jest.fn().mockResolvedValue([{ label: 'vitalik.eth', source: 'ens' }]);
            const out: { current?: string } = {};
            const Show = () => {
                out.current = useResolveAddress(a).names[0]?.label;
                return null;
            };
            const tree = (entries?: Entries) => (
                <AddressResolutionProvider entries={entries} resolve={resolve}>
                    <Show />
                </AddressResolutionProvider>
            );
            const { rerender } = render(tree(entriesOf([a, 0, own('Treasury')])));
            expect(resolve).not.toHaveBeenCalled();
            rerender(tree(new Map()));
            await act(async () => undefined);
            expect(resolve).toHaveBeenCalledTimes(1);
            expect(out.current).toBe('vitalik.eth');
        });

        it.each([
            ['an empty list', () => Promise.resolve([])],
            ['a rejection', () => Promise.reject(new Error('boom'))],
            [
                'a throw',
                () => {
                    throw new Error('boom');
                },
            ],
        ])('ends unresolved without a label on %s, with no second call', async (_name, resolver) => {
            const resolve = jest.fn(resolver as AddressResolver);
            const { result, rerender } = hook(a, { resolve });
            await act(async () => undefined);
            expect(result.current).toEqual({ isLoading: false });
            for (let i = 0; i < 20; i++) {
                rerender();
            }
            await act(async () => undefined);
            expect(resolve).toHaveBeenCalledTimes(1);
        });

        // Remounts the same rows under one provider, as a page shown again does.
        const remountable = (resolve: AddressResolver) => {
            const Show = () => <>{useResolveAddress(a).names[0]?.label ?? '-'}</>;
            const tree = (isShown: boolean) => (
                <AddressResolutionProvider resolve={resolve}>{isShown && <Show />}</AddressResolutionProvider>
            );
            const view = render(tree(true));
            const showAgain = async () => {
                view.rerender(tree(false));
                view.rerender(tree(true));
                await act(async () => undefined);
            };

            return { view, showAgain };
        };

        it('keeps an answer for 10 minutes, then asks again and shows the old one meanwhile', async () => {
            jest.useFakeTimers();
            const resolve = jest
                .fn()
                .mockResolvedValueOnce([{ label: 'old.eth', source: 'ens' }])
                .mockReturnValueOnce(new Promise(() => undefined));
            const { view, showAgain } = remountable(resolve);
            await act(async () => undefined);

            jest.advanceTimersByTime(RESOLVED_FRESH_MS - 1);
            await showAgain();
            expect(resolve).toHaveBeenCalledTimes(1);

            jest.advanceTimersByTime(1);
            await showAgain();
            expect(resolve).toHaveBeenCalledTimes(2);
            expect(view.container.textContent).toBe('old.eth');
        });

        it('keeps the last answer when asking again fails', async () => {
            jest.useFakeTimers();
            const resolve = jest
                .fn()
                .mockResolvedValueOnce([{ label: 'old.eth', source: 'ens' }])
                .mockRejectedValue(new Error('rpc down'));
            const { view, showAgain } = remountable(resolve);
            await act(async () => undefined);

            jest.advanceTimersByTime(RESOLVED_FRESH_MS);
            await showAgain();
            expect(resolve).toHaveBeenCalledTimes(2);
            expect(view.container.textContent).toBe('old.eth');

            // A failure waits the retry delay, not 10 minutes.
            jest.advanceTimersByTime(RETRY_AFTER_FAILURE_MS);
            await showAgain();
            expect(resolve).toHaveBeenCalledTimes(3);
        });

        it('asks again after a failure, once the retry delay passed, and shows the name found', async () => {
            jest.useFakeTimers();
            const resolve = jest
                .fn()
                .mockRejectedValueOnce(new Error('rpc down'))
                .mockResolvedValue([{ label: 'vitalik.eth', source: 'ens' }]);
            const { view, showAgain } = remountable(resolve);
            await act(async () => undefined);
            expect(view.container.textContent).toBe('-');

            // Shown again before the delay: not asked.
            await showAgain();
            expect(resolve).toHaveBeenCalledTimes(1);

            jest.advanceTimersByTime(RETRY_AFTER_FAILURE_MS);
            await showAgain();
            expect(resolve).toHaveBeenCalledTimes(2);
            expect(view.container.textContent).toBe('vitalik.eth');
        });

        it('asks a failing resolver at most once per retry delay, however often the address renders', async () => {
            jest.useFakeTimers();
            const resolve = jest.fn().mockRejectedValue(new Error('rpc down'));
            const { showAgain } = remountable(resolve);
            await act(async () => undefined);

            for (let minute = 1; minute <= 3; minute++) {
                for (let i = 0; i < 10; i++) {
                    await showAgain();
                }
                expect(resolve).toHaveBeenCalledTimes(minute);
                jest.advanceTimersByTime(RETRY_AFTER_FAILURE_MS);
            }
        });

        it('asks again after a timeout, once the retry delay passed', async () => {
            jest.useFakeTimers();
            const resolve = jest
                .fn()
                .mockReturnValueOnce(new Promise(() => undefined))
                .mockResolvedValue([{ label: 'vitalik.eth', source: 'ens' }]);
            const { view, showAgain } = remountable(resolve);
            await act(() => {
                jest.advanceTimersByTime(RESOLVE_TIMEOUT_MS);
            });
            expect(view.container.textContent).toBe('-');

            jest.advanceTimersByTime(RETRY_AFTER_FAILURE_MS);
            await showAgain();
            expect(view.container.textContent).toBe('vitalik.eth');
        });

        it('gives up after 10 s and ignores a late result', async () => {
            jest.useFakeTimers();
            let finish: (entry: readonly IAddressEntry[]) => void = () => undefined;
            const resolve = jest.fn(
                () =>
                    new Promise<readonly IAddressEntry[]>((res) => {
                        finish = res;
                    }),
            );
            const { result } = hook(a, { resolve });
            expect(result.current.isLoading).toBe(true);
            await act(() => {
                jest.advanceTimersByTime(10_000);
            });
            expect(result.current).toEqual({ isLoading: false });
            await act(async () => finish([{ label: 'late.eth', source: 'ens' }]));
            expect(result.current.label).toBeUndefined();
            expect(resolve).toHaveBeenCalledTimes(1);
        });

        it('treats a resolver that never settles as unresolved', async () => {
            jest.useFakeTimers();
            const { result } = hook(a, { resolve: () => new Promise(() => undefined) });
            await act(() => {
                jest.advanceTimersByTime(10_001);
            });
            expect(result.current.isLoading).toBe(false);
        });
    });

    describe('ordered list', () => {
        it('lists every name, by tier: yours (network, then all), other workspaces, DAO, ENS; none for another network', async () => {
            const entries = entriesOf(
                [a, 137, own('Polygon thing')],
                [a, 0, own('Everywhere')],
                [a, 0, other('Newest', { sourceLabel: 'W1' })],
                [a, 0, other('Older', { sourceLabel: 'W2' })],
                [a, 8453, { label: 'Some DAO', source: 'dao' }],
                [a, 8453, own('Base Safe')],
            );
            const resolve = jest.fn().mockResolvedValue([{ label: 'a.eth', source: 'ens' }]);
            const { result } = list(a, { entries, resolve }, 8453, true);
            await act(async () => undefined);
            expect(result.current.names.map(({ label, chainId }) => `${label}:${chainId}`)).toEqual([
                'Base Safe:8453',
                'Everywhere:0',
                'Newest:0',
                'Older:0',
                'Some DAO:8453',
                'a.eth:0',
            ]);
            expect(result.current.isLoading).toBe(false);
        });

        it('gives each name its own warnings', () => {
            const entries = entriesOf([b, 0, own('Treasury')], [a, 0, other('Treasury')], [a, 137, own('Mine')]);
            const { result } = list(a, { entries }, 1);
            expect(result.current.names.map(({ label, warnings }) => [label, warnings])).toEqual([
                ['Treasury', ['same-name-as-yours']],
            ]);
        });

        it('asks the resolver only when no name is known here, unless the full list is wanted', async () => {
            const entries = entriesOf([a, 0, own('Treasury')]);
            const resolve = jest.fn().mockResolvedValue([{ label: 'a.eth', source: 'ens' }]);
            const inline = list(a, { entries, resolve });
            await act(async () => undefined);
            expect(resolve).not.toHaveBeenCalled();
            expect(inline.result.current.names.map(({ label }) => label)).toEqual(['Treasury']);

            const full = list(a, { entries, resolve }, undefined, true);
            // The title is known: nothing waits for the resolver.
            expect(full.result.current).toMatchObject({ names: [{ label: 'Treasury' }], isLoading: true });
            await act(async () => undefined);
            expect(resolve).toHaveBeenCalledTimes(1);
            expect(full.result.current.names.map(({ label }) => label)).toEqual(['Treasury', 'a.eth']);
        });

        it('asks the resolver inline when only another workspace names the address: that name is no title', async () => {
            const entries = entriesOf([a, 0, other('Treasury')]);
            const resolve = jest.fn().mockResolvedValue([{ label: 'a.eth', source: 'ens' }]);
            const inline = list(a, { entries, resolve });
            await act(async () => undefined);
            expect(resolve).toHaveBeenCalledTimes(1);
            expect(inline.result.current.names.map(({ label }) => label)).toEqual(['Treasury', 'a.eth']);
        });

        it('reads only the entries of the app with localOnly: no resolver call, nothing loading, nothing held back', async () => {
            const resolve = jest.fn().mockResolvedValue([{ label: 'a.eth', source: 'ens' }]);
            const entries = entriesOf([a, 1, own('Mainnet thing')]);
            const { result } = renderHook(() => useResolveAddress(a, 1, { localOnly: true }), {
                wrapper: wrapper({ entries, resolve }),
            });
            await act(async () => undefined);
            expect(resolve).not.toHaveBeenCalled();
            expect(result.current).toMatchObject({ names: [{ label: 'Mainnet thing' }], isLoading: false });
        });

        it('keeps several names under one key in the order of the app', () => {
            const entries = entriesOf([a, 0, other('First', { sourceLabel: 'W1' })], [a, 0, other('Second')]);
            const { result } = list(a, { entries });
            expect(result.current.names.map(({ label }) => label)).toEqual(['First', 'Second']);
        });

        it('wakes the address when a name is added under a key that has one', () => {
            const out: { current?: string[] } = {};
            const Show = () => {
                out.current = useResolveAddress(a).names.map(({ label }) => label);
                return null;
            };
            const tree = (entries: Entries) => (
                <AddressResolutionProvider entries={entries}>
                    <Show />
                </AddressResolutionProvider>
            );
            const { rerender } = render(tree(entriesOf([a, 0, other('First')])));
            rerender(tree(entriesOf([a, 0, other('First')], [a, 0, other('Second')])));
            expect(out.current).toEqual(['First', 'Second']);
        });
    });

    describe('wake-ups, resolver change, cache cap', () => {
        it('wakes only the components that asked about the changed address', () => {
            const counts: Record<string, number> = {};
            const Row = memo(({ address }: { address: string }) => {
                useResolveAddress(address);
                counts[address] = (counts[address] ?? 0) + 1;
                return null;
            });
            const addresses = Array.from({ length: 300 }, (_, i) => `0x${(i + 1).toString(16).padStart(40, '0')}`);
            const rows = addresses.map((x) => <Row address={x} key={x} />);
            const tree = (entries: Entries) => (
                <AddressResolutionProvider entries={entries}>{rows}</AddressResolutionProvider>
            );
            const { rerender } = render(tree(entriesOf([addresses[0], 0, other('One')])));
            for (const key of Object.keys(counts)) {
                counts[key] = 0;
            }
            rerender(tree(entriesOf([addresses[0], 0, other('One')], [addresses[1], 0, other('Two')])));
            const woken = Object.entries(counts)
                .filter(([, n]) => n > 0)
                .map(([x]) => x);
            expect(woken).toEqual([addresses[1]]);
        });

        it('wakes every shown address when your own names change, for the names given by callers', () => {
            const store = new AddressResolutionStore();
            const listener = jest.fn();
            store.subscribe(b, listener);
            store.setEntries(entriesOf([a, 0, own('Treasury')]));
            expect(listener).toHaveBeenCalledTimes(1);
            expect(store.isYourNameForAnotherAddress('treasury', b)).toBe(true);
            expect(store.isYourNameForAnotherAddress('treasury', a)).toBe(false);
        });

        it('keeps a version only for listened addresses, so the store does not grow with every address it notifies', () => {
            const store = new AddressResolutionStore();
            const versions = (store as unknown as { versions: Map<string, number> }).versions;
            const unsubscribe = store.subscribe(a, () => undefined);

            store.setEntries(entriesOf([a, 0, own('One')], [b, 0, own('Two')]));
            expect([...versions.keys()]).toEqual([a]);

            unsubscribe();
            expect(versions.size).toBe(0);
        });

        it('still sees a change made between a read and its subscription', () => {
            const store = new AddressResolutionStore();
            const read = store.getVersion(a);

            store.setEntries(entriesOf([a, 0, own('One')]));
            store.subscribe(a, () => undefined);

            expect(store.getVersion(a)).not.toBe(read);
        });

        it('clears the cache and ignores old pending results when resolve changes', async () => {
            let finishOld: (entry: readonly IAddressEntry[]) => void = () => undefined;
            const oldResolve = jest.fn(
                () =>
                    new Promise<readonly IAddressEntry[]>((res) => {
                        finishOld = res;
                    }),
            );
            const newResolve = jest.fn().mockResolvedValue([{ label: 'new.eth', source: 'ens' }]);
            const out: { current?: string } = {};
            const Show = () => {
                out.current = useResolveAddress(a).names[0]?.label;
                return null;
            };
            const tree = (resolve: AddressResolver) => (
                <AddressResolutionProvider resolve={resolve}>
                    <Show />
                </AddressResolutionProvider>
            );
            const { rerender } = render(tree(oldResolve));
            rerender(tree(newResolve));
            await act(async () => undefined);
            expect(out.current).toBe('new.eth');
            await act(async () => finishOld([{ label: 'old.eth', source: 'ens' }]));
            expect(out.current).toBe('new.eth');
            expect(newResolve).toHaveBeenCalledTimes(1);
        });

        it('keeps at most 5000 resolved addresses, oldest dropped first', async () => {
            const resolve = jest.fn((x: string) =>
                Promise.resolve([{ label: `n${x.slice(-6)}`, source: 'ens' as const }]),
            );
            const hex = (i: number) => `0x${(i + 1).toString(16).padStart(40, '0')}`;
            const Row = ({ i }: { i: number }) => {
                useResolveAddress(hex(i));
                return null;
            };
            const tree = (from: number, to: number) => (
                <AddressResolutionProvider resolve={resolve}>
                    {Array.from({ length: to - from }, (_, k) => (
                        // biome-ignore lint/suspicious/noArrayIndexKey: fixed list in a test
                        <Row i={from + k} key={from + k} />
                    ))}
                </AddressResolutionProvider>
            );
            // Rows come and go in batches, so no mounted row loses its answer while it is on screen.
            const { rerender } = render(tree(0, 1000));
            await act(async () => undefined);
            for (let from = 1000; from < 6000; from += 1000) {
                rerender(tree(from, from + 1000));
                await act(async () => undefined);
            }
            expect(resolve).toHaveBeenCalledTimes(6000);

            // The newest 5000 are cached, the oldest 1000 were dropped.
            rerender(tree(5999, 6000));
            expect(resolve).toHaveBeenCalledTimes(6000);
            rerender(tree(0, 1));
            await act(async () => undefined);
            expect(resolve).toHaveBeenCalledTimes(6001);
        }, 30_000);
    });

    describe('every source goes through checkLabel', () => {
        it.each([
            ['Vault 0x123456', 'Vault 0x123456', 'address-like-name'],
            ['０ｘ１２３４５６', '０ｘ１２３４５６', 'address-like-name'],
            ['Vault 0x1234…abcd', 'Vault 0x1234…abcd', 'address-like-name'],
            ['bad\u202Ename', 'bad‹U+202E›name', 'invalid-label'],
            ['A › B', 'A ‹U+203A› B', 'invalid-label'],
        ])(
            'shows %p with a warning and its unsafe characters made visible, from every source',
            async (label, shown, warning) => {
                for (const source of ['workspace', 'other-workspace', 'ens'] as const) {
                    const entry = { label, source, sourceLabel: 'W' };
                    const expected = {
                        label: shown,
                        source,
                        warnings: [warning],
                        isLoading: false,
                    };
                    const fromEntries = hook(a, { entries: entriesOf([a, 0, entry]) });
                    expect(fromEntries.result.current).toMatchObject(expected);
                    const fromResolver = hook(b, { resolve: () => Promise.resolve([entry]) });
                    await act(async () => undefined);
                    expect(fromResolver.result.current).toMatchObject(expected);
                }
            },
        );

        it('treats a blank name from the resolver as no name', async () => {
            const { result } = hook(a, { resolve: () => Promise.resolve([{ label: '  ', source: 'ens' }]) });
            await act(async () => undefined);
            expect(result.current).toEqual({ isLoading: false });
        });

        it('treats a blank name as no name', () => {
            const { result } = hook(a, { entries: entriesOf([a, 0, own('   ')]) });
            expect(result.current).toEqual({ isLoading: false });
        });

        it('flags a look-alike name from a resolver or the accounts like an address-like ENS name', async () => {
            const fromResolver = hook(b, {
                resolve: () => Promise.resolve([{ label: 'OxAbC1…dEf2', source: 'ens' as const }]),
            });
            await act(async () => undefined);
            expect(fromResolver.result.current).toMatchObject({
                label: 'OxAbC1…dEf2',
                warnings: ['address-like-name'],
            });
            const account = hook(a, {
                entries: entriesOf([a, 0, own('0×AbC1…dEf2')]),
            });
            expect(account.result.current.warnings).toEqual(['address-like-name']);
        });

        it('flags a name from another workspace named like an address', () => {
            const entries = entriesOf([a, 0, other('Treasury', { sourceLabel: '0xa0b8…eb48' })]);
            expect(hook(a, { entries }).result.current.warnings).toEqual(['address-like-name']);
        });

        it('keeps 0xDAO with a warning', () => {
            const { result } = hook(a, { entries: entriesOf([a, 0, own('0xDAO')]) });
            expect(result.current).toMatchObject({ label: '0xDAO', warnings: ['looks-like-address'] });
        });
    });

    describe('same-name-as-yours', () => {
        it('warns on an other-workspace name equal to your name for another address on one network', () => {
            const entries = entriesOf([a, 1, own('Main Safe')], [b, 0, other('Main Safe')]);
            const { result } = hook(b, { entries });
            expect(result.current).toMatchObject({ label: 'Main Safe', warnings: ['same-name-as-yours'] });
        });

        it('warns for an own alias, and for ENS names, compared in standard form', async () => {
            const entries = entriesOf([a, 0, own('Treasury')], [b, 0, other('ＴＲＥＡＳＵＲＹ')]);
            expect(hook(b, { entries }).result.current.warnings).toEqual(['same-name-as-yours']);
            const ens = hook(c, {
                entries,
                resolve: () => Promise.resolve([{ label: 'treasury', source: 'ens' as const }]),
            });
            await act(async () => undefined);
            expect(ens.result.current.warnings).toEqual(['same-name-as-yours']);
        });

        it('does not warn when the name is yours here (same address, this network or all)', () => {
            const entries = entriesOf([a, 0, own('Treasury')], [a, 8453, other('Treasury')]);
            const { result } = hook(a, { entries, chainId: 8453 });
            // Own all-networks name wins the tier order, so the other workspace's name is never shown.
            expect(result.current).toMatchObject({ source: 'workspace', warnings: [] });
        });

        it('shows a name of this network from another workspace before your name saved for another network', () => {
            const entries = entriesOf([a, 1, own('Treasury')], [a, 8453, other('Treasury')]);
            const { result } = hook(a, { entries, chainId: 8453 });
            // Your name for the same address, on any network, is yours for it: no same-name warning.
            expect(result.current).toMatchObject({ source: 'other-workspace', chainId: 8453, warnings: [] });
        });

        it('warns on a name that differs from yours only by look-alike characters', () => {
            const entries = entriesOf([a, 0, own('Wallet 3')], [b, 0, other('Wallet \u0437')]);
            expect(hook(b, { entries }).result.current).toMatchObject({
                label: 'Wallet \u0437',
                warnings: ['same-name-as-yours'],
            });
        });

        it('compares names without the emoji form selector', () => {
            const entries = entriesOf([a, 0, own('❤ Team')], [b, 0, other('❤\uFE0F Team')]);
            expect(hook(b, { entries }).result.current.warnings).toEqual(['same-name-as-yours']);
        });

        it('warns on a DAO name equal to one of yours for another address', () => {
            const entries = entriesOf([a, 0, own('Treasury')], [b, 0, { label: 'Treasury', source: 'dao' }]);
            expect(hook(b, { entries }).result.current.warnings).toEqual(['same-name-as-yours']);
        });

        it('never counts other workspaces or ENS as yours', () => {
            const entries = entriesOf([a, 0, other('Treasury')], [b, 0, other('Treasury')]);
            expect(hook(b, { entries }).result.current.warnings).toEqual([]);
        });

        it('wakes the shown address when an own name is added', () => {
            const out: { current?: string[] } = {};
            const Show = () => {
                out.current = useResolveAddress(b).names[0]?.warnings;
                return null;
            };
            const tree = (entries: Entries) => (
                <AddressResolutionProvider entries={entries}>
                    <Show />
                </AddressResolutionProvider>
            );
            const { rerender } = render(tree(entriesOf([b, 0, other('Treasury')])));
            expect(out.current).toEqual([]);
            rerender(tree(entriesOf([b, 0, other('Treasury')], [a, 0, own('Treasury')])));
            expect(out.current).toEqual(['same-name-as-yours']);
        });
    });

    describe('network', () => {
        const bound = own('Base Safe');

        it('uses your name bound to a network only on that network, never elsewhere nor with no network known', async () => {
            const entries = entriesOf([a, 8453, bound]);
            const resolve = jest.fn().mockResolvedValue([]);
            expect(hook(a, { entries, resolve, chainId: 8453 }).result.current).toMatchObject({
                label: 'Base Safe',
                chainId: 8453,
                warnings: [],
            });
            expect(resolve).not.toHaveBeenCalled();
            // Elsewhere the name is not used: the address shows with whatever else names it there, here nothing.
            const onEthereum = hook(a, { entries, resolve, chainId: 1 });
            const noNetwork = hook(a, { entries, resolve });
            await act(async () => undefined);
            expect(onEthereum.result.current).not.toHaveProperty('label');
            expect(noNetwork.result.current).not.toHaveProperty('label');
            // Once for each of the two providers.
            expect(resolve).toHaveBeenCalledTimes(2);
        });

        it('takes the name for the network, then the one for all networks, never one saved for another network', () => {
            const entries = entriesOf([a, 1, own('Mainnet')], [a, 0, own('Everywhere')], [a, 137, own('Polygon')]);
            expect(hook(a, { entries, chainId: 1 }).result.current).toMatchObject({ label: 'Mainnet', warnings: [] });
            expect(hook(a, { entries, chainId: 8453 }).result.current).toMatchObject({ label: 'Everywhere' });
            expect(hook(a, { entries }).result.current).toMatchObject({ label: 'Everywhere', chainId: 0 });
            const polygonOnly = entriesOf([a, 137, own('Polygon')], [a, 10, own('Optimism')]);
            expect(hook(a, { entries: polygonOnly, chainId: 1 }).result.current).not.toHaveProperty('label');
        });

        it('uses the names of this network, never your names saved for another network', () => {
            const entries = entriesOf(
                [a, 137, own('Polygon thing')],
                [a, 1, { label: 'Treasury', source: 'dao' }],
                [b, 137, own('Polygon thing')],
                [b, 0, { label: 'b.eth', source: 'ens' }],
            );
            expect(hook(a, { entries, chainId: 1 }).result.current).toMatchObject({ label: 'Treasury', warnings: [] });
            expect(hook(b, { entries, chainId: 1 }).result.current).toMatchObject({ label: 'b.eth', warnings: [] });
        });

        it('asks ENS when only another network has your name, and shows its answer', async () => {
            const entries = entriesOf([a, 137, own('Polygon thing')]);
            const resolve = jest.fn().mockResolvedValue([{ label: 'here.eth', source: 'ens' }]);
            const { result } = hook(a, { entries, resolve, chainId: 1 });
            // While ENS is asked, no name shows.
            expect(result.current).toMatchObject({ isLoading: true });
            expect(result.current.label).toBeUndefined();
            await act(async () => undefined);
            expect(resolve).toHaveBeenCalledTimes(1);
            expect(result.current).toMatchObject({ label: 'here.eth', source: 'ens', warnings: [] });
        });

        it('never uses a name saved for another network, even when nothing else names the address', async () => {
            const entries = entriesOf([a, 137, own('Polygon thing')]);
            const { result } = hook(a, { entries, resolve: () => Promise.resolve([]), chainId: 1 });
            await act(async () => undefined);
            expect(result.current).not.toHaveProperty('label');
        });

        it('never uses a DAO or another workspace name saved for another network', () => {
            const entries = entriesOf([a, 137, { label: 'Some DAO', source: 'dao' }], [b, 137, other('Theirs')]);
            expect(hook(a, { entries, chainId: 1 }).result.current.label).toBeUndefined();
            expect(hook(b, { entries, chainId: 1 }).result.current.label).toBeUndefined();
        });

        it('prefers the bound entry to the all-networks entry inside a tier', () => {
            const entries = entriesOf([a, 0, own('Wallet')], [a, 8453, bound]);
            expect(hook(a, { entries, chainId: 8453 }).result.current).toMatchObject({ label: 'Base Safe' });
            expect(hook(a, { entries, chainId: 1 }).result.current).toMatchObject({ label: 'Wallet' });
        });

        it('lets the hook argument override the context network', () => {
            const entries = entriesOf([a, 8453, bound]);
            expect(hook(a, { entries, chainId: 1 }, 8453).result.current.label).toBe('Base Safe');
        });

        it('ranks across tiers: own beats other workspaces, other workspaces beat DAOs, then ENS', () => {
            const entries = entriesOf(
                [a, 0, own('Mine')],
                [a, 8453, other('Theirs')],
                [b, 8453, other('Account')],
                [b, 0, { label: 'Some DAO', source: 'dao' }],
                [c, 0, { label: 'x.eth', source: 'ens' }],
                [c, 8453, other('Theirs')],
            );
            expect(hook(a, { entries, chainId: 8453 }).result.current.label).toBe('Mine');
            expect(hook(b, { entries, chainId: 8453 }).result.current.label).toBe('Account');
            expect(hook(c, { entries, chainId: 8453 }).result.current.label).toBe('Theirs');
            expect(hook(c, { entries }).result.current.label).toBe('x.eth');
        });
    });

    describe('useResolveAddressTexts', () => {
        it('names each address on its own network, undefined for none, and asks the resolver once per unnamed address', async () => {
            const resolve = jest.fn().mockResolvedValue([{ label: 'c.eth', source: 'ens' }]);
            const tree = (entries: Entries) =>
                renderHook(
                    () =>
                        useResolveAddressTexts([
                            { address: a, chainId: 8453 },
                            { address: b, chainId: 1 },
                            { address: c },
                            { address: 'You' },
                        ]),
                    { wrapper: wrapper({ entries, resolve }) },
                );
            const entries = entriesOf([a, 8453, own('Base Safe')], [b, 8453, own('Not here')], [b, 1, own('Main')]);
            const { result } = tree(entries);
            await act(async () => undefined);
            expect(result.current).toEqual(['Base Safe', 'Main', 'c.eth', undefined]);
            expect(resolve).toHaveBeenCalledTimes(1);
        });

        it('follows a new list: the new address resolves, the old one no longer wakes the hook', () => {
            const store = new AddressResolutionStore(entriesOf([a, 0, own('A')], [b, 0, own('B')]));
            const listeners = (store as unknown as { listeners: Map<string, unknown> }).listeners;
            const { result, rerender } = renderHook(({ address }) => useResolveAddressTexts([{ address }]), {
                initialProps: { address: a },
                wrapper: ({ children }) => (
                    <AddressResolutionContext.Provider value={store}>{children}</AddressResolutionContext.Provider>
                ),
            });
            expect(result.current).toEqual(['A']);
            rerender({ address: b });
            expect(result.current).toEqual(['B']);
            expect([...listeners.keys()]).toEqual([b]);
        });

        it('gives no text for a name only another workspace has, and the given name over one', () => {
            const texts = (name?: string) =>
                renderHook(() => useResolveAddressTexts([{ address: a, name }]), {
                    wrapper: wrapper({ entries: entriesOf([a, 0, other('Treasury')]) }),
                }).result.current;
            expect(texts()).toEqual([undefined]);
            expect(texts('Lido DAO')).toEqual(['Lido DAO']);
        });

        it('returns an empty list for no address', () => {
            expect(renderHook(() => useResolveAddressTexts([]), { wrapper: wrapper({}) }).result.current).toEqual([]);
        });

        it("applies AddressOutput's rule to a given name: yours first, else the given one, checked", () => {
            const texts = (entries: Entries, name: string) =>
                renderHook(() => useResolveAddressTexts([{ address: a, name }]), {
                    wrapper: wrapper({ entries }),
                }).result.current;
            // Your name wins over the given one.
            expect(texts(entriesOf([a, 0, own('Ops')]), 'Lido DAO')).toEqual(['Ops']);
            // With no name of yours, the given one shows, read as the resolved name it equals.
            expect(texts(entriesOf([a, 0, { label: 'Lido DAO', source: 'dao' }]), 'lido dao')).toEqual(['Lido DAO']);
            expect(texts(new Map(), 'Lido DAO')).toEqual(['Lido DAO']);
            // A given name equal to yours for another address needs a warning plain text cannot show.
            expect(texts(entriesOf([b, 0, own('Treasury')]), 'Treasury')).toEqual([undefined]);
        });
    });

    describe('useFallbackName', () => {
        it('gives the fallback only when no name can show, a name from another workspace included', () => {
            const fallback = (entries: Entries) =>
                renderHook(() => useFallbackName(a, undefined, 'DAO'), { wrapper: wrapper({ entries }) }).result
                    .current;
            expect(fallback(new Map())).toBe('DAO');
            expect(fallback(entriesOf([a, 0, other('Treasury')]))).toBe('DAO');
            expect(fallback(entriesOf([a, 0, own('Treasury')]))).toBeUndefined();
        });
    });

    describe('useResolveAddressText', () => {
        const text = (address: string, entries: Entries) =>
            renderHook(() => useResolveAddressText(address), { wrapper: wrapper({ entries }) }).result.current;

        it('returns the label, else the short address, also for a name only another workspace has', () => {
            expect(text(a, entriesOf([a, 0, own('Treasury')]))).toBe('Treasury');
            expect(text(a, entriesOf([a, 0, other('Treasury')]))).toBe('0xd8da…6045');
            expect(text(a, new Map())).toBe('0xd8da…6045');
            expect(text(a, entriesOf([a, 0, own('Vault 0x123456')]))).toBe('0xd8da…6045');
            expect(text(a, entriesOf([a, 0, other('OxAbC1…dEf2')]))).toBe('0xd8da…6045');
            // Plain text has no room for the warning of a name that fails the checks.
            expect(text(a, entriesOf([a, 0, own('Trea\u200Bsury')]))).toBe('0xd8da…6045');
            // A name saved for another network, or for one network when none is known, is not used.
            const polygon = entriesOf([a, 137, own('Treasury')]);
            const onEthereum = renderHook(() => useResolveAddressText(a, 1), {
                wrapper: wrapper({ entries: polygon }),
            }).result.current;
            expect(onEthereum).toBe('0xd8da…6045');
            expect(text(a, polygon)).toBe('0xd8da…6045');
            expect(renderHook(() => useResolveAddressText('You')).result.current).toBe('You');
        });

        it('reads the own name of a DAO as the name alone', () => {
            const entries = entriesOf([a, 0, { label: 'Lido DAO', source: 'dao' }]);
            expect(text(a, entries)).toBe('Lido DAO');
        });

        it('leaves out a name equal to yours for another address', () => {
            expect(text(a, entriesOf([b, 0, own('Treasury')], [a, 0, other('Treasury')]))).toBe('0xd8da…6045');
        });

        it('returns the full checksummed address instead of the short one with showCompleteAddress', () => {
            const full = (entries: Entries) =>
                renderHook(() => useResolveAddressText(a, undefined, { showCompleteAddress: true }), {
                    wrapper: wrapper({ entries }),
                }).result.current;

            expect(full(new Map())).toBe('0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045');
            expect(full(entriesOf([a, 0, own('Treasury')]))).toBe('Treasury');
        });
    });
});
