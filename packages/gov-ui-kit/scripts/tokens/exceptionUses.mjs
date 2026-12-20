#!/usr/bin/env node
/**
 * Keeps the type and spacing exceptions where they already are.
 *
 * An exception (`gap-related--8-12`, `type-supporting--inline-alert`) holds a Current value that its role does not have,
 * for one place; in the Sio themes it already follows its role. New code takes the role. This script lists every file
 * that uses an exception, in every workspace that renders the kit's classes, and compares the list with
 * `design-system/tokens/exception-uses.json`:
 *
 *   node packages/gov-ui-kit/scripts/tokens/exceptionUses.mjs --check   fails on a use the list does not have, and on
 *                                                                       an entry that is no longer used
 *   node packages/gov-ui-kit/scripts/tokens/exceptionUses.mjs --write   rewrites the list from the source
 *
 * Run `--write` to drop uses that are gone, when a file that already used an exception moves, or when a design needs a
 * value that no role has; the change to the list shows in the review. Root `pnpm test` runs `--check`.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const kitRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const repoRoot = resolve(kitRoot, '../..');
const listPath = join(kitRoot, 'design-system/tokens/exception-uses.json');

// The workspaces whose source uses the kit's classes and variables.
const sourceRoots = ['packages/gov-ui-kit/src', 'apps/app/src', 'packages/assistant-chat/src', 'apps/docs/src'];

// The generated token CSS declares every exception; it is not a use.
const skipped = [/^packages\/gov-ui-kit\/src\/theme\/tokens\//];

const isSource = (name) =>
    /\.(tsx?|css)$/.test(name) && !/\.(test|spec|stories)\.tsx?$/.test(name) && !name.endsWith('.d.ts');

const listFiles = (directory) =>
    readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
        const path = join(directory, entry.name);
        if (entry.isDirectory()) {
            return entry.name === 'node_modules' ? [] : listFiles(path);
        }
        return isSource(entry.name) ? [path] : [];
    });

/**
 * The exception names (`related--8-12`, `supporting--inline-alert`) of the typography, spacing and app token sources.
 */
export const exceptionNames = () => {
    const names = new Set();
    for (const file of ['typography.tokens.json', 'spacing.tokens.json', 'app.tokens.json']) {
        const source = JSON.parse(readFileSync(join(kitRoot, 'design-system/tokens/source', file), 'utf8'));
        for (const family of ['type', 'space']) {
            for (const name of Object.keys(source[family]?.exception ?? {})) {
                if (!name.startsWith('$')) {
                    names.add(name);
                }
            }
        }
    }
    return names;
};

/**
 * What a class or variable ends in when it uses an exception: the exception name (`gap-related--8-12`,
 * `--guk-space-gap-related--8-12`, `type-supporting--inline-alert`), and for a gap also its name without `gap-`,
 * because every spacing utility takes a gap (`gap-x-related--8-12`, `mt-related--8-12`, `space-y-related--8-12`).
 * Longest first, so `px-inset-tight--fixed-8` counts for the inset and not for a gap of the same step.
 */
export const exceptionKeys = (names) =>
    [...names]
        .flatMap((name) =>
            name.startsWith('gap-')
                ? [
                      [name, name],
                      [name.slice(4), name],
                  ]
                : [[name, name]],
        )
        .sort(([a], [b]) => b.length - a.length);

/**
 * The exception a word uses, or undefined.
 */
export const exceptionOf = (word, keys) => keys.find(([key]) => word === key || word.endsWith(`-${key}`))?.[1];

/**
 * Every exception in use, with the files that use it (paths from the repository root), both sorted.
 */
export const collectUses = (names = exceptionNames()) => {
    const uses = new Map();
    const keys = exceptionKeys(names);
    for (const root of sourceRoots) {
        for (const path of listFiles(join(repoRoot, root))) {
            const file = relative(repoRoot, path);
            if (skipped.some((pattern) => pattern.test(file))) {
                continue;
            }
            for (const [word] of readFileSync(path, 'utf8').matchAll(/[\w-]*--[\w-]+/g)) {
                const name = exceptionOf(word, keys);
                if (name != null) {
                    uses.set(name, (uses.get(name) ?? new Set()).add(file));
                }
            }
        }
    }
    return Object.fromEntries([...uses.keys()].sort().map((name) => [name, [...uses.get(name)].sort()]));
};

const pairs = (uses) => Object.entries(uses).flatMap(([name, files]) => files.map((file) => `${name}  ${file}`));

const main = () => {
    const mode = process.argv[2];
    const uses = collectUses();
    if (mode === '--write') {
        const list = {
            $description:
                'GENERATED by scripts/tokens/exceptionUses.mjs --write: every file that uses a type or spacing exception. A use that is not listed fails `pnpm test`; new code takes the role.',
            ...uses,
        };
        writeFileSync(listPath, `${JSON.stringify(list, null, 4)}\n`);
        console.log(`exception uses: ${pairs(uses).length} written`);
        return;
    }
    if (mode !== '--check') {
        console.error('Usage: exceptionUses.mjs --check | --write');
        process.exit(2);
    }
    const { $description: _, ...listed } = JSON.parse(readFileSync(listPath, 'utf8'));
    const known = new Set(pairs(listed));
    const found = new Set(pairs(uses));
    const added = [...found].filter((pair) => !known.has(pair));
    const gone = [...known].filter((pair) => !found.has(pair));
    if (added.length > 0) {
        console.error(
            `These files use a type or spacing exception that they did not use before. An exception keeps an old Current value in the one place it was made for; new code takes the role instead (gap-related, not gap-related--8-12; type-supporting, not type-supporting--inline-alert):\n  ${added.join('\n  ')}\nIf the design needs a value that no role has, or a file that already used it only moved, run \`node packages/gov-ui-kit/scripts/tokens/exceptionUses.mjs --write\`, so the review sees the change to the list.`,
        );
    }
    if (gone.length > 0) {
        console.error(
            `These listed exception uses are gone. Run \`node packages/gov-ui-kit/scripts/tokens/exceptionUses.mjs --write\` to drop them:\n  ${gone.join('\n  ')}`,
        );
    }
    if (added.length > 0 || gone.length > 0) {
        process.exit(1);
    }
    console.log(`exception uses: ok (${found.size} uses of ${Object.keys(uses).length} exceptions)`);
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    main();
}
