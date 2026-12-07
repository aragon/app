import fs from 'node:fs';
import path from 'node:path';

/**
 * Helpers of the static tests that scan the app's source for a pattern (ENS reads, short addresses, signing roots).
 */

// biome-ignore lint/correctness/noGlobalDirnameFilename: Jest runs tests as CommonJS, where `import.meta` does not parse.
export const sourceRoot = path.resolve(__dirname, '../..');

/**
 * Every source file below the directory, relative to the source root: no tests, stories or type declarations.
 */
export const listSourceFiles = (directory = sourceRoot): string[] =>
    fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
        const entryPath = path.join(directory, entry.name);

        if (entry.isDirectory()) {
            return listSourceFiles(entryPath);
        }

        const isSource =
            /\.tsx?$/.test(entry.name) &&
            !/\.(test|spec|stories)\.tsx?$/.test(entry.name) &&
            !entry.name.endsWith('.d.ts');

        return isSource ? [path.relative(sourceRoot, entryPath)] : [];
    });

export const readSource = (file: string) =>
    fs.readFileSync(path.join(sourceRoot, file), 'utf8');

/**
 * The source without its comments, so commented-out code does not count. A `//` right after `:` or a quote is kept: it
 * is part of a URL in a string.
 */
export const stripComments = (source: string) =>
    source.replace(/\/\*[\s\S]*?\*\/|(^|[^:'"])\/\/.*$/gm, '$1');
