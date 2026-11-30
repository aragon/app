// The kit's token sources, read by path like the preview CSS of the debug panel: this module is only reached from the
// lazily loaded role inspector, so the token documents never reach users without the debug panel.
import appTokens from '../../../../../node_modules/@aragon/gov-ui-kit/design-system/tokens/source/app.tokens.json';
import semanticTokens from '../../../../../node_modules/@aragon/gov-ui-kit/design-system/tokens/source/semantic.tokens.json';
import spacingTokens from '../../../../../node_modules/@aragon/gov-ui-kit/design-system/tokens/source/spacing.tokens.json';
import typographyTokens from '../../../../../node_modules/@aragon/gov-ui-kit/design-system/tokens/source/typography.tokens.json';

export type ColourFamily = 'bg' | 'text' | 'border' | 'icon' | 'ring';

export type SpacingDimension = 'x' | 'y' | 'gap' | 'height';

export interface IRoleVocabulary {
    /**
     * Colour roles by family, as the role part of their class (`surface-primary` for `bg-surface-primary`).
     */
    colour: Record<ColourFamily, Set<string>>;
    /**
     * Typography roles (`body`), without the exceptions.
     */
    typeRoles: string[];
    /**
     * Typography exceptions (`body--unstepped`), the kit's and the app's.
     */
    typeExceptions: string[];
    /**
     * Typography modifiers (`strong`, `mono`, `numeric`).
     */
    typeModifiers: string[];
    /**
     * Spacing roles and component sizes (`inset-item`, `gap-related`, `control-md`), without the exceptions.
     */
    spacingRoles: string[];
    /**
     * Spacing exceptions (`gap-related--fixed-12`), the kit's and the app's.
     */
    spacingExceptions: string[];
    /**
     * Spacing token of each theme variable a spacing class reads: `--guk-space-<dimension>-<value>` is
     * `spacingByVariable[dimension].get(value)`.
     */
    spacingByVariable: Record<SpacingDimension, Map<string, string>>;
}

const colourFamilies: ColourFamily[] = ['bg', 'text', 'border', 'icon', 'ring'];

const spacingDimensions: SpacingDimension[] = ['x', 'y', 'gap', 'height'];

/**
 * `type-numeric` is a CSS line of the preview, not a DTCG token (font-variant-numeric has no DTCG type), so it has
 * no entry under `type.modifier`.
 */
const cssOnlyTypeModifiers = ['numeric'];

const childKeys = (node: unknown): string[] =>
    node != null && typeof node === 'object'
        ? Object.keys(node).filter((key) => !key.startsWith('$'))
        : [];

const childOf = (node: unknown, key: string): unknown =>
    node != null && typeof node === 'object'
        ? (node as Record<string, unknown>)[key]
        : undefined;

const isToken = (node: unknown) =>
    node != null && typeof node === 'object' && '$value' in node;

/**
 * Builds the role names the role inspector reads and offers from the GovKit token sources, so a role added to the
 * tokens is known without another change here.
 */
class RoleVocabularyUtils {
    private vocabulary?: IRoleVocabulary;

    getVocabulary = (): IRoleVocabulary => {
        this.vocabulary ??= this.buildVocabulary([
            semanticTokens,
            typographyTokens,
            spacingTokens,
            appTokens,
        ]);

        return this.vocabulary;
    };

    /**
     * Builds the vocabulary of the token documents passed in; exported for the tests.
     */
    buildVocabulary = (documents: unknown[]): IRoleVocabulary => {
        const colour = Object.fromEntries(
            colourFamilies.map((family) => [family, new Set<string>()]),
        ) as Record<ColourFamily, Set<string>>;
        const typeRoles = new Set<string>();
        const typeExceptions = new Set<string>();
        const typeModifiers = new Set<string>();
        const spacingRoles = new Set<string>();
        const spacingExceptions = new Set<string>();
        const spacingByVariable = Object.fromEntries(
            spacingDimensions.map((dimension) => [
                dimension,
                new Map<string, string>(),
            ]),
        ) as Record<SpacingDimension, Map<string, string>>;

        for (const document of documents) {
            const semantic = childOf(document, 'semantic');
            for (const family of colourFamilies) {
                const familyNode = childOf(semantic, family);
                for (const group of childKeys(familyNode)) {
                    const groupNode = childOf(familyNode, group);
                    // `bg.body-sidebar` is a role without a group level.
                    if (isToken(groupNode)) {
                        colour[family].add(group);
                        continue;
                    }
                    for (const role of childKeys(groupNode)) {
                        colour[family].add(`${group}-${role}`);
                    }
                }
            }

            const type = childOf(document, 'type');
            childKeys(childOf(type, 'role')).forEach((role) =>
                typeRoles.add(role),
            );
            childKeys(childOf(type, 'exception')).forEach((exception) =>
                typeExceptions.add(exception),
            );
            childKeys(childOf(type, 'modifier')).forEach((modifier) =>
                typeModifiers.add(modifier),
            );

            const space = childOf(document, 'space');
            for (const group of ['role', 'size', 'exception']) {
                const groupNode = childOf(space, group);
                for (const name of childKeys(groupNode)) {
                    (group === 'exception'
                        ? spacingExceptions
                        : spacingRoles
                    ).add(name);
                    this.addSpacingVariables(
                        spacingByVariable,
                        name,
                        childOf(groupNode, name),
                    );
                }
            }
        }

        cssOnlyTypeModifiers.forEach((modifier) => typeModifiers.add(modifier));

        return {
            colour,
            typeRoles: [...typeRoles],
            typeExceptions: [...typeExceptions],
            typeModifiers: [...typeModifiers],
            spacingRoles: [...spacingRoles],
            spacingExceptions: [...spacingExceptions],
            spacingByVariable,
        };
    };

    /**
     * The roles a flag can name as the intended one, per layer: every colour role as its token name
     * (`bg-surface-primary`), the typography roles and modifiers, the spacing roles and sizes. Exceptions are left
     * out: they are what a designer flags, not what they ask for.
     */
    getIntendedRoleOptions = (): Record<
        'colour' | 'text' | 'spacing',
        string[]
    > => {
        const { colour, typeRoles, typeModifiers, spacingRoles } =
            this.getVocabulary();

        return {
            colour: colourFamilies.flatMap((family) =>
                [...colour[family]].map((role) => `${family}-${role}`),
            ),
            text: [...typeRoles, ...typeModifiers],
            spacing: spacingRoles,
        };
    };

    /**
     * Mirrors the `cssNames` of `spacing.config.json`: a token whose name starts with `gap-` is
     * `--guk-space-gap-<rest>`, every other one `--guk-space-<dimension>-<name>` for each dimension it holds.
     */
    private addSpacingVariables = (
        variables: Record<SpacingDimension, Map<string, string>>,
        name: string,
        node: unknown,
    ) => {
        if (name.startsWith('gap-')) {
            variables.gap.set(name.slice('gap-'.length), name);
            return;
        }

        childKeys(node)
            .filter((key): key is SpacingDimension =>
                spacingDimensions.includes(key as SpacingDimension),
            )
            .forEach((dimension) => variables[dimension].set(name, name));
    };
}

export const roleVocabularyUtils = new RoleVocabularyUtils();
