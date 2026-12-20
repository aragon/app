// The kit's map of CSS variables to tokens, read by path like the preview CSS of the debug panel: this module is only
// reached from the lazily loaded role inspector, so the map never reaches users without the debug panel.
import tokenVariables from '../../../../../node_modules/@aragon/gov-ui-kit/design-system/tokens/variables.json';
import type { IRoleFlag } from '../roleFlagUtils';
import { tokenPreviewUtils } from '../tokenPreviewUtils';
import {
    type IElementRoles,
    type IRoleEntry,
    type IRoleLine,
    type RoleLayer,
    roleLayers,
    type TokenDescriptions,
    type TokenVariables,
} from './roleInspectorUtils.api';

type ColourFamily = 'bg' | 'text' | 'border' | 'icon' | 'ring';

type SpacingDimension = 'x' | 'y' | 'gap' | 'height';

interface IUtilityFamily<TReads> {
    /**
     * What the class sets, in plain words.
     */
    property: string;
    /**
     * What the utility reads: its colour family, or its spacing dimensions in the order the utility falls back.
     */
    reads: TReads;
}

/**
 * The colour utilities of the kit's `colorRoles.css`: `<utility>-<value>` reads `--guk-<family>-<value>`.
 */
const colourUtilities: Record<string, IUtilityFamily<ColourFamily>> = {
    bg: { property: 'background', reads: 'bg' },
    text: { property: 'text colour', reads: 'text' },
    icon: { property: 'icon colour', reads: 'icon' },
    border: { property: 'border', reads: 'border' },
    'border-x': { property: 'border left & right', reads: 'border' },
    'border-y': { property: 'border top & bottom', reads: 'border' },
    'border-t': { property: 'border top', reads: 'border' },
    'border-r': { property: 'border right', reads: 'border' },
    'border-b': { property: 'border bottom', reads: 'border' },
    'border-l': { property: 'border left', reads: 'border' },
    ring: { property: 'focus ring', reads: 'ring' },
};

const inlineReads: SpacingDimension[] = ['x', 'gap'];
const blockReads: SpacingDimension[] = ['y', 'gap'];
const gapReads: SpacingDimension[] = ['gap'];
const heightReads: SpacingDimension[] = ['height'];

/**
 * The spacing utilities of the kit's `spacingRoles.css`: `<utility>-<value>` reads `--guk-space-<dimension>-<value>`,
 * the first dimension that has the value. `p` is the only one that needs two at once.
 */
const spacingUtilities: Record<string, IUtilityFamily<SpacingDimension[]>> = {
    p: { property: 'padding', reads: ['x', 'y'] },
    px: { property: 'padding x', reads: inlineReads },
    py: { property: 'padding y', reads: blockReads },
    pt: { property: 'padding top', reads: blockReads },
    pb: { property: 'padding bottom', reads: blockReads },
    pl: { property: 'padding left', reads: inlineReads },
    pr: { property: 'padding right', reads: inlineReads },
    ps: { property: 'padding start', reads: inlineReads },
    mx: { property: 'margin x', reads: inlineReads },
    my: { property: 'margin y', reads: blockReads },
    mt: { property: 'margin top', reads: blockReads },
    mb: { property: 'margin bottom', reads: blockReads },
    ml: { property: 'margin left', reads: inlineReads },
    mr: { property: 'margin right', reads: inlineReads },
    ms: { property: 'margin start', reads: inlineReads },
    gap: { property: 'gap', reads: gapReads },
    'gap-x': { property: 'column gap', reads: gapReads },
    'gap-y': { property: 'row gap', reads: gapReads },
    'space-x': { property: 'space between (x)', reads: gapReads },
    'space-y': { property: 'space between (y)', reads: gapReads },
    h: { property: 'height', reads: heightReads },
    'min-h': { property: 'min height', reads: heightReads },
    w: { property: 'width', reads: heightReads },
};

