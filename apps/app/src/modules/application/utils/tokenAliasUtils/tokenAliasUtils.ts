/**
 * A DTCG token document as JSON: groups of tokens, a token being an object with a `$value`.
 */
export type TokenDocument = Record<string, unknown>;

export interface ITokenAliasModeSource {
    /**
     * Value of the mode's `data-theme` attribute, `today` for the default theme.
     */
    name: string;
    /**
     * Token documents merged over the default theme, in order. Empty for the default theme.
     */
    documents: TokenDocument[];
}

export interface ITokenAliasCell {
    /**
     * Token paths the role's alias passes through, from the first target to the token that holds the value.
     */
    chain: string[];
    /**
     * Resolved colour as `#rrggbb`, undefined when the role resolves to no colour.
     */
    hex?: string;
    /**
     * Alpha of the resolved colour, undefined when opaque.
     */
    alpha?: number;
}

export interface ITokenAliasRow {
    /**
     * Token path of the role without the `semantic.` prefix (`text.surface.primary`).
     */
    role: string;
    /**
     * Role family: `bg`, `border`, `text`, `icon` or `ring`.
     */
    family: string;
    /**
     * Resolved alias of the role per mode name.
     */
    cells: Record<string, ITokenAliasCell>;
}

export interface ITokenUsage {
    /**
     * Source files that name the role's class or CSS variable.
     */
    files: string[];
    /**
     * Used roles that alias this one in some mode, so it reaches the page through them.
     */
    viaAlias: string[];
}

export interface ITokenSourceFile {
    /**
     * Path of the file, relative to the repository root.
     */
    file: string;
    /**
     * Content of the file.
     */
    text: string;
}

interface IColorValue {
    hex?: string;
    alpha?: number;
}

const rolePrefix = 'semantic.';
const aliasPattern = /^\{([^}]+)\}$/;
const themeSelectorPattern = /data-theme="([^"]+)"/;

/**
 * Resolves the colour roles of the GovKit semantic tokens per preview mode, keeping the alias chain the generated CSS
 * no longer shows (`text.surface.primary` → `color.neutral.800` → `palette.gray.800`).
 */
class TokenAliasUtils {
    defaultMode = 'today';

    /**
     * Returns the tokens of a document, token path → `$value`.
     */
    collectTokens = (
        document: TokenDocument,
        prefix: string[] = [],
        tokens = new Map<string, unknown>(),
    ): Map<string, unknown> => {
        for (const [key, node] of Object.entries(document)) {
            if (
                key.startsWith('$') ||
                node == null ||
                typeof node !== 'object'
            ) {
                continue;
            }

            const path = [...prefix, key];

            if ('$value' in node) {
                tokens.set(path.join('.'), node.$value);
            } else {
                this.collectTokens(node as TokenDocument, path, tokens);
            }
        }

        return tokens;
    };

    /**
     * Merges the documents in order, a later document redefining the tokens of an earlier one.
     */
    mergeTokens = (documents: TokenDocument[]): Map<string, unknown> =>
        documents.reduce(
            (merged, document) => this.collectTokens(document, [], merged),
            new Map<string, unknown>(),
        );

    /**
     * Follows the aliases of a token to the value it resolves to.
     */
    resolve = (tokens: Map<string, unknown>, path: string): ITokenAliasCell => {
        const chain: string[] = [];
        let value = tokens.get(path);

        while (typeof value === 'string' && aliasPattern.test(value)) {
            const target = aliasPattern.exec(value)?.[1] ?? '';

            if (chain.includes(target)) {
                break;
            }

            chain.push(target);
            value = tokens.get(target);
        }

        const color = this.toColor(value);

        return { chain, hex: color?.hex, alpha: color?.alpha };
    };

    /**
     * Returns the mode name of a preview selector (`:root[data-theme="next"], …` → `next`).
     */
    parseModeName = (selector: string): string | undefined =>
        themeSelectorPattern.exec(selector)?.[1];

