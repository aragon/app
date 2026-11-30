import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { roleVocabularyUtils } from './roleVocabularyUtils';

// biome-ignore lint/correctness/noGlobalDirnameFilename: Jest runs tests as CommonJS, where `import.meta` does not parse.
const testDir = __dirname;
const kitRoot = path.resolve(
    testDir,
    '../../../../../node_modules/@aragon/gov-ui-kit',
);

const readCss = (...directories: string[]) =>
    directories
        .map((directory) => path.join(kitRoot, directory))
        .flatMap((directory) =>
            readdirSync(directory)
                .filter((file) => file.endsWith('.css'))
                .map((file) =>
                    readFileSync(path.join(directory, file), 'utf8'),
                ),
        )
        .join('\n');

const variablesOf = (css: string, pattern: RegExp) =>
    new Set([...css.matchAll(pattern)].map(([, name]) => name));

describe('roleVocabulary utils', () => {
    const vocabulary = roleVocabularyUtils.getVocabulary();

    // The generated CSS is the vocabulary the classes actually read: every role it holds must be known here, so a role
    // added to the token sources that this module would miss fails the test.
    it('knows every colour role of the generated kit and app CSS', () => {
        const css = readCss(
            'src/theme/tokens/semantic',
            'design-system/tokens/app',
        );
        const generated = variablesOf(
            css,
            /--guk-((?:bg|text|border|icon|ring)-[a-z0-9-]+):/g,
        );
        const known = new Set(
            Object.entries(vocabulary.colour).flatMap(([family, roles]) =>
                [...roles].map((role) => `${family}-${role}`),
            ),
        );

        expect(generated.size).toBeGreaterThan(0);
        expect(known).toEqual(generated);
    });

    it('knows every typography role and exception of the generated kit and app CSS', () => {
        const css = readCss(
            'src/theme/tokens/typography',
            'design-system/tokens/app',
        );
        const generated = variablesOf(
            css,
            /--guk-type-font-family-([a-z0-9-]+):/g,
        );

        expect(
            new Set([...vocabulary.typeRoles, ...vocabulary.typeExceptions]),
        ).toEqual(generated);
        expect(vocabulary.typeRoles).toEqual(
            expect.arrayContaining([
                'display',
                'body',
                'control-sm',
                'tooltip',
            ]),
        );
        expect(vocabulary.typeRoles).toHaveLength(15);
        expect(vocabulary.typeExceptions).toContain('body--unstepped');
        expect(vocabulary.typeModifiers).toEqual(['strong', 'mono', 'numeric']);
    });

    it('maps every spacing variable of the generated kit and app CSS to its token', () => {
        const css = readCss(
            'src/theme/tokens/spacing',
            'design-system/tokens/app',
        );
        const generated = variablesOf(
            css,
            /--guk-space-((?:x|y|gap|height)-[a-z0-9-]+):/g,
        );
        const known = new Set(
            Object.entries(vocabulary.spacingByVariable).flatMap(
                ([dimension, values]) =>
                    [...values.keys()].map((value) => `${dimension}-${value}`),
            ),
        );

        expect(known).toEqual(generated);
        expect(vocabulary.spacingByVariable.gap.get('related')).toEqual(
            'gap-related',
        );
        expect(vocabulary.spacingByVariable.x.get('inset-item')).toEqual(
            'inset-item',
        );
        expect(vocabulary.spacingByVariable.height.get('control-md')).toEqual(
            'control-md',
        );
        expect(vocabulary.spacingRoles).toEqual(
            expect.arrayContaining(['inset-page', 'inset-nav', 'row']),
        );
        expect(vocabulary.spacingExceptions).toContain('inset-flush--0-24');
    });

    it('offers roles, modifiers and sizes as intended roles, never an exception', () => {
        const options = roleVocabularyUtils.getIntendedRoleOptions();

        expect(options.colour).toEqual(
            expect.arrayContaining([
                'bg-surface-secondary',
                'ring-accent-focus',
            ]),
        );
        expect(options.text).toEqual(
            expect.arrayContaining(['body', 'title-page', 'strong']),
        );
        expect(options.spacing).toEqual(
            expect.arrayContaining(['inset-item', 'gap-related', 'control-md']),
        );
        expect(
            [...options.text, ...options.spacing].some((role) =>
                role.includes('--'),
            ),
        ).toBe(false);
    });
});
