// Tests of the two checks that guard the tokens outside the generator (`pnpm test:tokens`): the exception uses and the
// removed tokens.

import assert from 'node:assert/strict';
import test from 'node:test';
import { exceptionKeys, exceptionOf } from './exceptionUses.mjs';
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

test('the declared variables of a stylesheet leave out comments and uses', () => {
    const css = '@theme { /* --guk-old: 1px; */ --guk-a: 1px; --guk-b: var(--guk-c); }';
    assert.deepEqual([...declaredVariables(css)], ['--guk-a', '--guk-b']);
});

test('only a major bump of the kit in the frontmatter makes a changeset a major one', () => {
    assert.equal(bumpsKitMajor('---\n"@aragon/gov-ui-kit": major\n---\n\nText.'), true);
    assert.equal(bumpsKitMajor('---\n"@aragon/gov-ui-kit": minor\n---\n\nText.'), false);
    assert.equal(bumpsKitMajor('---\n"@aragon/app": major\n---\n\n"@aragon/gov-ui-kit": major'), false);
});