/**
 * The fixed modifier utilities of the kit's `typeRoles.css`.
 */
const typeModifiers = ['strong', 'mono', 'numeric'];

// Longest prefix first, so `border-t-…` is not read as `border-…` and `min-h-…` not as `m…`.
const byLength = (left: string, right: string) => right.length - left.length;
const colourPrefixes = Object.keys(colourUtilities).toSorted(byLength);
const spacingPrefixes = Object.keys(spacingUtilities).toSorted(byLength);

const colourFamilies: ColourFamily[] = ['bg', 'text', 'border', 'icon', 'ring'];

const colourVariable = /^--guk-(bg|text|border|icon|ring)-(.+)$/;

// The kit's layers, then the app's, so the roles a flag offers list the kit's in token order before the app's.
const {
    $description: _description,
    $descriptions: tokenDescriptions,
    app,
    ...kitLayers
} = tokenVariables;
const defaultVariables: TokenVariables = Object.assign(
    {},
    ...Object.values(kitLayers),
    app,
);

// What each variable's role is for, read by the inspector under each role.
const descriptions: TokenDescriptions = tokenDescriptions;

export interface IFormatLayerOptions {
    /**
     * Step of the spacing model a spacing role maps to, undefined to keep today's name.
     */
    stepOf?: (entry: IRoleEntry) => string | undefined;
    /**
     * Rendered value of a spacing entry (`16px`), undefined to leave it out.
     */
    pxOf?: (entry: IRoleEntry) => string | undefined;
}

// The computed properties a spacing entry renders as, by its `property`; two values are shown when they differ.
const spacingStyleProperties: Record<string, (keyof CSSStyleDeclaration)[]> = {
    padding: ['paddingTop', 'paddingLeft'],
    'padding x': ['paddingLeft'],
    'padding y': ['paddingTop'],
    'padding top': ['paddingTop'],
    'padding bottom': ['paddingBottom'],
    'padding left': ['paddingLeft'],
    'padding right': ['paddingRight'],
    'padding start': ['paddingInlineStart'],
    'margin x': ['marginLeft'],
    'margin y': ['marginTop'],
    'margin top': ['marginTop'],
    'margin bottom': ['marginBottom'],
    'margin left': ['marginLeft'],
    'margin right': ['marginRight'],
    'margin start': ['marginInlineStart'],
    gap: ['rowGap', 'columnGap'],
    'column gap': ['columnGap'],
    'row gap': ['rowGap'],
    height: ['height'],
    'min height': ['minHeight'],
    width: ['width'],
};

const emptyRoles = (): IElementRoles => ({ colour: [], text: [], spacing: [] });

class RoleInspectorUtils {
    /**
     * Reads the roles of one class, undefined for a class that is not a role (`flex`, `text-sm`, `p-4`).
     */
    parseClass = (
        className: string,
        variables: TokenVariables = defaultVariables,
    ): IRoleEntry | undefined => {
        const { utility, variant } = this.splitVariant(className);
        const name = utility.replace(/^!|!$/g, '').replace(/^-/, '');

        return (
            this.parseType(name, variant, variables) ??
            this.parseColour(name, variant, variables) ??
            this.parseSpacing(name, variant, variables)
        );
    };

    /**
     * Reads the roles of a class list, by layer.
     */
    parseClassList = (
        classNames: Iterable<string>,
        variables: TokenVariables = defaultVariables,
    ): IElementRoles => {
        const roles = emptyRoles();

        for (const className of classNames) {
            const entry = this.parseClass(className, variables);
            if (entry != null) {
                roles[entry.layer].push(entry);
            }
        }

        return roles;
    };

