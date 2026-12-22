// Tests of the two checks that guard the tokens outside the generator (`pnpm test:tokens`): the exception uses and the
// removed tokens.

import assert from 'node:assert/strict';
import test from 'node:test';
import { compareUses, exceptionKeys, exceptionOf, listedUses } from './exceptionUses.mjs';
import { bumpsKitMajor, declaredVariables } from './removedTokens.mjs';

const keys = exceptionKeys(
    new Set(['gap-related--8-12', 'gap-tight--fixed-8', 'inset-tight--fixed-8', 'supporting--inline-alert']),
);

test('an exception counts as used in every form a class or variable takes', () => {
    for (const word of [
        'gap-related--8-12',
        'gap-x-related--8-12',
        'mt-related--8-12',
        'space-y-related--8-12',
        '--guk-space-gap-related--8-12',
    ]) {
        assert.equal(exceptionOf(word, keys), 'gap-related--8-12', word);
    }
    assert.equal(exceptionOf('type-supporting--inline-alert', keys), 'supporting--inline-alert');
});

test('a class of an inset exception does not count for the gap of the same step, and a role counts for nothing', () => {
    assert.equal(exceptionOf('px-inset-tight--fixed-8', keys), 'inset-tight--fixed-8');
    assert.equal(exceptionOf('gap-y-tight--fixed-8', keys), 'gap-tight--fixed-8');
    assert.equal(exceptionOf('gap-related', keys), undefined);
    assert.equal(exceptionOf('gap-related--8-16', keys), undefined);
});

const used = {
    'gap-related--8-12': ['apps/app/src/modules/a/statCard.tsx', 'packages/gov-ui-kit/src/core/card.tsx'],
    'supporting--inline-alert': ['apps/app/src/modules/a/statCard.tsx'],
};
const listed = listedUses(used);

test('the list holds the names of the files that use each exception', () => {
    assert.deepEqual(listed, {
        'gap-related--8-12': ['card.tsx', 'statCard.tsx'],
        'supporting--inline-alert': ['statCard.tsx'],
    });
    assert.deepEqual(compareUses(listed, used), { added: [], gone: [] });
});

test('a file that moves to another folder or workspace keeps its uses', () => {
    const moved = {
        'gap-related--8-12': ['apps/app/src/shared/b/statCard.tsx', 'packages/gov-ui-kit/src/core/card.tsx'],
        'supporting--inline-alert': ['apps/app/src/shared/b/statCard.tsx'],
    };
    assert.deepEqual(compareUses(listed, moved), { added: [], gone: [] });
});

test('an exception in a file that did not use it fails, also when another file stops using it', () => {
    const newUse = {
        ...used,
        'supporting--inline-alert': ['apps/app/src/modules/a/statCard.tsx', 'apps/app/src/c/newCard.tsx'],
    };
    assert.deepEqual(compareUses(listed, newUse).added, ['supporting--inline-alert  apps/app/src/c/newCard.tsx']);
    const swapped = {
        ...used,
        'gap-related--8-12': ['apps/app/src/c/newCard.tsx', 'packages/gov-ui-kit/src/core/card.tsx'],
    };
    assert.deepEqual(compareUses(listed, swapped), {
        added: ['gap-related--8-12  apps/app/src/c/newCard.tsx'],
        gone: ['gap-related--8-12  statCard.tsx'],
    });
});

test('a renamed or copied file counts as a new one', () => {
    const renamed = { ...used, 'supporting--inline-alert': ['apps/app/src/modules/a/statCardNew.tsx'] };
    assert.deepEqual(compareUses(listed, renamed), {
        added: ['supporting--inline-alert  apps/app/src/modules/a/statCardNew.tsx'],
        gone: ['supporting--inline-alert  statCard.tsx'],
    });
    const copied = {
        ...used,
        'supporting--inline-alert': ['apps/app/src/a/statCard.tsx', 'apps/app/src/b/statCard.tsx'],
    };
    assert.deepEqual(compareUses(listed, copied).added, [
        'supporting--inline-alert  apps/app/src/a/statCard.tsx',
        'supporting--inline-alert  apps/app/src/b/statCard.tsx',
    ]);
});

test('a listed use that no file makes any more is gone', () => {
    const { 'supporting--inline-alert': _, ...dropped } = used;
    assert.deepEqual(compareUses(listed, dropped), { added: [], gone: ['supporting--inline-alert  statCard.tsx'] });
});

test('the declared variables of a stylesheet leave out comments and uses', () => {
    const css = '@theme { /* --guk-old: 1px; */ --guk-a: 1px; --guk-b: var(--guk-c); }';
    assert.deepEqual([...declaredVariables(css)], ['--guk-a', '--guk-b']);
});

test('only a major bump of the kit in the frontmatter makes a changeset a major one', () => {
    assert.equal(bumpsKitMajor('---\n"@aragon/gov-ui-kit": major\n---\n\nText.'), true);
    assert.equal(bumpsKitMajor('---\n"@aragon/gov-ui-kit": minor\n---\n\nText.'), false);
    assert.equal(bumpsKitMajor('---\n"@aragon/app": major\n---\n\n"@aragon/gov-ui-kit": major'), false);
});
