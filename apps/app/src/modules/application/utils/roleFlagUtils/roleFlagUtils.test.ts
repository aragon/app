import { roleFlagUtils } from './roleFlagUtils';
import type { IRoleFlag } from './roleFlagUtils.api';

describe('roleFlag utils', () => {
    const generateFlag = (flag?: Partial<IRoleFlag>): IRoleFlag => ({
        id: 'flag-1',
        createdAt: '2026-11-30T12:00:00.000Z',
        url: 'https://app.aragon.org/dao/ethereum-mainnet/0x1/dashboard',
        pathname: '/dao/ethereum-mainnet/0x1/dashboard',
        cssPath: 'main > p',
        text: 'Hello world',
        classList: ['type-body--unstepped'],
        viewportWidth: 1280,
        previewModes: { theme: 'today', typography: 'next', spacing: 'today' },
        currentRoles: {
            colour: [],
            text: ['type: body (exception: unstepped)'],
            spacing: [],
        },
        intendedRoles: { text: 'supporting' },
        note: 'Too large next to the label',
        ...flag,
    });

    afterEach(() => {
        roleFlagUtils.clearFlags();
        jest.restoreAllMocks();
    });

    it('stores flags in localStorage, removes one and clears them all', () => {
        const listener = jest.fn();
        const unsubscribe = roleFlagUtils.subscribe(listener);

        roleFlagUtils.addFlag(generateFlag());
        roleFlagUtils.addFlag(generateFlag({ id: 'flag-2' }));

        expect(roleFlagUtils.getFlags().map(({ id }) => id)).toEqual([
            'flag-1',
            'flag-2',
        ]);
        expect(
            JSON.parse(
                window.localStorage.getItem(roleFlagUtils.storageKey) ?? '[]',
            ),
        ).toHaveLength(2);
        expect(listener).toHaveBeenCalledTimes(2);

        roleFlagUtils.removeFlag('flag-1');
        expect(roleFlagUtils.getFlags().map(({ id }) => id)).toEqual([
            'flag-2',
        ]);

        roleFlagUtils.clearFlags();
        expect(roleFlagUtils.getFlags()).toEqual([]);
        expect(
            window.localStorage.getItem(roleFlagUtils.storageKey),
        ).toBeNull();

        unsubscribe();
        roleFlagUtils.addFlag(generateFlag());
        expect(listener).toHaveBeenCalledTimes(4);
    });

    it('updates the intended roles and note of one flag only', () => {
        roleFlagUtils.addFlag(generateFlag());
        roleFlagUtils.addFlag(generateFlag({ id: 'flag-2' }));

        roleFlagUtils.updateFlag('flag-1', {
            intendedRoles: { colour: 'bg-surface-secondary' },
            note: '  Use the quieter surface ',
        });

        const [first, second] = roleFlagUtils.getFlags();
        expect(first).toEqual(
            generateFlag({
                intendedRoles: { colour: 'bg-surface-secondary' },
                note: 'Use the quieter surface',
            }),
        );
        expect(second).toEqual(generateFlag({ id: 'flag-2' }));
    });

    it('returns the same array until the flags change', () => {
        roleFlagUtils.addFlag(generateFlag());

        expect(roleFlagUtils.getFlags()).toBe(roleFlagUtils.getFlags());
    });

    it('reads the storage when the first subscriber arrives, and on a change from another tab', () => {
        const listener = jest.fn();
        window.localStorage.setItem(
            roleFlagUtils.storageKey,
            JSON.stringify([generateFlag()]),
        );
        const unsubscribe = roleFlagUtils.subscribe(listener);
        expect(roleFlagUtils.getFlags().map(({ id }) => id)).toEqual([
            'flag-1',
        ]);

        window.localStorage.setItem(
            roleFlagUtils.storageKey,
            JSON.stringify([generateFlag(), generateFlag({ id: 'flag-2' })]),
        );
        window.dispatchEvent(
            new StorageEvent('storage', { key: roleFlagUtils.storageKey }),
        );

        expect(listener).toHaveBeenCalledTimes(1);
        expect(roleFlagUtils.getFlags().map(({ id }) => id)).toEqual([
            'flag-1',
            'flag-2',
        ]);
        unsubscribe();
    });

    it('ignores stored data that is not a flag list', () => {
        for (const raw of ['{oops', '{"a":1}']) {
            window.localStorage.setItem(roleFlagUtils.storageKey, raw);
            const unsubscribe = roleFlagUtils.subscribe(jest.fn());

            expect(roleFlagUtils.getFlags()).toEqual([]);
            unsubscribe();
        }
    });

    it('keeps flags in memory when the storage throws', () => {
        jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
            throw new Error('blocked');
        });
        jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
            throw new Error('blocked');
        });

        roleFlagUtils.addFlag(generateFlag());

        expect(roleFlagUtils.getFlags().map(({ id }) => id)).toEqual([
            'flag-1',
        ]);
    });

    it('formats the change of each layer with an intended role', () => {
        expect(
            roleFlagUtils.formatChanges(
                generateFlag({
                    intendedRoles: { text: 'supporting', spacing: 'gap-group' },
                }),
            ),
        ).toEqual([
            'Text: type: body (exception: unstepped) → supporting',
            'Spacing: none → gap-group',
        ]);
    });

    it('exports a readable Markdown list', () => {
        const markdown = roleFlagUtils.toMarkdown([
            generateFlag(),
            generateFlag({ id: 'flag-2', text: '', note: '' }),
        ]);

        expect(markdown).toContain('# Role flags (2)');
        expect(markdown).toContain(
            '1. **/dao/ethereum-mainnet/0x1/dashboard**: “Hello world”',
        );
        expect(markdown).toContain(
            '   - Change: Text: type: body (exception: unstepped) → supporting',
        );
        expect(markdown).toContain('   - Note: Too large next to the label');
        expect(markdown).toContain('   - Colour now: none');
        expect(markdown).toContain(
            '   - Viewport 1280px; preview theme today, typography next, spacing today; flagged 2026-11-30T12:00:00.000Z',
        );
        expect(markdown).toContain(
            '2. **/dao/ethereum-mainnet/0x1/dashboard**: (no text)',
        );
        expect(markdown.match(/- Note:/g)).toHaveLength(1);
    });

    it('exports the flags as JSON', () => {
        const flags = [generateFlag()];

        expect(JSON.parse(roleFlagUtils.toJson(flags))).toEqual(flags);
    });
});