    /**
     * Reads the roles of an element; when it sets no typography role itself, adds the one of the nearest ancestor
     * that sets one.
     */
    getElementRoles = (
        element: Element,
        variables: TokenVariables = defaultVariables,
    ): IElementRoles => {
        const roles = this.parseClassList(element.classList, variables);

        if (this.hasTypeRole(roles.text)) {
            return roles;
        }

        for (
            let ancestor = element.parentElement;
            ancestor != null;
            ancestor = ancestor.parentElement
        ) {
            const entry = this.parseClassList(
                ancestor.classList,
                variables,
            ).text.find(({ property }) => property === 'type');

            if (entry != null) {
                return {
                    ...roles,
                    inheritedText: { entry, from: this.getCssPath(ancestor) },
                };
            }
        }

        return roles;
    };

    /**
     * Builds the flag of an element from what the page shows now: its roles, the page, the viewport and the token
     * preview modes.
     */
    createFlag = (params: {
        element: Element;
        roles: IElementRoles;
        intendedRoles: IRoleFlag['intendedRoles'];
        note: string;
    }): IRoleFlag => {
        const { element, roles, intendedRoles, note } = params;
        const previewModes = Object.fromEntries(
            tokenPreviewUtils.axes.map((axis) => [
                axis.attribute,
                tokenPreviewUtils.getCurrentMode(axis),
            ]),
        );
        const currentRoles = Object.fromEntries(
            roleLayers.map((layer) => [layer, this.formatLayer(roles, layer)]),
        ) as IRoleFlag['currentRoles'];

        return {
            id: crypto.randomUUID(),
            createdAt: new Date().toISOString(),
            url: window.location.href,
            pathname: window.location.pathname,
            cssPath: this.getCssPath(element),
            text: this.getTextSnippet(element),
            classList: [...element.classList],
            viewportWidth: window.innerWidth,
            previewModes,
            currentRoles,
            intendedRoles,
            note: note.trim(),
        };
    };

    /**
     * Formats an entry for a person: `body (exception: unstepped)`, `surface-hover (on hover)`.
     */
    formatEntry = (entry: IRoleEntry): string => {
        const exception =
            entry.exception == null
                ? entry.role
                : `${entry.baseRole} (exception: ${entry.exception})`;
        const variant = entry.variant == null ? '' : ` (on ${entry.variant})`;

        return `${exception}${variant}`;
    };

    /**
     * Formats the roles of one layer as lines of `property: role`; the text layer falls back to the inherited role,
     * then to "no role". For spacing, `stepOf` names a role by the step of the spacing model it maps to instead of
     * today's token, and `pxOf` adds the value the element renders (`gap: gap-md · 16px`).
     */
    formatLayer = (
        roles: IElementRoles,
        layer: RoleLayer,
        options: IFormatLayerOptions = {},
    ): string[] =>
        this.getLayerLines(roles, layer, options).map(({ text }) => text);

    /**
     * The lines of `formatLayer`, each with what its role is for, so the inspector can say it under the role.
     */
    getLayerLines = (
        roles: IElementRoles,
        layer: RoleLayer,
        options: IFormatLayerOptions = {},
    ): IRoleLine[] => {
        const { stepOf, pxOf } = options;
        const lines = roles[layer].map((entry) => {
            const isSpacing = layer === 'spacing';
            const name =
                (isSpacing ? stepOf?.(entry) : undefined) ??
                this.formatEntry(entry);
            const px = isSpacing ? pxOf?.(entry) : undefined;

            return {
                text: `${entry.property}: ${name}${px == null ? '' : ` · ${px}`}`,
                description: entry.description,
            };
        });

        if (layer !== 'text' || this.hasTypeRole(roles.text)) {
            return lines;
        }

        const { inheritedText } = roles;
        const inherited: IRoleLine =
            inheritedText == null
                ? { text: 'type: no role' }
                : {
                      text: `type: ${this.formatEntry(inheritedText.entry)} (inherited)`,
                      description: inheritedText.entry.description,
                  };

        return [inherited, ...lines];
    };

