import { addressPickerUtils, maxRowsPerGroup } from './addressPickerUtils';

describe('addressPickerUtils', () => {
    const a = '0xAAAA00000000000000000000000000000000aaaa';
    const b = '0xBBBB00000000000000000000000000000000bbbb';
    const c = '0xCCCC00000000000000000000000000000000cccc';

    describe('matches', () => {
        it('matches every row while nothing is typed', () => {
            expect(addressPickerUtils.matches({ address: a }, '  ')).toBe(true);
        });

        it('matches by the name it shows, ignoring case', () => {
            expect(addressPickerUtils.matches({ address: a, shownName: 'Treasury ops' }, 'TREAS')).toBe(true);
            expect(addressPickerUtils.matches({ address: a, shownName: 'Treasury ops' }, 'grants')).toBe(false);
        });

        it('matches by address only from three hex characters, with or without 0x', () => {
            expect(addressPickerUtils.matches({ address: a }, 'aa')).toBe(false);
            expect(addressPickerUtils.matches({ address: a }, 'aaa')).toBe(true);
            expect(addressPickerUtils.matches({ address: a }, '0xAAAA')).toBe(true);
            expect(addressPickerUtils.matches({ address: b }, 'aaa')).toBe(false);
        });
    });

    describe('splitHit', () => {
        it('splits around the searched text as plain text, never as a pattern', () => {
            expect(addressPickerUtils.splitHit('a.b (c)*', '(c)*')).toEqual([
                { text: 'a.b ', isHit: false },
                { text: '(c)*', isHit: true },
            ]);
            expect(addressPickerUtils.splitHit('a.b', '.*')).toEqual([{ text: 'a.b', isHit: false }]);
        });

        it('ignores case and keeps the text as written', () => {
            expect(addressPickerUtils.splitHit('Treasury', 'eas')).toEqual([
                { text: 'Tr', isHit: false },
                { text: 'eas', isHit: true },
                { text: 'ury', isHit: false },
            ]);
        });
    });

    describe('forNetwork', () => {
        it('keeps the rows of the network and for every network, one per address, the network one first', () => {
            const rows = [
                { address: a, chainId: 0, name: 'any' },
                { address: a.toLowerCase(), chainId: 1, name: 'mainnet' },
                { address: b, chainId: 137, name: 'polygon' },
                { address: c, chainId: 0, name: 'all' },
            ];

            expect(addressPickerUtils.forNetwork(rows, 1)).toEqual([rows[1], rows[3]]);
        });
    });

    describe('buildSections', () => {
        const group = (id: string, rows: string[], extra?: object) => ({
            id,
            label: id,
            rows: rows.map((address) => ({ address, chainId: 1, shownName: `name ${address.slice(2, 6)}` })),
            ...extra,
        });
        const build = (params: Partial<Parameters<typeof addressPickerUtils.buildSections>[0]>) =>
            addressPickerUtils.buildSections({ groups: [], query: '', canAdd: false, ...params });
        const ids = (sections: ReturnType<typeof build>) => sections.map((section) => section.id);

        it('lists the groups in order, leaving out empty ones', () => {
            const sections = build({ groups: [group('own', [a]), group('empty', []), group('other', [b])] });
            expect(ids(sections)).toEqual(['own', 'other']);
        });

        it('filters the rows of every group by the query', () => {
            const sections = build({ groups: [group('own', [a, b]), group('other', [c])], query: 'bbbb' });
            expect(sections.map((section) => section.items.map((item) => item.address))).toEqual([[b]]);
        });

        it('lists a typed address no row holds first, and only while typing', () => {
            expect(ids(build({ groups: [group('own', [a])], query: c, typedAddress: c }))).toEqual(['address']);
            expect(ids(build({ groups: [group('own', [a])], query: a, typedAddress: a }))).toEqual(['own']);
        });

        it('shows the saved row of a typed ENS name whose address has another name, and no "Add address" for it', () => {
            const groups = [group('own', [a], { isCurrent: true })];
            const sections = build({
                groups,
                query: 'vitalik.eth',
                ens: { name: 'vitalik.eth', address: a },
                canAdd: true,
            });

            expect(ids(sections)).toEqual(['own']);
            expect(sections[0]?.items[0]?.address).toEqual(a);
        });

        it('lists a resolved ENS name no row holds', () => {
            const sections = build({ query: 'vitalik.eth', ens: { name: 'vitalik.eth', address: c } });
            expect(sections[0]?.items[0]).toEqual(
                expect.objectContaining({ kind: 'ens', address: c, name: 'vitalik.eth' }),
            );
        });

        it('ends with "Add address" while typing, unless the current workspace names the typed address or holds a piece of it', () => {
            const groups = [group('own', [a], { isCurrent: true }), group('other', [b])];
            expect(ids(build({ groups, query: 'new', canAdd: true })).at(-1)).toEqual('add');
            expect(ids(build({ groups, query: b, typedAddress: b, canAdd: true })).at(-1)).toEqual('add');
            expect(ids(build({ groups, query: a, typedAddress: a, canAdd: true }))).not.toContain('add');
            expect(ids(build({ groups, query: a.slice(0, -2), canAdd: true }))).not.toContain('add');
            expect(ids(build({ groups, query: b.slice(0, -2), canAdd: true })).at(-1)).toEqual('add');
            expect(ids(build({ groups, query: '', canAdd: true }))).not.toContain('add');
            expect(ids(build({ groups, query: 'new', canAdd: false }))).not.toContain('add');
        });

        it(`lists at most ${maxRowsPerGroup.toString()} rows per group`, () => {
            const many = Array.from(
                { length: maxRowsPerGroup + 5 },
                (_, index) => `0x${index.toString(16).padStart(40, '0')}`,
            );
            expect(build({ groups: [group('own', many)] })[0]?.items).toHaveLength(maxRowsPerGroup);
        });
    });
});
