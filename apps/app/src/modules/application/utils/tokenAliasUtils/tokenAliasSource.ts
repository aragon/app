import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import type {
    ITokenAliasModeSource,
    ITokenSourceFile,
    TokenDocument,
} from './tokenAliasUtils';
import { tokenAliasUtils } from './tokenAliasUtils';

// The kit's token source, read on the server only: the default theme is every `*.tokens.json` of the folder, the
// colour modes are the selectors of the preview `colors.css` in `semantic.config.json`.
const sourceDir = path.join(
    process.cwd(),
    'node_modules/@aragon/gov-ui-kit/design-system/tokens/source',
);

const readDocument = async (name: string): Promise<TokenDocument> =>
    JSON.parse(await readFile(path.join(sourceDir, name), 'utf8'));

export interface ITokenAliasSource {
    /**
     * Documents of the default theme.
     */
    defaults: TokenDocument[];
    /**
     * Colour modes, the default theme first.
     */
    modes: ITokenAliasModeSource[];
}

export const loadTokenAliasSource = async (): Promise<ITokenAliasSource> => {
    const names = (await readdir(sourceDir))
        .filter((name) => name.endsWith('.tokens.json'))
        // The kit's own roles first, then the app's component aliases.
        .sort(
            (left, right) =>
                Number(right === 'semantic.tokens.json') -
                    Number(left === 'semantic.tokens.json') ||
                left.localeCompare(right),
        );
    const defaults = await Promise.all(names.map(readDocument));

    const config = await readDocument('semantic.config.json');
    const preview = (
        config.preview as Record<string, Record<string, string[]>>
    )['colors.css'];

    const previewModes = await Promise.all(
        Object.entries(preview).map(async ([selector, files]) => ({
            name: tokenAliasUtils.parseModeName(selector) ?? selector,
            documents: await Promise.all(files.map(readDocument)),
        })),
    );

    return {
        defaults,
        modes: [
            { name: tokenAliasUtils.defaultMode, documents: [] },
            ...previewModes,
        ],
    };
};

// The workspaces whose markup uses the colour roles, relative to the repository root. Tests, stories and the
// generated token CSS (which defines every role) are not usage.
const repositoryRoot = path.join(process.cwd(), '../..');
const usageRoots = [
    'apps/app/src',
    'apps/docs/src',
    'packages/gov-ui-kit/src',
    'packages/assistant-chat/src',
];
const usageFilePattern = /\.(tsx?|css|mdx?)$/;
const notUsagePattern = /\.(test|spec|stories)\.|theme\/tokens\/semantic\//;

const listFiles = async (directory: string): Promise<string[]> => {
    const entries = await readdir(directory, {
        recursive: true,
        withFileTypes: true,
    }).catch(() => []);

    return entries
        .filter((entry) => entry.isFile() && usageFilePattern.test(entry.name))
        .map((entry) => path.join(entry.parentPath, entry.name))
        .filter((file) => !notUsagePattern.test(file));
};

/**
 * Reads the source files the usage check scans. Empty where the sources are not deployed (a Vercel build).
 */
export const loadTokenUsageSources = async (): Promise<ITokenSourceFile[]> => {
    const files = (
        await Promise.all(
            usageRoots.map((root) =>
                listFiles(path.join(repositoryRoot, root)),
            ),
        )
    ).flat();

    return Promise.all(
        files.map(async (file) => ({
            file: path.relative(repositoryRoot, file),
            text: await readFile(file, 'utf8'),
        })),
    );
};