    /**
     * Returns the value a spacing entry renders on the element (`16px`, `16px / 12px` for two axes that differ), read
     * from its computed style; a space-between role reads the margin of the element's second child.
     */
    getSpacingPx = (
        element: Element,
        entry: IRoleEntry,
    ): string | undefined => {
        const between: Record<string, keyof CSSStyleDeclaration> = {
            'space between (x)': 'marginLeft',
            'space between (y)': 'marginTop',
        };
        const child = element.children[1];
        const values =
            entry.property in between
                ? child == null
                    ? []
                    : [getComputedStyle(child)[between[entry.property]]]
                : (spacingStyleProperties[entry.property] ?? []).map(
                      (property) => getComputedStyle(element)[property],
                  );
        const rounded = [
            ...new Set(
                values
                    .map((value) => Number.parseFloat(String(value)))
                    .filter((value) => !Number.isNaN(value))
                    .map((value) => `${Math.round(value * 10) / 10}px`),
            ),
        ];

        return rounded.length === 0 ? undefined : rounded.join(' / ');
    };

    /**
     * The roles a flag can name as the intended one, per layer: every colour role as its class (`bg-surface-primary`),
     * the typography roles and modifiers, the spacing roles and sizes. Exceptions are left out: they are what a
     * designer flags, not what they ask for.
     */
    getIntendedRoleOptions = (
        variables: TokenVariables = defaultVariables,
    ): Record<RoleLayer, string[]> => {
        const colour: Record<ColourFamily, string[]> = {
            bg: [],
            text: [],
            border: [],
            icon: [],
            ring: [],
        };
        const text = new Set<string>();
        const spacing = new Set<string>();

        for (const [variable, path] of Object.entries(variables)) {
            const [root, group, name] = path.split('.');
            const colourMatch = colourVariable.exec(variable);

            if (root === 'semantic' && colourMatch != null) {
                const family = colourMatch[1] as ColourFamily;
                colour[family].push(`${family}-${colourMatch[2]}`);
            } else if (root === 'type' && group === 'role') {
                text.add(name);
            } else if (
                root === 'space' &&
                (group === 'role' || group === 'size')
            ) {
                spacing.add(name);
            }
        }

        return {
            colour: colourFamilies.flatMap((family) => colour[family]),
            text: [...text, ...typeModifiers],
            spacing: [...spacing],
        };
    };

    /**
     * Returns a short CSS path of the element: up to four steps, each a tag with its position among siblings of that
     * tag, stopping at an id.
     */
    getCssPath = (element: Element, maxDepth = 4): string => {
        const steps: string[] = [];

        for (
            let current: Element | null = element;
            current != null && steps.length < maxDepth;
            current = current.parentElement
        ) {
            const tag = current.tagName.toLowerCase();

            if (current.id !== '') {
                steps.unshift(`${tag}#${CSS.escape(current.id)}`);
                break;
            }

            if (tag === 'body' || tag === 'html') {
                steps.unshift(tag);
                break;
            }

            const parent: Element | null = current.parentElement;
            const sameTag =
                parent == null
                    ? []
                    : [...parent.children].filter(
                          (child) => child.tagName === current?.tagName,
                      );
            const position =
                sameTag.length > 1
                    ? `:nth-of-type(${sameTag.indexOf(current) + 1})`
                    : '';

            steps.unshift(`${tag}${position}`);
        }

        return steps.join(' > ');
    };

    /**
     * Finds the element a flag was saved on, by its stored CSS path; when the path matches several elements, the one
     * whose text still matches. Undefined when no single element matches (the page changed).
     */
    findFlagElement = (
        flag: Pick<IRoleFlag, 'cssPath' | 'text'>,
        root: ParentNode = document,
    ): Element | undefined => {
        let matches: Element[];

        try {
            matches = [...root.querySelectorAll(flag.cssPath)];
        } catch {
            return undefined;
        }

        if (matches.length > 1) {
            matches = matches.filter(
                (element) => this.getTextSnippet(element) === flag.text,
            );
        }

        return matches.length === 1 ? matches[0] : undefined;
    };

