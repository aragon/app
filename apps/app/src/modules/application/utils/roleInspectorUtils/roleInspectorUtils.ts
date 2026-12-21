// The kit's map of CSS variables to tokens, read by path like the preview CSS of the debug panel: this module is only
// reached from the lazily loaded role inspector, so the map never reaches users without the debug panel.
import tokenVariables from '../../../../../node_modules/@aragon/gov-ui-kit/design-system/tokens/variables.json';
import type { IRoleFlag } from '../roleFlagUtils';
import { tokenPreviewUtils } from '../tokenPreviewUtils';
import {
    type IElementRoles,
    type IRoleEntry,
    type RoleLayer,
    roleLayers,
    type TokenVariables,
} from './roleInspectorUtils.api';

/**
 * A functional role utility of the kit: `<prefix>-<value>` sets one property from the variables it reads.
 */
interface IRoleUtility {
    /**
     * Class prefix (`bg`, `border-t`, `px`).
     */
    prefix: string;
    /**
     * What the class sets, in plain words.
     */
    property: string;
    /**
     * Each value the utility reads, as the variable prefixes it falls back through (`--guk-space-x-`, then
     * `--guk-space-gap-`); `p` reads two values at once.
     */
    reads: string[][];
}

/**
 * What each role utility sets, in plain words. The utilities and the variables they read come from the kit
 * (`$utilities` in `variables.json`, generated from its role CSS); a utility without a label here shows its prefix.
 */
export const roleUtilityLabels: Record<string, string> = {
    bg: 'background',
    text: 'text colour',
    icon: 'icon colour',
    border: 'border',
    'border-x': 'border left & right',
    'border-y': 'border top & bottom',
    'border-t': 'border top',
    'border-r': 'border right',
    'border-b': 'border bottom',
    'border-l': 'border left',
    ring: 'focus ring',
    p: 'padding',
    px: 'padding x',
    py: 'padding y',
    pt: 'padding top',
    pb: 'padding bottom',
    pl: 'padding left',
    pr: 'padding right',
    ps: 'padding start',
    mx: 'margin x',
    my: 'margin y',
    mt: 'margin top',
    mb: 'margin bottom',
    ml: 'margin left',
    mr: 'margin right',
    ms: 'margin start',
    gap: 'gap',
    'gap-x': 'column gap',
    'gap-y': 'row gap',
    'space-x': 'space between (x)',
    'space-y': 'space between (y)',
    h: 'height',
    'min-h': 'min height',
    w: 'width',
};

// The kit's layers, then the app's, so the roles a flag offers list the kit's in token order before the app's.
const {
    $description: _description,
    $utilities: roleUtilities,
    app,
    ...kitLayers
} = tokenVariables;
const defaultVariables: TokenVariables = Object.assign(
    {},
    ...Object.values(kitLayers),
    app,
);

// Longest prefix first, so `border-t-…` is not read as `border-…` and `min-h-…` not as `m…`.
const functionalUtilities = (
    utilities: Record<string, string[][]>,
): IRoleUtility[] =>
    Object.entries(utilities)
        .filter(([name]) => name.endsWith('-*'))
        .map(([name, reads]) => {
            const prefix = name.slice(0, -'-*'.length);

            return {
                prefix,
                property: roleUtilityLabels[prefix] ?? prefix,
                reads,
            };
        })
        .toSorted((left, right) => right.prefix.length - left.prefix.length);

const colourUtilities = functionalUtilities(roleUtilities.colorRoles);
const spacingUtilities = functionalUtilities(roleUtilities.spacingRoles);

/**
 * The fixed modifier utilities of the kit's `typeRoles.css` (`type-strong`).
 */
const typeModifiers = Object.keys(roleUtilities.typeRoles)
    .filter((name) => !name.endsWith('-*'))
    .map((name) => name.slice('type-'.length));

