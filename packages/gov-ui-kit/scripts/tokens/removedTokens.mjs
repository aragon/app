#!/usr/bin/env node
/**
 * Fails when a published token variable is gone and no pending changeset releases the kit as a major.
 *
 * A role is a public class and variable: `bg-surface-primary` reads `--guk-bg-surface-primary`, `shadow-raised` is
 * `--shadow-raised`. Removing or renaming one breaks the CSS of every consumer of the npm package, so it ships only in
 * a major. This script lists the variables that the generated CSS of the published layers (`src/theme/tokens/
 * {primitives,semantic,spacing,typography}/`, which ship in npm) declares at the merge base with `origin/main`, and
 * the ones it declares in the working tree. If any is gone, it passes only when a changeset in `.changeset/` bumps
 * `@aragon/gov-ui-kit` as `major`. The app layer (`design-system/tokens/app/`) and the previews are not published.
 *
 * It reads the generated CSS, not `variables.json`, because the CSS also holds the lines with no token
 * (`--radius-none: none;`) and because the merge base may predate `variables.json`. A renamed token is a removed
 * variable plus a new one, so a rename is caught too.
 *
 *   node packages/gov-ui-kit/scripts/tokens/removedTokens.mjs   root `pnpm test` runs it as `test:removed-tokens`
 */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const kitRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const repoRoot = resolve(kitRoot, '../..');
const changesetDir = join(repoRoot, '.changeset');

// The generated layers whose CSS ships in npm (`files` in the kit's package.json: `src/**/*.css`).
const layerDirs = ['primitives', 'semantic', 'spacing', 'typography'].map((layer) =>
    relative(repoRoot, join(kitRoot, 'src/theme/tokens', layer)),
);

const git = (...args) => execFileSync('git', args, { cwd: repoRoot, encoding: 'utf8', maxBuffer: 1e8 });

/**
 * The custom properties a stylesheet declares (`--guk-bg-surface-primary: …`), comments left out.
 */
export const declaredVariables = (css) =>
    new Set([...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(?:^|[;{\s])(--[\w-]+)\s*:/g)].map(([, name]) => name));

const collect = (files, read) => {
    const variables = new Set();
    for (const file of files.filter((path) => path.endsWith('.css'))) {
        for (const name of declaredVariables(read(file))) {
            variables.add(name);
        }
    }
    return variables;
};

const baseVariables = (base) =>
    collect(
        git('ls-tree', '-r', '--name-only', base, '--', ...layerDirs)
            .split('\n')
            .filter(Boolean),
        (file) => git('show', `${base}:${file}`),
    );

const treeVariables = () =>
    collect(
        layerDirs.flatMap((dir) => readdirSync(join(repoRoot, dir)).map((name) => join(dir, name))),
        (file) => readFileSync(join(repoRoot, file), 'utf8'),
    );

/**
 * Whether a changeset's frontmatter bumps `@aragon/gov-ui-kit` as `major`.
 */
export const bumpsKitMajor = (content) => {
    const frontmatter = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    return frontmatter !== null && /^\s*["']?@aragon\/gov-ui-kit["']?\s*:\s*["']?major["']?\s*$/m.test(frontmatter[1]);
};

const majorChangesets = () =>
    readdirSync(changesetDir)
        .filter((file) => file.endsWith('.md') && file !== 'README.md')
        .filter((file) => bumpsKitMajor(readFileSync(join(changesetDir, file), 'utf8')));

const mergeBase = () => {
    try {
        git('rev-parse', '--verify', '--quiet', 'origin/main^{commit}');
    } catch {
        console.error(
            'removed tokens: origin/main is not available, so there is nothing to compare the published token ' +
                'variables with. Run `git fetch origin main` (CI checks out with fetch-depth 0) and run it again.',
        );
        process.exit(1);
    }
    return git('merge-base', 'HEAD', 'origin/main').trim();
};

const main = () => {
    const base = mergeBase();
    const before = baseVariables(base);
    const after = treeVariables();
    const removed = [...before].filter((name) => !after.has(name)).sort();
    if (removed.length === 0) {
        console.log(`removed tokens: ok (${after.size} published variables, none removed since ${base.slice(0, 7)})`);
        return;
    }
    const majors = majorChangesets();
    if (majors.length > 0) {
        console.log(
            `removed tokens: ok (${removed.length} published variables removed since ${base.slice(0, 7)}, ` +
                `released as a major by ${majors.join(', ')})`,
        );
        return;
    }
    console.error(
        `These published token variables are gone since ${base.slice(0, 7)} (the merge base with origin/main):\n  ` +
            `${removed.join('\n  ')}\n` +
            'A role is a public class and variable of the npm package, so removing or renaming one is a breaking ' +
            'change. Add a changeset in .changeset/ that bumps "@aragon/gov-ui-kit": major and says what replaces ' +
            'each one (an old → new table), or keep the variables. See "Removing or renaming a role" in ' +
            'packages/gov-ui-kit/design-system/tokens/README.md.',
    );
    process.exit(1);
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    main();
}
