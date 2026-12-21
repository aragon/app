// Tests of the token generator (`pnpm test:tokens`). Mutations run against a scratch copy of the token source; the
// repository files are never touched.

import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { compile } from 'tailwindcss';
import { generate, staleFiles } from './generate.mjs';
import { parseUtilities } from './lib/utilities.mjs';

const kitRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const sourceDir = resolve(kitRoot, 'design-system/tokens/source');
const cssFile = (name, layer = 'primitives') => resolve(kitRoot, `src/theme/tokens/${layer}/${name}.css`);
const previewFile = (name) => resolve(kitRoot, `design-system/tokens/preview/${name}.css`);

// A scratch copy of the source with one JSON file changed.
const mutated = (context, file, change) => {
    const dir = mkdtempSync(join(tmpdir(), 'govkit-tokens-'));
    context.after(() => rmSync(dir, { recursive: true, force: true }));
    cpSync(sourceDir, dir, { recursive: true });
    const json = JSON.parse(readFileSync(join(dir, file), 'utf8'));
    change(json);
    writeFileSync(join(dir, file), `${JSON.stringify(json, null, 4)}\n`);
    return dir;
};

// A scratch copy of the source with a preview mode added: its documents written to `modes/`, its selector (or the
// selector inside an at-rule) mapped to `entries` in the `preview` of `<layer>.config.json`.
const withMode = (context, layer, { documents = {}, previews }) => {
    const dir = mutated(context, `${layer}.config.json`, (config) => {
        const [file] = Object.keys(config.preview);
        for (const [selector, entries, atRule] of previews) {
            if (atRule) {
                config.preview[file][atRule] ??= {};
            }
            const target = atRule ? config.preview[file][atRule] : config.preview[file];
            target[selector] = entries;
        }
    });
    for (const [name, document] of Object.entries(documents)) {
        writeFileSync(join(dir, 'modes', name), `${JSON.stringify(document, null, 4)}\n`);
    }
    return dir;
};

test('the files on disk are what the source generates, and generation is deterministic', () => {
    const files = generate();
    assert.deepEqual(staleFiles(files), []);
    assert.deepEqual([...generate()], [...files]);
});

test('the role utilities and the variables they read are listed from the role CSS, base declarations only', () => {
    const css = `
        /* @utility commented-* { color: --value(--guk-nope-*); } */
        @utility bg-* {
            background-color: --value(--guk-bg-*);
        }
        @utility p-* {
            padding: --value(--guk-space-y-*) --value(--guk-space-x-*);
            @variant md {
                padding: --value(--guk-space-md-y-*) --value(--guk-space-md-x-*);
            }
        }
        @utility space-x-* {
            :where(& > :not(:last-child)) {
                margin-inline-start: calc(--value(--guk-space-gap-*) * 0);
                margin-inline-end: calc(--value(--guk-space-gap-*) * 1);
            }
        }
        @utility px-* {
            padding-inline: --value(--guk-space-x-*, --guk-space-gap-*);
        }
        @utility type-strong {
            font-weight: var(--guk-type-strong);
        }`;
    assert.deepEqual(parseUtilities(css), {
        'bg-*': [['--guk-bg-']],
        'p-*': [['--guk-space-y-'], ['--guk-space-x-']],
        'space-x-*': [['--guk-space-gap-']],
        'px-*': [['--guk-space-x-', '--guk-space-gap-']],
        'type-strong': [],
    });
});

test('a changed role utility makes variables.json stale', (context) => {
    const dir = mkdtempSync(join(tmpdir(), 'govkit-roles-'));
    context.after(() => rmSync(dir, { recursive: true, force: true }));
    cpSync(resolve(kitRoot, 'src/theme/tokens'), dir, { recursive: true });
    const file = join(dir, 'spacingRoles.css');
    const original = readFileSync(file, 'utf8');
    const drifted = original.replace('@utility ps-* {', '@utility pe-* {');
    assert.notEqual(drifted, original);
    writeFileSync(file, drifted);
    assert.deepEqual(staleFiles(generate(sourceDir, dir)), [resolve(kitRoot, 'design-system/tokens/variables.json')]);
});

