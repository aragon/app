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
    });

    it('adds, updates and removes flags, saving them in localStorage and telling subscribers', () => {
        const listener = jest.fn();
        const unsubscribe = roleFlagUtils.subscribe(listener);
        const stored = () =>
            JSON.parse(
                window.localStorage.getItem(roleFlagUtils.storageKey) ?? '[]',
            );

        roleFlagUtils.addFlag(generateFlag());
        roleFlagUtils.addFlag(generateFlag({ id: 'flag-2' }));
        roleFlagUtils.updateFlag('flag-1', {
            intendedRoles: { colour: 'bg-surface-secondary' },
            note: '  Use the quieter surface ',
        });
        roleFlagUtils.removeFlag('flag-2');

        const expected = [
            generateFlag({
                intendedRoles: { colour: 'bg-surface-secondary' },
                note: 'Use the quieter surface',
            }),
        ];
        expect(roleFlagUtils.getFlags()).toEqual(expected);
        expect(stored()).toEqual(expected);
        expect(listener).toHaveBeenCalledTimes(4);

        roleFlagUtils.clearFlags();
        expect(stored()).toEqual([]);
        unsubscribe();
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

    it('drops stored entries that are not a flag, so the panel can still render the rest', () => {
        const { currentRoles, ...withoutRoles } = generateFlag({ id: 'old' });
        // A flag saved before the spacing layer was added.
        const oldFlag = {
            ...withoutRoles,
            currentRoles: { colour: [], text: [] },
            intendedRoles: { spacing: 'stack-related' },
        };
        window.localStorage.setItem(
            roleFlagUtils.storageKey,
            JSON.stringify([null, {}, oldFlag, generateFlag()]),
        );
        const unsubscribe = roleFlagUtils.subscribe(jest.fn());

        const flags = roleFlagUtils.getFlags();
        expect(flags.map(({ id }) => id)).toEqual(['flag-1']);
        expect(() => roleFlagUtils.toMarkdown(flags)).not.toThrow();
        unsubscribe();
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
});
