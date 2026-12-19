import { type TokenDocument, tokenAliasUtils } from './tokenAliasUtils';

const color = (hex: string, alpha?: number) => ({
    $value: { colorSpace: 'srgb', components: [0, 0, 0], hex, alpha },
});

const primitives: TokenDocument = {
    color: {
        $type: 'color',
        neutral: { 0: color('#FFFFFF'), 800: color('#222222') },
    },
};

const semantic: TokenDocument = {
    semantic: {
        $type: 'color',
        text: { surface: { primary: { $value: '{color.neutral.800}' } } },
        bg: { surface: { primary: { $value: '{color.neutral.0}' } } },
        shadow: { neutral: { sm: { $value: { offsetX: 0 } } } },
    },
};

const palette: TokenDocument = {
    palette: { gray: { 0: color('#fafafa'), 900: color('#111111') } },
};

const nextPrimitives: TokenDocument = {
    color: { neutral: { 0: { $value: '{palette.gray.0}' } } },
};

const override: TokenDocument = {
    semantic: {
        text: { surface: { primary: { $value: '{palette.gray.900}' } } },
    },
};

describe('tokenAlias utils', () => {
    it('collects the tokens of a document and skips its $ keys', () => {
        const tokens = tokenAliasUtils.collectTokens(semantic);

        expect([...tokens.keys()]).toEqual([
            'semantic.text.surface.primary',
            'semantic.bg.surface.primary',
            'semantic.shadow.neutral.sm',
        ]);
    });

    it('lets a later document redefine a token', () => {
        const tokens = tokenAliasUtils.mergeTokens([semantic, override]);

        expect(tokens.get('semantic.text.surface.primary')).toEqual(
            '{palette.gray.900}',
        );
    });

    it('follows the alias chain to the colour', () => {
        const tokens = tokenAliasUtils.mergeTokens([
            primitives,
            semantic,
            palette,
            nextPrimitives,
        ]);

        expect(
            tokenAliasUtils.resolve(tokens, 'semantic.bg.surface.primary'),
        ).toEqual({
            chain: ['color.neutral.0', 'palette.gray.0'],
            hex: '#fafafa',
            alpha: undefined,
        });
    });

    it('stops at an alias cycle', () => {
        const tokens = new Map<string, unknown>([
            ['a', '{b}'],
            ['b', '{a}'],
        ]);

        expect(tokenAliasUtils.resolve(tokens, 'a')).toEqual({
            chain: ['b', 'a'],
            hex: undefined,
            alpha: undefined,
        });
    });

    it('keeps a translucent alpha only', () => {
        const tokens = tokenAliasUtils.mergeTokens([
            { a: color('#000000', 0.5), b: color('#000000', 1) },
        ]);

        expect(tokenAliasUtils.resolve(tokens, 'a').alpha).toEqual(0.5);
        expect(tokenAliasUtils.resolve(tokens, 'b').alpha).toBeUndefined();
    });

    it('builds one row per colour role with a cell per mode', () => {
        const rows = tokenAliasUtils.buildRows(
            [primitives, semantic, palette],
            [
                { name: 'today', documents: [] },
                { name: 'next', documents: [nextPrimitives, override] },
            ],
        );

        expect(rows.map(({ role, family }) => [role, family])).toEqual([
            ['text.surface.primary', 'text'],
            ['bg.surface.primary', 'bg'],
        ]);
        expect(rows[0].cells.today.chain).toEqual(['color.neutral.800']);
        expect(rows[0].cells.next).toEqual({
            chain: ['palette.gray.900'],
            hex: '#111111',
            alpha: undefined,
        });
    });

    it('reads the mode name of a preview selector', () => {
        expect(
            tokenAliasUtils.parseModeName(
                ':root[data-theme="next-v2"], [data-theme="next-v2"]',
            ),
        ).toEqual('next-v2');
        expect(tokenAliasUtils.parseModeName(':root')).toBeUndefined();
    });

    it('finds the files naming a role and the roles reaching it through an alias', () => {
        const cell = (chain: string[]) => ({ chain, hex: '#000000' });
        const rows = [
            {
                role: 'bg.surface.tertiary',
                family: 'bg',
                cells: { today: cell(['color.neutral.100']) },
            },
            {
                role: 'bg.surface.tertiary-avatar',
                family: 'bg',
                cells: {
                    today: cell([
                        'semantic.bg.surface.tertiary',
                        'color.neutral.100',
                    ]),
                },
            },
            {
                role: 'text.surface.primary',
                family: 'text',
                cells: { today: cell(['color.neutral.800']) },
            },
            {
                role: 'icon.brand.tertiary',
                family: 'icon',
                cells: { today: cell(['color.primary.300']) },
            },
        ];
        const usage = tokenAliasUtils.findUsage(rows, [
            {
                file: 'a.tsx',
                text: "className='hover:!bg-surface-tertiary-avatar/50'",
            },
            { file: 'b.css', text: 'color: var(--guk-text-surface-primary);' },
            { file: 'c.tsx', text: "className='text-surface-primary'" },
        ]);

        expect(usage['bg.surface.tertiary-avatar'].files).toEqual(['a.tsx']);
        expect(usage['bg.surface.tertiary']).toEqual({
            files: [],
            viaAlias: ['bg.surface.tertiary-avatar'],
        });
        expect(usage['text.surface.primary'].files).toEqual(['b.css', 'c.tsx']);
        expect(usage['icon.brand.tertiary']).toEqual({
            files: [],
            viaAlias: [],
        });
    });

    it('marks a cell changed when its alias or colour differs', () => {
        const cell = { chain: ['palette.gray.900'], hex: '#111111' };

        expect(tokenAliasUtils.isChanged(cell, { ...cell })).toBe(false);
        expect(tokenAliasUtils.isChanged(cell, { ...cell, chain: ['x'] })).toBe(
            true,
        );
        expect(
            tokenAliasUtils.isChanged(cell, { ...cell, hex: '#000000' }),
        ).toBe(true);
    });

    it('computes the WCAG contrast ratio', () => {
        expect(tokenAliasUtils.contrastRatio('#000000', '#ffffff')).toBeCloseTo(
            21,
        );
        expect(tokenAliasUtils.contrastRatio('#767676', '#ffffff')).toBeCloseTo(
            4.54,
            2,
        );
    });
});
