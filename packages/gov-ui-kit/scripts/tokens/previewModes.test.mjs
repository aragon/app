// Tests that tie the names of the token preview modes together (`pnpm test:tokens`). A mode is named in the `preview`
// selectors of the *.config.json files (generated into design-system/tokens/preview/), in .storybook/tokenPreviews.json
// and in hand-written selectors of .storybook/style.css. A name that matches no generated selector sets an attribute
// no CSS reads, so the preview quietly shows Current. The app checks its own copies in tokenPreviewUtils.test.ts.

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const kitRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const previewDir = resolve(kitRoot, 'design-system/tokens/preview');
const read = (path) => readFileSync(resolve(kitRoot, path), 'utf8');

// `data-*` attribute -> sorted mode names, as the `[data-<attribute>="<mode>"]` selectors of the CSS name them.
const modesOf = (css) => {
    const modes = {};
    for (const [, attribute, mode] of css.matchAll(/\[data-([a-z-]+)="([^"]+)"\]/g)) {
        modes[attribute] = [...new Set([...(modes[attribute] ?? []), mode])].sort();
    }
    return modes;
};

const previewModes = modesOf(
    readdirSync(previewDir)
        .filter((name) => name.endsWith('.css'))
        .map((name) => readFileSync(resolve(previewDir, name), 'utf8'))
        .join('\n'),
);
const tokenPreviews = JSON.parse(read('.storybook/tokenPreviews.json'));

test('the Storybook token previews name exactly the modes the preview CSS declares', () => {
    const storybookModes = Object.fromEntries(
        tokenPreviews.map(({ attribute, modes }) => [attribute, [...modes].sort()]),
    );
    assert.deepEqual(storybookModes, previewModes);
});

test('the Storybook labels name only Current and the modes of their axis', () => {
    for (const { attribute, modes, labels } of tokenPreviews) {
        for (const mode of Object.keys(labels ?? {})) {
            assert.ok(mode === 'today' || modes.includes(mode), `label of unknown ${attribute} mode "${mode}"`);
        }
    }
});

test('the hand-written selectors of the Storybook stylesheet name declared modes', () => {
    for (const [attribute, modes] of Object.entries(modesOf(read('.storybook/style.css')))) {
        for (const mode of modes) {
            assert.ok(previewModes[attribute]?.includes(mode), `unknown ${attribute} mode "${mode}"`);
        }
    }
});