// `--guk-bg-` -> `bg`: the colour family a utility reads, in the order the kit declares them.
const colourFamilyOf = (variablePrefix: string) =>
    variablePrefix.slice('--guk-'.length, -1);
const colourFamilies = [
    ...new Set(
        Object.values(roleUtilities.colorRoles).flatMap((reads) =>
            reads.flat().map(colourFamilyOf),
        ),
    ),
];

/**
 * The token path a utility reads for a value: each value of the utility at the first variable it falls back to that
 * has one, the first value's path; undefined unless every value has one.
 */
const readUtility = (
    { reads }: IRoleUtility,
    value: string,
    variables: TokenVariables,
) => {
    const paths = reads.map((fallbacks) =>
        fallbacks
            .map((variablePrefix) => variables[`${variablePrefix}${value}`])
            .find((path) => path != null),
    );

    return paths.every((path) => path != null) ? paths[0] : undefined;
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
     * then to "no role".
     */
    formatLayer = (roles: IElementRoles, layer: RoleLayer): string[] => {
        const lines = roles[layer].map(
            (entry) => `${entry.property}: ${this.formatEntry(entry)}`,
        );

        if (layer !== 'text' || this.hasTypeRole(roles.text)) {
            return lines;
        }

        const inherited =
            roles.inheritedText == null
                ? 'type: no role'
                : `type: ${this.formatEntry(roles.inheritedText.entry)} (inherited)`;

        return [inherited, ...lines];
    };

    /**
     * The roles a flag can name as the intended one, per layer: every colour role as its class (`bg-surface-primary`),
     * the typography roles and modifiers, the spacing roles and sizes. Exceptions are left out: they are what a
     * designer flags, not what they ask for.
     */
    getIntendedRoleOptions = (
        variables: TokenVariables = defaultVariables,
    ): Record<RoleLayer, string[]> => {
        const colour = new Map<string, string[]>(
            colourFamilies.map((family) => [family, []]),
        );
        const text = new Set<string>();
        const spacing = new Set<string>();

        for (const [variable, path] of Object.entries(variables)) {
            const [root, group, name] = path.split('.');
            const family = colourFamilies.find((item) =>
                variable.startsWith(`--guk-${item}-`),
            );

            if (root === 'semantic' && family != null) {
                colour.get(family)?.push(variable.slice('--guk-'.length));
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
            colour: [...colour.values()].flat(),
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
        return variables[`--guk-type-font-size-${value}`] == null
            ? undefined
            : {
                  variant,
                  layer: 'text',
                  property: 'type',
                  ...this.withException(value),
              };
    };

    private readonly parseColour = (
        name: string,
        variant: string | undefined,
        variables: TokenVariables,
    ): IRoleEntry | undefined => {
        const utility = colourUtilities.find(({ prefix }) =>
            name.startsWith(`${prefix}-`),
        );
        if (utility == null) {
            return undefined;
        }

        const value = name.slice(utility.prefix.length + 1);
        const role = `${colourFamilyOf(utility.reads[0][0])}-${value}`;

        return readUtility(utility, value, variables) == null
            ? undefined
            : {
                  variant,
                  layer: 'colour',
                  property: utility.property,
                  role,
                  baseRole: role,
              };
    };

    private readonly parseSpacing = (
        name: string,
        variant: string | undefined,
        variables: TokenVariables,
    ): IRoleEntry | undefined => {
        for (const utility of spacingUtilities) {
            if (!name.startsWith(`${utility.prefix}-`)) {
                continue;
            }

            const { property } = utility;
            const path = readUtility(
                utility,
                name.slice(utility.prefix.length + 1),
                variables,
            );

            if (path != null) {
                // `space.<group>.<token>.…`
                const token = path.split('.')[2];

                return {
                    variant,
                    layer: 'spacing',
                    property,
                    ...this.withException(token),
                };
            }
        }

        return undefined;
    };
}

export const roleInspectorUtils = new RoleInspectorUtils();
