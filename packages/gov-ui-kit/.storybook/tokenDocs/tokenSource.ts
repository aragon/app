/// <reference types="vite/client" />

import primitivesTokens from '../../design-system/tokens/source/primitives.tokens.json';
import semanticConfig from '../../design-system/tokens/source/semantic.config.json';
import semanticTokens from '../../design-system/tokens/source/semantic.tokens.json';
import spacingConfig from '../../design-system/tokens/source/spacing.config.json';
import spacingTokens from '../../design-system/tokens/source/spacing.tokens.json';
import typographyConfig from '../../design-system/tokens/source/typography.config.json';
import typographyTokens from '../../design-system/tokens/source/typography.tokens.json';
import variables from '../../design-system/tokens/variables.json';

/**
 * The token source as the docs pages read it: the DTCG documents of the kit (not the app's), the CSS variable of each
 * token (variables.json, written by the generator), and each token's value as a CSS literal. A browser copy of the
 * parts of scripts/tokens/lib/dtcg.mjs the pages need, without its validation.
 */

export type TokenAxis = 'theme' | 'typography' | 'spacing';

interface TokenGroup {
    [key: string]: unknown;
}

interface ISourceToken {
    type?: string;
    value: unknown;
    description?: string;
    extensions?: { ratio?: [number, number] };
}

const isGroup = (node: unknown): node is TokenGroup => node != null && typeof node === 'object' && !Array.isArray(node);

const isAlias = (value: unknown): value is string =>
    typeof value === 'string' && value.startsWith('{') && value.endsWith('}');

const aliasTarget = (value: string) => value.slice(1, -1);

const collect = (group: TokenGroup, inheritedType?: string, prefix = '', tokens = new Map<string, ISourceToken>()) => {
    const type = typeof group.$type === 'string' ? group.$type : inheritedType;
    if ('$value' in group) {
        const extensions = isGroup(group.$extensions) ? group.$extensions['org.aragon.gov-ui-kit'] : undefined;
        tokens.set(prefix, {
            type,
            value: group.$value,
            description: typeof group.$description === 'string' ? group.$description : undefined,
            extensions: extensions as ISourceToken['extensions'],
        });
        return tokens;
    }
    for (const [key, child] of Object.entries(group)) {
        if (!key.startsWith('$') && isGroup(child)) {
            collect(child, type, prefix ? `${prefix}.${key}` : key, tokens);
        }
    }
    return tokens;
};

const defaultDocuments = [primitivesTokens, semanticTokens, typographyTokens, spacingTokens] as TokenGroup[];

const sourceTokens = new Map<string, ISourceToken>();
for (const document of defaultDocuments) {
    collect(document, undefined, '', sourceTokens);
}

const typographyParts: Record<string, string> = {
    fontFamily: 'fontFamily',
    fontSize: 'dimension',
    fontWeight: 'fontWeight',
    letterSpacing: 'dimension',
    lineHeight: 'number',
};

/**
 * The token at a path, a part of a typography composite included (`type.role.body.base.fontSize`).
 */
const tokenAt = (tokens: Map<string, ISourceToken>, path: string): ISourceToken | undefined => {
    const token = tokens.get(path);
    if (token) {
        return token;
    }
    const part = path.split('.').at(-1) ?? '';
    const parent = tokens.get(path.slice(0, -part.length - 1));
    if (parent?.type !== 'typography' || !(part in typographyParts)) {
        return undefined;
    }
    const value = isAlias(parent.value) ? `{${aliasTarget(parent.value)}.${part}}` : (parent.value as TokenGroup)[part];
    return { type: typographyParts[part], value };
};

const resolve = (tokens: Map<string, ISourceToken>, path: string, depth = 0): ISourceToken | undefined => {
    const token = tokenAt(tokens, path);
    if (token == null || depth > 20) {
        return undefined;
    }
    return isAlias(token.value) ? resolve(tokens, aliasTarget(token.value), depth + 1) : token;
};

interface IColor {
    components: number[];
    alpha?: number;
}

interface IDimension {
    value: number;
    unit: string;
}

const colorToCss = ({ components, alpha = 1 }: IColor) => {
    const bytes = components.map((component) => Math.round(component * 255));
    if (alpha === 0 && bytes.every((byte) => byte === 0)) {
        return 'transparent';
    }
    const hex = `#${bytes.map((byte) => byte.toString(16).padStart(2, '0')).join('')}`;
    return alpha === 1 ? hex : `rgba(${bytes.join(', ')}, ${alpha})`;
};

const dimensionToCss = ({ value, unit }: IDimension) => `${value}${unit}`;

const unquotedFamilies = new Set([
    'ui-sans-serif',
    'ui-monospace',
    'system-ui',
    '-apple-system',
    'BlinkMacSystemFont',
    'Roboto',
    'Arial',
    'sans-serif',
    'serif',
    'monospace',
]);

interface IShadowLayer {
    offsetX: IDimension;
    offsetY: IDimension;
    blur: IDimension;
    spread: IDimension;
    color: IColor;
    inset?: boolean;
}

