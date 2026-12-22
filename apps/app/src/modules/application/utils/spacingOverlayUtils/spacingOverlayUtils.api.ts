/**
 * What a spacing class belongs to: a gap, inset or layout step of the spacing model, a control size of the component
 * tier, or a raw scale class with no token.
 */
export type SpacingFamily = 'gap' | 'inset' | 'layout' | 'component' | 'raw';

/**
 * What the space is: inside the element's border (padding), outside it (margin) or between its children (gap, also
 * `space-x/y`).
 */
export type SpacingKind = 'padding' | 'margin' | 'gap';

export type SpacingSide = 'top' | 'right' | 'bottom' | 'left';

export type SpacingAxis = 'row' | 'column';

export interface ISpacingRect {
    x: number;
    y: number;
    width: number;
    height: number;
}

export interface ISpacingSource {
    /**
     * Class as written (`md:px-inset-item`).
     */
    className: string;
    /**
     * Token name today (`inset-item`, `gap-related--fixed-8`), or the raw class without variant (`p-4`).
     */
    token: string;
    /**
     * Step of the spacing model the token maps to (`inset-sm`), undefined for control sizes and raw classes.
     */
    step?: string;
    family: SpacingFamily;
    /**
     * Position on the family's ladder, 0 for the smallest; drives the shade.
     */
    level: number;
}

export interface ISpacingClass {
    source: ISpacingSource;
    kind: SpacingKind;
    /**
     * Sides a padding or margin class sets.
     */
    sides: SpacingSide[];
    /**
     * Axes a gap or space-between class sets.
     */
    axes: SpacingAxis[];
    /**
     * Whether it is a `space-x/y` class (margins on the children) rather than a CSS gap.
     */
    isSpaceBetween: boolean;
}

export interface ISpacingRegion {
    rect: ISpacingRect;
    kind: SpacingKind;
    source: ISpacingSource;
    /**
     * Size of the space in px (the padding, margin or gap width).
     */
    px: number;
}

export interface ISpacingUsage {
    source: ISpacingSource;
    /**
     * Number of elements of the page that use the token.
     */
    count: number;
}

export interface ISpacingScan {
    regions: ISpacingRegion[];
    usage: ISpacingUsage[];
}