test('the generated CSS keeps its constructs', () => {
    const files = generate();
    const css = (name) => files.get(cssFile(name));
    assert.match(css('colors'), /GENERATED/);
    assert.match(css('colors'), /@theme \{\n {4}--color-\*: initial;\n {4}--color-primary-50: #f5f8ff;/);
    assert.match(css('colors'), /--color-primary-500: #003bf5;/);
    assert.match(css('colors'), /--color-transparent: transparent;/);
    assert.match(css('borderRadius'), /--radius-none: none;/);
    assert.match(css('focusRing'), /--ring-color-primary: var\(--color-primary-200\);/);
    assert.match(css('shadows'), /--shadow-neutral: 0px 1px 3px 0px rgba\(97, 110, 124, 0\.1\), 0px 1px 2px -1px rgba/);
    assert.match(css('typography'), /--font-sans: "Manrope", ui-sans-serif, /);
    assert.match(css('typography'), /--leading-default-lg: calc\(1\.75 \/ 1\.125\);/);
    // Pixel breakpoints stay in a plain :root rule, rem breakpoints in @theme.
    assert.match(css('breakpoints'), /:root \{\n {4}--breakpoint-sm-px: 640;/);
    assert.match(css('breakpoints'), /@theme \{\n {4}--breakpoint-\*: initial;\n {4}--breakpoint-sm: 40rem;/);
    assert.match(css('index'), /@import "\.\/borderRadius\.css";\n@import "\.\/breakpoints\.css";/);
});

test('a typography composite becomes one theme variable per part, a part alias a var()', () => {
    const css = generate().get(cssFile('roles', 'typography'));
    assert(
        css.includes(
            [
                '--guk-type-font-family-display: var(--font-sans);',
                '--guk-type-font-size-display: var(--text-3xl);',
                '--guk-type-font-weight-display: var(--font-weight-normal);',
                '--guk-type-letter-spacing-display: 0px;',
                '--guk-type-line-height-display: var(--leading-tight);',
                '--guk-type-md-font-size-display: var(--text-5xl);',
                '--guk-type-md-line-height-display: var(--leading-tight);',
                '--guk-type-md-letter-spacing-display: 0px;',
            ].join('\n    '),
        ),
    );
    assert.match(css, /--guk-type-line-height-supporting--framework-leading: var\(--leading-default-sm\);/);
    assert.match(css, /--guk-type-strong: var\(--font-weight-semibold\);/);
    assert.doesNotMatch(css, /--guk-type-md-font-(family|weight)-/);
});

test('a layer lays out the tokens of its own document, in its own dir', () => {
    const files = generate();
    const css = (path) => files.get(resolve(kitRoot, path));
    assert.match(css('design-system/tokens/app/colors.css'), /--guk-bg-body-sidebar: var\(--color-neutral-25\);/);
    assert.doesNotMatch(css('src/theme/tokens/semantic/colors.css'), /--guk-bg-body-sidebar:/);
    assert.match(css('design-system/tokens/app/typography.css'), /--guk-type-font-size-body--xmaquina-header:/);
    assert.doesNotMatch(css('src/theme/tokens/typography/roles.css'), /xmaquina/);
});

test('a spacing value becomes a theme variable per dimension and width, the app-only ones in the app layer', () => {
    const files = generate();
    const css = (path) => files.get(resolve(kitRoot, path));
    const roles = css('src/theme/tokens/spacing/roles.css');
    assert(
        roles.includes(
            [
                '--guk-space-x-inset-item: 16px;',
                '--guk-space-md-x-inset-item: 24px;',
                '--guk-space-y-inset-item: 12px;',
                '--guk-space-md-y-inset-item: 20px;',
            ].join('\n    '),
        ),
    );
    // A gap drops its `gap-` prefix; a size names its dimension; an exception keeps its pattern.
    assert.match(roles, /--guk-space-gap-related: 12px;\n {4}--guk-space-md-gap-related: 12px;/);
    assert.match(roles, /--guk-space-height-control-md: 40px;/);
    assert.match(roles, /--guk-space-gap-related--8-12: 8px;\n {4}--guk-space-md-gap-related--8-12: 12px;/);
    assert.match(css('design-system/tokens/app/spacing.css'), /--guk-space-x-inset-page: 16px;/);
    assert.doesNotMatch(roles, /inset-page/);
});

test('a status shadow primitive has no class name, and each status shadow role aliases one', () => {
    const files = generate();
    const declarations = (layer) =>
        [...files.get(resolve(kitRoot, `src/theme/tokens/${layer}/shadows.css`)).matchAll(/^ {4}(--[\w-]+): (.+);$/gm)]
            .map(([, name, value]) => [name, value])
            .filter(([name]) => /^--shadow-(?:[a-z]+-)*(?:success|warning|critical|info)(?:-|$)/.test(name));
    assert.deepEqual(declarations('primitives'), []);
    const roles = declarations('semantic');
    assert(roles.length > 0);
    for (const [name, value] of roles) {
        assert.match(value, /^var\(--guk-shadow-[\w-]+\)$/, name);
    }
});

test("a token's description is a comment above it, a role group's once above its first part", () => {
    const files = generate();
    const css = (path) => files.get(resolve(kitRoot, path));
    assert.match(
        css('src/theme/tokens/semantic/colors.css'),
        /@theme \{\n {4}\/\* Use for the main surface: [^\n]* \*\/\n {4}--guk-bg-surface-primary: /,
    );
    // A description too long for one line wraps, its continuation aligned with the text.
    assert.match(css('src/theme/tokens/semantic/colors.css'), /\n {4}\/\* Use [^\n]*\n {7}\S[^\n]* \*\/\n {4}--guk-/);
    const typography = css('src/theme/tokens/typography/roles.css');
    const display = 'Use for the one statement a landing screen leads with.';
    assert.equal(typography.split(display).length, 2);
    assert.match(typography, /landing screen leads with\.[^\n]* \*\/\n {4}--guk-type-font-family-display: /);
    // A token without a description stands apart from the commented one before it.
    assert.match(css('src/theme/tokens/primitives/borderRadius.css'), /--radius-base: 6px;\n\n {4}--radius-lg: 8px;/);
    for (const [file, text] of files) {
        if (file.endsWith('.css')) {
            for (const line of text.split('\n').filter((line) => /^\s*(\/\*|\S.*\*\/$)/.test(line))) {
                assert(line.length <= 120, `${file}: ${line}`);
            }
        }
    }
    // Previews hold values only: no comment but the header.
    for (const name of ['colors', 'typography', 'spacing']) {
        assert.equal(files.get(previewFile(name)).split('/*').length, 2, name);
    }
});

test('the variable map gives each variable the description its CSS comment carries, every part of a role its own', () => {
    const map = JSON.parse(generate().get(resolve(kitRoot, 'design-system/tokens/variables.json')));
    const descriptions = map.$descriptions;
    assert.match(descriptions['--guk-bg-surface-primary'], /^Use for the main surface: /);
    // Every part of a typography role carries the role group's description.
    assert.match(
        descriptions['--guk-type-font-family-display'],
        /^Use for the one statement a landing screen leads with/,
    );
    assert.equal(descriptions['--guk-type-font-size-display'], descriptions['--guk-type-font-family-display']);
    // A primitive has no description, so it is left out.
    assert.equal(descriptions['--radius-lg'], undefined);
    const variables = new Set(
        Object.entries(map).flatMap(([key, layer]) => (key.startsWith('$') ? [] : Object.keys(layer))),
    );
    for (const name of Object.keys(descriptions)) {
        assert(variables.has(name), `${name} has a description but no token`);
    }
});

// The token paths of the role layers with no `$description` of their own or on a group above them (the document's
// own does not count). Primitives and the mode documents are values, not roles. A spacing exception's name spells its
// value (`gap-related--8-12`, `control-lg--fixed-8`), so it needs no description; one whose name does not, does.
const ROLE_DOCUMENTS = ['semantic', 'typography', 'spacing', 'app'];
const SPELLED_SPACING_EXCEPTION = /^space\.exception\.[\w-]+--(?:fixed-\d+|\d+-\d+)(?:\.|$)/;
const undescribed = (dir) =>
    ROLE_DOCUMENTS.flatMap((layer) => {
        const missing = [];
        const walk = (node, path, described) => {
            const own = path !== '' && typeof node.$description === 'string' && node.$description.trim() !== '';
            if (Object.hasOwn(node, '$value')) {
                if (!(own || described) && !SPELLED_SPACING_EXCEPTION.test(path)) {
                    missing.push(`${layer}: ${path}`);
                }
                return;
            }
            for (const [key, child] of Object.entries(node)) {
                if (!key.startsWith('$')) {
                    walk(child, path ? `${path}.${key}` : key, own || described);
                }
            }
        };
        walk(JSON.parse(readFileSync(join(dir, `${layer}.tokens.json`), 'utf8')), '', false);
        return missing;
    });

test('every role has a description of its own or on its role group', () => {
    assert.deepEqual(undescribed(sourceDir), []);
});

test('a role without a description is reported, a spacing exception that spells its value is not', (context) => {
    const dir = mutated(context, 'semantic.tokens.json', ({ semantic }) => {
        delete semantic.bg.surface.primary.$description;
    });
    const json = JSON.parse(readFileSync(join(dir, 'spacing.tokens.json'), 'utf8'));
    delete json.space.role['gap-related'].$description;
    json.space.exception['gap-related--spelled'] = structuredClone(json.space.exception['gap-related--8-12']);
    writeFileSync(join(dir, 'spacing.tokens.json'), JSON.stringify(json));
    assert.deepEqual(undescribed(dir), [
        'semantic: semantic.bg.surface.primary',
        'spacing: space.role.gap-related.base',
        'spacing: space.role.gap-related.md',
        'spacing: space.exception.gap-related--spelled.base',
        'spacing: space.exception.gap-related--spelled.md',
    ]);
});

test('a changed token makes its file stale', (context) => {
    const dir = mutated(context, 'primitives.tokens.json', (json) => {
        json.radius['3xl'].$value.value = 25;
    });
    assert.deepEqual(staleFiles(generate(dir)), [cssFile('borderRadius')]);
});

test('a shadow preserves inset per layer and supports a whole-token alias', (context) => {
    const dir = mutated(context, 'primitives.tokens.json', ({ shadow }) => {
        shadow.neutral.$value[0].inset = true;
        shadow.neutral.$value[1].inset = false;
        shadow['neutral-sm'].$value = '{shadow.neutral}';
    });
    const css = generate(dir).get(cssFile('shadows'));
    assert.match(css, /--shadow-neutral-sm: var\(--shadow-neutral\);/);
    assert.match(css, /--shadow-neutral: inset 0px 1px 3px 0px rgba\([^)]+\), 0px 1px 2px -1px rgba/);
});

for (const [field, reference] of [
    ['offsetX', '{spacing.base}'],
    ['color', '{color.primary.500}'],
    ['inset', { $ref: '#/shadow/neutral/$value/0/inset' }],
]) {
    test(`a shadow reference in ${field} identifies the unsupported field`, (context) => {
        const dir = mutated(context, 'primitives.tokens.json', ({ shadow }) => {
            shadow['neutral-sm'].$value[0][field] = reference;
        });
        assert.throws(() => generate(dir), { message: `Unsupported shadow reference at shadow.neutral-sm.0.${field}` });
    });
}

test('a reference used as a shadow layer identifies the unsupported layer', (context) => {
    const dir = mutated(context, 'primitives.tokens.json', ({ shadow }) => {
        shadow['neutral-sm'].$value.push('{shadow.primary}');
    });
    assert.throws(() => generate(dir), { message: 'Unsupported shadow reference at shadow.neutral-sm.1' });
});

test('a colour without a hex gets it written into the source', (context) => {
    const dir = mutated(context, 'primitives.tokens.json', (json) => {
        delete json.color.primary['500'].$value.hex;
    });
    const files = generate(dir);
    const source = join(dir, 'primitives.tokens.json');
    assert.deepEqual(staleFiles(files), [source]);
    assert.equal(files.get(source), readFileSync(join(sourceDir, 'primitives.tokens.json'), 'utf8'));
});

for (const [name, file, change, expected] of [
    [
        'a dangling alias',
        'primitives.tokens.json',
        (json) => {
            json.ring.color.primary.$value = '{color.missing.100}';
        },
        /Missing alias target: color\.missing\.100 \(from ring\.color\.primary\)/,
    ],
    [
        'an alias cycle',
        'primitives.tokens.json',
        (json) => {
            json.ring.color.primary.$value = '{ring.color.success}';
            json.ring.color.success.$value = '{ring.color.primary}';
        },
        /Alias cycle/,
    ],
    [
        'an alias of another type',
        'primitives.tokens.json',
        (json) => {
            json.ring.color.primary.$value = '{spacing.base}';
        },
        /Alias type mismatch: ring\.color\.primary/,
    ],
    [
        'a typography part alias of another type',
        'typography.tokens.json',
        ({ type }) => {
            type.role.display.base.$value.fontSize = '{color.primary.500}';
        },
        /Alias type mismatch: type\.role\.display\.base\.fontSize/,
    ],
    [
        'a ratio that is not its number',
        'primitives.tokens.json',
        ({ font }) => {
            font.leadingDefault.lg.$extensions['org.aragon.gov-ui-kit'].ratio = [1.75, 1.25];
        },
        /The ratio 1\.75 \/ 1\.25 is not 1\.5555555555555556/,
    ],
    [
        'a value of another type',
        'primitives.tokens.json',
        (json) => {
            json.color.transparent.$value = structuredClone(json.spacing.base.$value);
        },
        /DTCG value color\.transparent/,
    ],
    [
        'a hex that disagrees with its components',
        'primitives.tokens.json',
        (json) => {
            json.color.primary['500'].$value.hex = '#112233';
        },
        /Colour hex #112233 does not match its components \(#003bf5\).*set the components to \[0\.0666/,
    ],
    [
        'a changed schema version',
        'primitives.tokens.json',
        (json) => {
            json.$schema = 'https://example.com/other.json';
        },
        /DTCG schema version changed/,
    ],
    [
        'a token the layout does not place',
        'primitives.tokens.json',
        (json) => {
            json.zindex = { $type: 'number', modal: { $value: 30 } };
        },
        /places no CSS for: zindex\.modal/,
    ],
    [
        'a token the layout places twice',
        'primitives.config.json',
        (json) => {
            json.files['colors.css']['@theme'].push('color.primary');
        },
        /token color\.primary\.50 is placed twice/,
    ],
    [
        'a layout line that matches no token',
        'primitives.config.json',
        (json) => {
            json.files['colors.css']['@theme'].push('colour');
        },
        /no token at or under colour/,
    ],
    [
        'two tokens with one CSS name',
        'semantic.config.json',
        (json) => {
            json.cssNames['semantic.text.*.*'] = '--guk-bg-$1-$2';
        },
        /semantic\.text\.\S+ and semantic\.bg\.\S+ share the CSS name --guk-bg-/,
    ],
    [
        'a dangling alias in a mode',
        'modes/semantic.next.tokens.json',
        ({ semantic }) => {
            semantic.bg.surface.primary.$value = '{palette.missing.0}';
        },
        /Missing alias target: palette\.missing\.0 \(from semantic\.bg\.surface\.primary\)/,
    ],
]) {
    test(`the generator rejects ${name}`, (context) => {
        assert.throws(() => generate(mutated(context, file, change)), expected);
    });
}

// A preview file's declarations per mode selector, for a scratch source (or the repository's).
const previewModes = (dir, file = 'colors') =>
    Object.fromEntries(
        [
            ...generate(dir)
                .get(previewFile(file))
                .matchAll(/\n(\S[^{\n]*) \{\n([^}]*)\}/g),
        ].map(([, selector, body]) => [selector, body.trim().split(/\n\s*/)]),
    );
const NEXT_V3_SIO = ':root[data-theme="next-v3-sio"], [data-theme="next-v3-sio"]';
const TEST_TYPOGRAPHY = ':root[data-typography="test"], [data-typography="test"]';

test('in a mode, an exception follows its role by the rule, and a CSS line is written as is', (context) => {
    const dir = withMode(context, 'typography', {
        previews: [
            [
                TEST_TYPOGRAPHY,
                [
                    'modes/typography.next.tokens.json',
                    { 'type.exception.*--*': 'type.role.$1' },
                    '--guk-type-numeric: tabular-nums;',
                ],
            ],
        ],
    });
    const json = JSON.parse(readFileSync(join(dir, 'modes/typography.next.tokens.json'), 'utf8'));
    json.type.role.caption.base.$value.fontSize = '{font.size.5xl}';
    writeFileSync(join(dir, 'modes/typography.next.tokens.json'), JSON.stringify(json));
    // The kit's exceptions and the app's alike.
    const exceptions = ['typography', 'app'].flatMap((layer) =>
        Object.keys(JSON.parse(readFileSync(join(sourceDir, `${layer}.tokens.json`), 'utf8')).type.exception),
    );
    const captions = ['caption', ...exceptions.filter((name) => name.startsWith('caption--'))];
    const lines = previewModes(dir, 'typography')[TEST_TYPOGRAPHY];
    assert.deepEqual(
        lines.filter((line) => /^--guk-type-font-size-caption(--|:)/.test(line)).sort(),
        captions.map((name) => `--guk-type-font-size-${name}: 3rem;`).sort(),
    );
    assert.equal(lines.at(-1), '--guk-type-numeric: tabular-nums;');
});

test('a mode override adds exactly its declaration to every mode built on its document', (context) => {
    const dir = mutated(context, 'modes/semantic.next.tokens.json', ({ semantic }) => {
        semantic.bg.surface.primary.$value = { colorSpace: 'srgb', components: [0x11 / 255, 0x22 / 255, 0x33 / 255] };
    });
    const before = previewModes();
    const after = previewModes(dir);
    // Sio – Light is the Next documents with its own overrides on top, so it takes the change; Sio – Dark stays the same.
    assert.deepEqual(
        after[NEXT_V3_SIO].filter((line) => !before[NEXT_V3_SIO].includes(line)),
        ['--guk-bg-surface-primary: #112233;'],
    );
    assert.equal(after[NEXT_V3_SIO].length, before[NEXT_V3_SIO].length + 1);
    const inheriting = { [NEXT_V3_SIO]: [] };
    assert.deepEqual({ ...after, ...inheriting }, { ...before, ...inheriting });
});

test('a token a mode leaves at its default value is not written', (context) => {
    const { color } = JSON.parse(readFileSync(join(sourceDir, 'primitives.tokens.json'), 'utf8'));
    const dir = mutated(context, 'modes/semantic.next-v3-sio.tokens.json', ({ semantic }) => {
        semantic.text.surface.placeholder.$value = color.neutral['300'].$value;
    });
    const before = previewModes()[NEXT_V3_SIO];
    const after = previewModes(dir)[NEXT_V3_SIO];
    assert.deepEqual(
        before.filter((line) => !after.includes(line)),
        before.filter((line) => line.startsWith('--guk-text-surface-placeholder:')),
    );
    assert.equal(after.length, before.length - 1);
});

const spacingPreview = (dir) => generate(dir).get(previewFile('spacing'));
const SPACING = (mode) => `:root[data-spacing="${mode}"], [data-spacing="${mode}"]`;
// The declarations of one top-level block of a preview file, or of the block inside one at-rule.
const declarations = (css, selector, atRule) => {
    const scope = atRule ? css.slice(css.indexOf(`\n${atRule} {`)) : css;
    const body = scope.slice(scope.indexOf(`${selector} {\n`) + selector.length + 3);
    return body.slice(0, body.indexOf('}')).trim().split(/\n\s*/);
};
// A spacing mode document setting each `[path, base, md]`; a missing `md` keeps the default.
const spacingDocument = (values) => {
    const space = { $type: 'dimension' };
    for (const [path, base, md] of values) {
        const node = path.split('.').reduce((group, key) => {
            group[key] ??= {};
            return group[key];
        }, space);
        node.base = { $value: { value: base, unit: 'px' } };
        if (md != null) {
            node.md = { $value: { value: md, unit: 'px' } };
        }
    }
    return { $schema: 'https://www.designtokens.org/schemas/2025.10/format.json', space };
};
const SPACING_RULE = {
    'space.exception.control-*--*': 'space.size.control-$1',
    'space.exception.*--*': 'space.role.$1',
};

test('in a mode, an exception the mode document sets keeps its value; the others follow their role', (context) => {
    const dir = withMode(context, 'spacing', {
        documents: {
            'spacing.test.tokens.json': spacingDocument([
                ['role.gap-related', 20],
                ['exception.gap-related--fixed-12', 8, 12],
            ]),
        },
        previews: [[SPACING('test'), ['modes/spacing.test.tokens.json', SPACING_RULE]]],
    });
    const lines = declarations(spacingPreview(dir), SPACING('test'));
    assert(lines.includes('--guk-space-gap-related: 20px;'));
    assert(lines.includes('--guk-space-gap-related--8-12: 20px;'));
    // gap-related--fixed-12 has its own value in the mode document.
    assert(lines.includes('--guk-space-gap-related--fixed-12: 8px;'));
});

test('a mode inside an at-rule adds to the same mode outside it and writes only what differs from it', (context) => {
    const mode = (coarseHeight) =>
        withMode(context, 'spacing', {
            documents: {
                'spacing.test.tokens.json': spacingDocument([
                    ['size.control-md.height', 36, 36],
                    ['size.control-lg.y', 8, 8],
                ]),
                'spacing.test.coarse.tokens.json': spacingDocument([
                    ['size.control-md.height', coarseHeight, 40],
                    ['size.control-lg.y', 12, 12],
                ]),
            },
            previews: [
                [SPACING('test'), ['modes/spacing.test.tokens.json', SPACING_RULE]],
                [SPACING('test'), ['modes/spacing.test.coarse.tokens.json'], '@media (pointer: coarse)'],
            ],
        });
    const css = spacingPreview(mode(40));
    const coarse = declarations(css, SPACING('test'), '@media (pointer: coarse)');
    const fine = declarations(css, SPACING('test'));
    assert(coarse.includes('--guk-space-height-control-md: 40px;'));
    assert(fine.includes('--guk-space-height-control-md: 36px;'));
    // An exception that follows its size follows it inside the at-rule too.
    assert(coarse.includes('--guk-space-y-control-lg--fixed-16: 12px;'));
    assert.deepEqual(
        coarse.filter((line) => fine.includes(line)),
        [],
    );
    const after = declarations(spacingPreview(mode(36)), SPACING('test'), '@media (pointer: coarse)');
    assert.deepEqual(
        coarse.filter((line) => !after.includes(line)),
        ['--guk-space-height-control-md: 40px;'],
    );
});

// The kit's token CSS and Tailwind compiled with `extra` CSS after them, for the given class candidates.
const compileTokens = async (extra, candidates) => {
    const loadStylesheet = async (id, base) => {
        const path =
            id === 'tailwindcss' ? fileURLToPath(import.meta.resolve('tailwindcss/index.css')) : resolve(base, id);
        return { path, base: dirname(path), content: readFileSync(path, 'utf8') };
    };
    const entry = ['@import "./src/theme/tokens/index.css";', '@import "tailwindcss";', extra].join('\n');
    const { build } = await compile(entry, { base: kitRoot, loadStylesheet });
    return build(candidates);
};

test('role classes compile once, after their primitive siblings, and keep variants and @apply', async () => {
    const css = await compileTokens('.probe { @apply bg-surface-primary; }', [
        'bg-surface-primary',
        'bg-neutral-0',
        'text-surface-primary',
        'icon-surface-primary',
        'text-sm',
        'border-2',
        'border-surface-primary',
        'border-t-surface-primary',
        'ring-accent-focus',
        'hover:bg-surface-hover',
        'aria-disabled:text-surface-disabled',
        'md:border-x-accent-default',
        'shadow-raised-success',
    ]);
    const rule = (selector) => {
        const rules = css.match(
            new RegExp(`\\n\\s*${selector.replace(/[\\.:[\]()"=]/g, '\\$&')} \\{\\n([^}]*)\\}`, 'g'),
        );
        assert.equal(rules?.length, 1, `one rule for ${selector}`);
        return rules[0].split('{')[1].trim().replace(/\s+/g, ' ');
    };
    assert.equal(rule('.bg-surface-primary'), 'background-color: var(--guk-bg-surface-primary); }');
    assert.equal(rule('.text-surface-primary'), 'color: var(--guk-text-surface-primary); }');
    assert.equal(rule('.icon-surface-primary'), 'color: var(--guk-icon-surface-primary); }');
    assert.equal(rule('.border-surface-primary'), 'border-color: var(--guk-border-surface-primary); }');
    assert.equal(rule('.border-t-surface-primary'), 'border-top-color: var(--guk-border-surface-primary); }');
    assert.equal(rule('.ring-accent-focus'), '--tw-ring-color: var(--guk-ring-accent-focus); }');
    assert.equal(rule('.bg-neutral-0'), 'background-color: var(--color-neutral-0); }');
    assert.match(rule('.text-sm'), /^font-size: var\(--text-sm\);/);
    assert.match(rule('.border-2'), /border-width: 2px;/);
    assert.equal(rule('.hover\\:bg-surface-hover:hover'), 'background-color: var(--guk-bg-surface-hover); }');
    assert.equal(
        rule('.aria-disabled\\:text-surface-disabled[aria-disabled="true"]'),
        'color: var(--guk-text-surface-disabled); }',
    );
    assert.equal(rule('.md\\:border-x-accent-default'), 'border-inline-color: var(--guk-border-accent-default); }');
    assert.equal(rule('.probe'), 'background-color: var(--guk-bg-surface-primary); }');
    // A status shadow class reads the primitive's variable, which a preview mode overrides.
    assert.match(rule('.shadow-raised-success'), /^--tw-shadow: var\(--guk-shadow-success-sm\);/);
    assert(css.indexOf('.bg-neutral-0 {') < css.indexOf('.bg-surface-primary {'));
    assert(css.indexOf('.icon-surface-primary {') < css.indexOf('.text-surface-primary {'));
    assert.match(css, /--guk-bg-surface-primary: var\(--color-neutral-0\);/);
    assert.doesNotMatch(css, /--guk-bg-surface-tertiary:/);
});

test('type roles compile with variants and @apply, before raw type classes and the modifiers', async () => {
    const css = await compileTokens('.probe { @apply type-supporting type-strong; }', [
        'type-supporting',
        'type-title-item--entity-list',
        'md:type-control',
        'placeholder:type-caption',
        'text-lg',
        'leading-normal',
        'font-semibold',
        'tracking-wide',
        'type-strong',
        'type-mono',
        'type-numeric',
        'type-nonexistent',
    ]);
    const role = css.slice(css.indexOf('.type-supporting {'), css.indexOf('.type-title-item--entity-list {'));
    assert.match(role, /^\.type-supporting \{\n\s+font-family: var\(--guk-type-font-family-supporting\);/);
    // The md step sets the parts that may step, not the family and the weight.
    assert.match(
        role,
        /@media \(width >= 48rem\) \{\n\s+font-size: var\(--guk-type-md-font-size-supporting\);\n\s+line-height: var\(--guk-type-md-line-height-supporting\);\n\s+letter-spacing: var\(--guk-type-md-letter-spacing-supporting\);\n\s+\}/,
    );
    assert.match(css, /\.placeholder\\:type-caption::placeholder \{/);
    assert.match(css, /@media \(width >= 48rem\) \{\n\s+\.md\\:type-control \{/);
    assert.match(css, /\.probe \{[\s\S]*\n {2}\}\n {2}font-weight: var\(--guk-type-strong\);\n\}/);
    for (const later of ['.text-lg {', '.leading-normal {', '.font-semibold {', '.tracking-wide {', '.type-strong {']) {
        assert(css.indexOf('.type-title-item--entity-list {') < css.indexOf(later), `the roles before ${later}`);
    }
    // The modifiers' variables are emitted with their classes; numeric falls back to the parent's figures.
    assert.match(css, /--guk-type-strong: var\(--font-weight-semibold\);/);
    assert.match(css, /--guk-type-mono: var\(--font-mono\);/);
    assert.match(css, /\.type-numeric \{\n\s+font-variant-numeric: var\(--guk-type-numeric, inherit\);/);
    assert.doesNotMatch(css, /--tw-leading: var\(--guk|--guk-type-font-size-display:|type-nonexistent/);
});

test('a type role steps with the md variant of the build that compiles it', async () => {
    const css = await compileTokens('@custom-variant md { @container app (width >= 48rem) { @slot; } }', [
        'type-supporting',
    ]);
    assert.match(css, /@container app \(width >= 48rem\) \{\n\s+font-size: var\(--guk-type-md-font-size-supporting\);/);
});

test('spacing roles step with md and sort before raw classes of their property; between two the later name wins', async () => {
    const candidates = ['gap-3', 'gap-related--8-12', 'gap-related', 'p-4', 'p-inset-surface', 'mt-2', 'mt-section'];
    const css = await compileTokens('', [
        ...candidates,
        'h-10',
        'h-control-md',
        'space-y-4',
        'space-y-section',
        'gap-related!',
    ]);
    const at = (selector) => {
        const index = css.indexOf(`\n  ${selector} `);
        assert(index >= 0, selector);
        return index;
    };
    assert(at('.gap-related') < at('.gap-related--8-12'));
    for (const [role, raw] of [
        ['.gap-related--8-12', '.gap-3'],
        ['.p-inset-surface', '.p-4'],
        ['.mt-section', '.mt-2'],
        ['.h-control-md', '.h-10'],
        [':where(.space-y-section', ':where(.space-y-4'],
    ]) {
        assert(at(role) < at(raw), `${role} before ${raw}`);
    }
    assert.match(
        css,
        /\.p-inset-surface \{\n\s+padding: var\(--guk-space-y-inset-surface\) var\(--guk-space-x-inset-surface\);\n\s+@media \(width >= 48rem\) \{\n\s+padding: var\(--guk-space-md-y-inset-surface\) var\(--guk-space-md-x-inset-surface\);/,
    );
    // A gap role reads the gaps from any padding or margin family.
    assert.match(css, /\.mt-section \{\n\s+margin-top: var\(--guk-space-gap-section\);/);
    assert.match(css, /\.gap-related\\! \{\n\s+gap: var\(--guk-space-gap-related\) !important;/);
    assert.match(css, /\.h-control-md \{\n\s+height: var\(--guk-space-height-control-md\);/);
});

// A lint rule's regexes, matched like Grit: against the whole node text.
const lintPatterns = (rule, language = 'js') =>
    readFileSync(resolve(kitRoot, `biome-plugins/${language}/${rule}.grit`), 'utf8').match(/r"[^"]*"/g);
const lintMatcher = (rule) => {
    const patterns = lintPatterns(rule).map(
        (pattern) => new RegExp(`^(?:${pattern.slice(2, -1).replace('(?s)', '')})$`, 's'),
    );
    return (text) => patterns.some((pattern) => pattern.test(text));
};

for (const rule of ['noPrimitiveColors', 'noPrimitiveTypography', 'noPrimitiveSpacing']) {
    test(`the js and css plugins of ${rule} match the same classes`, () => {
        assert(lintPatterns(rule).length > 0);
        assert.deepEqual(lintPatterns(rule, 'css'), lintPatterns(rule));
    });
}

test('the spacing lint flags raw spacing classes and nothing that merely starts like one', () => {
    const flagged = lintMatcher('noPrimitiveSpacing');
    for (const text of [
        'flex p-4',
        'md:gap-x-2.5',
        '-ml-1',
        'mt-px',
        'pt-[72px]',
        'mt-(--offset)',
        'py-2!',
        'gap-0.5',
    ]) {
        assert(flagged(text), text);
    }
    for (const text of [
        'p-0 gap-0',
        'mx-auto',
        'px-inset-item',
        'gap-related--8-12',
        'top-4',
        'h-10',
        'space-y-reverse',
    ]) {
        assert(!flagged(text), text);
    }
});

test('the typography lint flags primitive type classes and nothing that merely starts like one', () => {
    const flagged = lintMatcher('noPrimitiveTypography');
    for (const text of [
        'p-2 text-sm',
        'md:text-lg/6',
        'leading-6',
        'font-semibold!',
        '-tracking-wide',
        'text-[13px]',
    ]) {
        assert(flagged(text), text);
    }
    for (const text of ['text-(length:--x)', 'leading-(--x)', 'leading-[1.2]', 'font-[550]', '[font-size:12px]']) {
        assert(flagged(text), text);
    }
    for (const text of [
        'tracking-id',
        'leading-zero',
        'text-surface-primary',
        'font-mono',
        'type-supporting',
        'context-sm',
    ]) {
        assert(!flagged(text), text);
    }
});