    /**
     * Returns every colour role of the default theme with its resolved alias in each mode.
     */
    buildRows = (
        defaults: TokenDocument[],
        modes: ITokenAliasModeSource[],
    ): ITokenAliasRow[] => {
        const base = this.mergeTokens(defaults);
        const modeTokens = modes.map(
            ({ name, documents }) =>
                [name, this.mergeTokens([...defaults, ...documents])] as const,
        );
        const roles = [...base.keys()].filter(
            (path) =>
                path.startsWith(rolePrefix) &&
                this.resolve(base, path).hex != null,
        );

        return roles.map((path) => {
            const role = path.slice(rolePrefix.length);
            const cells = Object.fromEntries(
                modeTokens.map(([name, tokens]) => [
                    name,
                    this.resolve(tokens, path),
                ]),
            );

            return { role, family: role.split('.')[0], cells };
        });
    };

    /**
     * Finds where each role is used: the files naming its class (`bg-surface-primary`, with any variant, `!` or
     * opacity modifier) or its variable (`--guk-bg-surface-primary`), and the used roles that alias it. A role whose
     * class only starts a longer one (`bg-surface-tertiary` in `bg-surface-tertiary-avatar`) is not counted.
     */
    findUsage = (
        rows: ITokenAliasRow[],
        sources: ITokenSourceFile[],
    ): Record<string, ITokenUsage> => {
        const usage: Record<string, ITokenUsage> = Object.fromEntries(
            rows.map(({ role }) => {
                const name = role.replaceAll('.', '-');
                // Role names hold only letters, digits and hyphens: no escaping needed.
                const pattern = new RegExp(
                    `(?<![\\w-])(?:--guk-)?${name}(?![\\w-])`,
                );
                const files = sources
                    .filter(({ text }) => pattern.test(text))
                    .map(({ file }) => file);

                return [role, { files, viaAlias: [] as string[] }];
            }),
        );

        for (const { role, cells } of rows) {
            if (usage[role].files.length === 0) {
                continue;
            }

            const targets = new Set(
                Object.values(cells).flatMap(({ chain }) =>
                    chain
                        .filter((path) => path.startsWith(rolePrefix))
                        .map((path) => path.slice(rolePrefix.length)),
                ),
            );

            for (const target of targets) {
                usage[target]?.viaAlias.push(role);
            }
        }

        return usage;
    };

    /**
     * Whether two cells resolve to a different alias or colour.
     */
    isChanged = (cell?: ITokenAliasCell, baseline?: ITokenAliasCell) =>
        cell?.chain.at(-1) !== baseline?.chain.at(-1) ||
        cell?.hex !== baseline?.hex ||
        cell?.alpha !== baseline?.alpha;

    /**
     * WCAG 2.2 contrast ratio of two opaque `#rrggbb` colours.
     */
    contrastRatio = (foreground: string, background: string): number => {
        const [lighter, darker] = [
            this.luminance(foreground),
            this.luminance(background),
        ].sort((left, right) => right - left);

        return (lighter + 0.05) / (darker + 0.05);
    };

    private readonly luminance = (hex: string): number => {
        const channels = (hex.slice(1).match(/.{2}/g) ?? []).map((pair) => {
            const value = Number.parseInt(pair, 16) / 255;

            return value <= 0.040_45
                ? value / 12.92
                : ((value + 0.055) / 1.055) ** 2.4;
        });
        const [red = 0, green = 0, blue = 0] = channels;

        return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    };

    private readonly toColor = (value: unknown): IColorValue | undefined => {
        if (value == null || typeof value !== 'object' || !('hex' in value)) {
            return undefined;
        }

        const { hex, alpha } = value as IColorValue;

        return {
            hex: hex?.toLowerCase(),
            alpha: alpha != null && alpha < 1 ? alpha : undefined,
        };
    };
}

export const tokenAliasUtils = new TokenAliasUtils();
