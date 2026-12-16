import simpleSioSpacing from '../../../../../node_modules/@aragon/gov-ui-kit/design-system/tokens/source/modes/spacing.simple-sio.tokens.json';

type TokenGroup = Record<string, unknown>;

/**
 * Dimension of a spacing name: `x` and `y` for an inset or control padding, `gap` for the gap of a control size,
 * `value` for a name with one value (every gap role).
 */
export type SpacingStepDimension = 'x' | 'y' | 'gap' | 'value';

// Key of the extension that records, per spacing name of the preview, the step each of its dimensions maps to.
const extensionKey = 'org.aragon.sio';

/**
 * The spacing names of the kit and the app mapped to the steps of the design review's spacing model (`gap-md`,
 * `inset-lg`, `layout-region`), per dimension, as the "Sio – Normal" spacing preview records them. A step has one
 * value on any axis, so one name can map to two steps (`inset-item`: x `inset-lg`, y `inset-md`).
 */
class SpacingStepUtils {
    /**
     * Value of `data-spacing` under which the steps apply.
     */
    previewMode = 'simple-sio';

    private readonly steps: Map<
        string,
        Partial<Record<SpacingStepDimension, string>>
    >;

    constructor(source: TokenGroup = simpleSioSpacing as TokenGroup) {
        const space = (source.space ?? {}) as Record<string, TokenGroup>;
        const groups = Object.entries(space)
            .filter(([key]) => !key.startsWith('$'))
            .flatMap(([, group]) => Object.entries(group));

        this.steps = new Map(
            groups.flatMap(([name, node]) => {
                const extensions = (node as TokenGroup | null)?.$extensions as
                    | Record<
                          string,
                          {
                              step?: Partial<
                                  Record<SpacingStepDimension, string>
                              >;
                          }
                      >
                    | undefined;
                const step = extensions?.[extensionKey]?.step;

                return step == null ? [] : [[name, step] as const];
            }),
        );
    }

    /**
     * Returns the step a spacing name maps to on one dimension; without a dimension, its only step or its steps
     * joined (`inset-lg / inset-md`). Undefined for a name or dimension the model leaves alone (control heights).
     */
    getStep = (
        name: string,
        dimension?: SpacingStepDimension,
    ): string | undefined => {
        const steps = this.steps.get(name);
        if (steps == null) {
            return undefined;
        }

        if (dimension != null) {
            return steps[dimension] ?? steps.value;
        }

        const unique = [...new Set(Object.values(steps))];

        return unique.length === 0 ? undefined : unique.join(' / ');
    };

    /**
     * Dimension a spacing property of the role inspector reads (`padding x` → `x`, `row gap` → `gap`), undefined for
     * one that sets both axes (`padding`) or is a size (`height`).
     */
    getDimension = (property: string): SpacingStepDimension | undefined => {
        if (/gap|space between/.test(property)) {
            return 'gap';
        }
        if (/^(padding|margin) (x|left|right|start)$/.test(property)) {
            return 'x';
        }
        if (/^(padding|margin) (y|top|bottom)$/.test(property)) {
            return 'y';
        }

        return undefined;
    };

    /**
     * Whether the document root currently previews the spacing model.
     */
    isPreviewActive = (): boolean =>
        typeof document !== 'undefined' &&
        document.documentElement.dataset.spacing === this.previewMode;
}

export const spacingStepUtils = new SpacingStepUtils();