const shadowLayer = ({ offsetX, offsetY, blur, spread, color, inset }: IShadowLayer) =>
    `${inset ? 'inset ' : ''}${[offsetX, offsetY, blur, spread].map(dimensionToCss).join(' ')} ${colorToCss(color)}`;

const valueToCss = ({ type, value, extensions }: ISourceToken): string | undefined => {
    switch (type) {
        case 'color':
            return colorToCss(value as IColor);
        case 'dimension':
            return dimensionToCss(value as IDimension);
        case 'fontFamily':
            return [value]
                .flat()
                .map((family) => (unquotedFamilies.has(String(family)) ? family : `"${family}"`))
                .join(', ');
        case 'fontWeight':
            return String(value);
        case 'number':
            return extensions?.ratio ? `calc(${extensions.ratio[0]} / ${extensions.ratio[1]})` : String(value);
        case 'shadow':
            return [value as IShadowLayer | IShadowLayer[]].flat().map(shadowLayer).join(', ');
        default:
            return undefined;
    }
};

/**
 * The token's value in the default (Current) mode, as the generator writes a literal.
 */
export const literalOf = (path: string) => {
    const token = resolve(sourceTokens, path);
    return token ? valueToCss(token) : undefined;
};

/**
 * The `$description` of a token in the source, if it has one of its own.
 */
export const descriptionOf = (path: string) => sourceTokens.get(path)?.description;

/**
 * The token path a value aliases in the source (`color.neutral.0`), or undefined for a literal.
 */
export const aliasTargetOf = (path: string, tokens = sourceTokens) => {
    const value = tokenAt(tokens, path)?.value;
    return isAlias(value) ? aliasTarget(value) : undefined;
};

// CSS variable <-> token path, for the layers the kit publishes.
const kitLayers = ['primitives', 'semantic', 'typography', 'spacing'] as const;
const pathByVar = new Map<string, string>();
const varByPath = new Map<string, string>();
for (const layer of kitLayers) {
    for (const [name, path] of Object.entries(variables[layer] as Record<string, string>)) {
        pathByVar.set(name, path);
        varByPath.set(path, name);
    }
}

export const pathOfVar = (name: string) => pathByVar.get(name);

export const varOfPath = (path: string) => varByPath.get(path);

/**
 * `var(--name, <literal>)`: the variable where the CSS has it, its Current value from the token source otherwise.
 *
 * Tailwind writes a theme variable into the CSS only when a class it compiles reads it, so a role that no kit class
 * uses has no variable on the page. The preview modes write every value they change as a literal on their
 * `[data-*]` selector, so the fallback only ever stands for Current, which is what the source holds.
 */
export const cssVar = (name: string) => {
    const path = pathOfVar(name);
    const fallback = path ? literalOf(path) : undefined;
    return fallback ? `var(${name}, ${fallback})` : `var(${name})`;
};

/**
 * How a token is spelled where it is aliased: the primitive's CSS variable when it has one, else its token path.
 */
export const aliasLabelOf = (path: string, tokens = sourceTokens) => {
    const target = aliasTargetOf(path, tokens);
    if (target == null) {
        return undefined;
    }
    return varOfPath(target) ?? target;
};

// The mode documents of each axis, merged over the default documents in the order the configs list them.
const modeDocuments = import.meta.glob('../../design-system/tokens/source/modes/*.tokens.json', {
    eager: true,
    import: 'default',
}) as Record<string, TokenGroup>;

const previewConfigs: Record<TokenAxis, unknown> = {
    theme: semanticConfig.preview,
    typography: typographyConfig.preview,
    spacing: spacingConfig.preview,
};

const modeTokenCache = new Map<string, Map<string, ISourceToken>>();

const modeTokens = (axis: TokenAxis, mode?: string) => {
    if (mode == null) {
        return sourceTokens;
    }
    const key = `${axis}:${mode}`;
    const cached = modeTokenCache.get(key);
    if (cached) {
        return cached;
    }
    const selectors = Object.values(previewConfigs[axis] as Record<string, Record<string, unknown[]>>).flatMap((file) =>
        Object.entries(file),
    );
    const entries = selectors.find(([selector]) => selector.includes(`"${mode}"`))?.[1] ?? [];
    const tokens = new Map(sourceTokens);
    for (const entry of entries) {
        const document = typeof entry === 'string' ? modeDocuments[`../../design-system/tokens/source/${entry}`] : null;
        if (document) {
            collect(document, undefined, '', tokens);
        }
    }
    modeTokenCache.set(key, tokens);
    return tokens;
};

/**
 * What a token aliases in a preview mode, when the mode points it somewhere else than Current does. A `label` of
 * undefined means that the mode gives the token a value of its own, where Current aliases a primitive.
 */
export const modeAliasOf = (path: string, axis: TokenAxis, mode?: string): { label?: string } | undefined => {
    if (mode == null) {
        return undefined;
    }
    const tokens = modeTokens(axis, mode);
    const inMode = aliasLabelOf(path, tokens);
    const inCurrent = aliasLabelOf(path);
    if (inMode === inCurrent || (inMode == null && tokenAt(tokens, path) == null)) {
        return undefined;
    }
    return { label: inMode };
};
