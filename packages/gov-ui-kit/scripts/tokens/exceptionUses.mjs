#!/usr/bin/env node
/**
 * Keeps the type and spacing exceptions where they already are.
 *
 * An exception (`gap-related--8-12`, `type-supporting--inline-alert`) holds a Current value that its role does not have,
 * for one place; in the Sio themes it already follows its role. New code takes the role. This script finds every file
 * that uses an exception, in every workspace that renders the kit's classes, and compares them with
 * `design-system/tokens/exception-uses.json`, which lists, for each exception, the names of the files that use it:
 *
 *   node packages/gov-ui-kit/scripts/tokens/exceptionUses.mjs --check   fails on a use the list does not have, and on
 *                                                                       an entry that is no longer used
 *   node packages/gov-ui-kit/scripts/tokens/exceptionUses.mjs --write   rewrites the list from the source
 *
 * The list holds file names, not paths, so a file that moves to another folder, or another workspace, keeps its uses
 * and needs nothing. A file that is renamed or copied, or an exception in a file that did not use it, fails until
 * `--write` adds it, so the review sees the change to the list. Run `--write` also to drop uses that are gone. Root
 * `pnpm test` runs `--check`.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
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

/**
 * The list's form of the uses: for each exception, the names of the files that use it, sorted. A name that more than
 * one file has is there once for each.
 */
export const listedUses = (uses) =>
    Object.fromEntries(Object.entries(uses).map(([name, files]) => [name, files.map((file) => basename(file)).sort()]));

const countNames = (names = []) => {
    const counts = new Map();
    for (const name of names) {
        counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    return counts;
};

/**
 * Compares the uses found (paths, from `collectUses`) with the list (file names). `added` holds the uses of a file name
 * that has more files using the exception than the list has, with their paths; `gone` the listed uses that no file
 * makes any more. A file that only moved keeps its name, so it is in neither.
 */
export const compareUses = (listed, uses) => {
    const added = [];
    const gone = [];
    for (const exception of [...new Set([...Object.keys(listed), ...Object.keys(uses)])].sort()) {
        const known = countNames(listed[exception]);
        const files = uses[exception] ?? [];
        const found = countNames(files.map((file) => basename(file)));
        for (const [name, count] of found) {
            if (count > (known.get(name) ?? 0)) {
                const paths = files.filter((file) => basename(file) === name);
                added.push(...paths.map((file) => `${exception}  ${file}`));
            }
        }
        for (const [name, count] of known) {
            const missing = count - (found.get(name) ?? 0);
            for (let index = 0; index < missing; index++) {
                gone.push(`${exception}  ${name}`);
            }
        }
    }
    return { added, gone };
};

const countUses = (uses) => Object.values(uses).reduce((total, files) => total + files.length, 0);

const main = () => {
    const mode = process.argv[2];
    const uses = collectUses();
    if (mode === '--write') {
        const list = {
            $description:
                'GENERATED by scripts/tokens/exceptionUses.mjs --write: the names of the files that use each type or spacing exception (names, not paths, so a file that moves keeps its uses). A use that is not listed fails `pnpm test`; new code takes the role.',
            ...listedUses(uses),
        };
        writeFileSync(listPath, `${JSON.stringify(list, null, 4)}\n`);
        console.log(`exception uses: ${countUses(uses)} written`);
        return;
    }
    if (mode !== '--check') {
        console.error('Usage: exceptionUses.mjs --check | --write');
        process.exit(2);
    }
    const { $description: _, ...listed } = JSON.parse(readFileSync(listPath, 'utf8'));
    const { added, gone } = compareUses(listed, uses);
    if (added.length > 0) {
        console.error(
            `These files use a type or spacing exception that they did not use before. An exception keeps an old Current value in the one place it was made for; new code takes the role instead (gap-related, not gap-related--8-12; type-supporting, not type-supporting--inline-alert):\n  ${added.join('\n  ')}\nA file that only moves to another folder needs nothing; a renamed or copied file counts as a new one. If the design needs a value that no role has, or a file that already used it was renamed, run \`node packages/gov-ui-kit/scripts/tokens/exceptionUses.mjs --write\`, so the review sees the change to the list.`,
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
    console.log(`exception uses: ok (${countUses(uses)} uses of ${Object.keys(uses).length} exceptions)`);
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    main();
}