    /**
     * Returns the first characters of the element's text, whitespace collapsed.
     */
    getTextSnippet = (element: Element, length = 80): string =>
        (element.textContent ?? '')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, length);

    private readonly hasTypeRole = (entries: IRoleEntry[]) =>
        entries.some(({ property }) => property === 'type');

    /**
     * Splits `md:hover:bg-surface-hover` into the variant `md:hover` and the utility; a colon inside an arbitrary
     * variant (`[&:hover]:…`) does not split.
     */
    private readonly splitVariant = (
        className: string,
    ): { utility: string; variant?: string } => {
        let depth = 0;
        let lastColon = -1;

        for (let index = 0; index < className.length; index++) {
            const char = className[index];
            if (char === '[' || char === '(') {
                depth++;
            } else if (char === ']' || char === ')') {
                depth--;
            } else if (char === ':' && depth === 0) {
                lastColon = index;
            }
        }

        return lastColon === -1
            ? { utility: className }
            : {
                  utility: className.slice(lastColon + 1),
                  variant: className.slice(0, lastColon),
              };
    };

    private readonly withException = (role: string) => {
        const [baseRole, exception] = role.split('--', 2);

        return { role, baseRole, exception };
    };

    private readonly parseType = (
        name: string,
        variant: string | undefined,
        variables: TokenVariables,
    ): IRoleEntry | undefined => {
        if (!name.startsWith('type-')) {
            return undefined;
        }

        const value = name.slice('type-'.length);

        if (typeModifiers.includes(value)) {
            return {
                variant,
                layer: 'text',
                property: 'modifier',
                role: value,
                baseRole: value,
            };
        }

        // Every style sets all five parts of `type-*`; its font size stands for them.
        const variable = `--guk-type-font-size-${value}`;

        return variables[variable] == null
            ? undefined
            : {
                  variant,
                  layer: 'text',
                  property: 'type',
                  ...this.withException(value),
                  description: descriptions[variable],
              };
    };

    private readonly parseColour = (
        name: string,
        variant: string | undefined,
        variables: TokenVariables,
    ): IRoleEntry | undefined => {
        const prefix = colourPrefixes.find((item) =>
            name.startsWith(`${item}-`),
        );
        if (prefix == null) {
            return undefined;
        }

        const { property, reads } = colourUtilities[prefix];
        const value = name.slice(prefix.length + 1);
        const variable = `--guk-${reads}-${value}`;

        return variables[variable] == null
            ? undefined
            : {
                  variant,
                  layer: 'colour',
                  property,
                  role: `${reads}-${value}`,
                  baseRole: `${reads}-${value}`,
                  description: descriptions[variable],
              };
    };

    private readonly parseSpacing = (
        name: string,
        variant: string | undefined,
        variables: TokenVariables,
    ): IRoleEntry | undefined => {
        for (const prefix of spacingPrefixes) {
            if (!name.startsWith(`${prefix}-`)) {
                continue;
            }

            const { property, reads } = spacingUtilities[prefix];
            const value = name.slice(prefix.length + 1);
            const names = reads.map(
                (dimension) => `--guk-space-${dimension}-${value}`,
            );
            // `p-*` sets both axes from one inset; every other utility reads its dimensions in fallback order.
            const variable =
                prefix === 'p'
                    ? names.every((item) => variables[item] != null)
                        ? names[0]
                        : undefined
                    : names.find((item) => variables[item] != null);
            const path = variable == null ? undefined : variables[variable];

            if (variable != null && path != null) {
                // `space.<group>.<token>.…`
                const token = path.split('.')[2];

                return {
                    variant,
                    layer: 'spacing',
                    property,
                    ...this.withException(token),
                    description: descriptions[variable],
                };
            }
        }

        return undefined;
    };
}

export const roleInspectorUtils = new RoleInspectorUtils();
