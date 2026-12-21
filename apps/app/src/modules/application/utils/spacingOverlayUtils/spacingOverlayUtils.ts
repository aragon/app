import { roleInspectorUtils } from '../roleInspectorUtils';
import {
    type SpacingStepDimension,
    spacingStepUtils,
} from '../spacingStepUtils';
import type {
    ISpacingClass,
    ISpacingRect,
    ISpacingRegion,
    ISpacingScan,
    ISpacingSource,
    ISpacingUsage,
    SpacingAxis,
    SpacingFamily,
    SpacingKind,
    SpacingSide,
} from './spacingOverlayUtils.api';

interface ISpacingUtility {
    kind: SpacingKind;
    /**
     * Dimension of the spacing model the class sets, undefined for one that sets both axes (`p`, `m`).
     */
    dimension?: SpacingStepDimension;
    sides?: SpacingSide[];
    axes?: SpacingAxis[];
    isSpaceBetween?: boolean;
}

const allSides: SpacingSide[] = ['top', 'right', 'bottom', 'left'];

/**
 * The spacing utilities the overlay draws, by class prefix. Start and end sides are read as left and right.
 */
const utilities: Record<string, ISpacingUtility> = {
    p: { kind: 'padding', sides: allSides },
    px: { dimension: 'x', kind: 'padding', sides: ['left', 'right'] },
    py: { dimension: 'y', kind: 'padding', sides: ['top', 'bottom'] },
    pt: { dimension: 'y', kind: 'padding', sides: ['top'] },
    pr: { dimension: 'x', kind: 'padding', sides: ['right'] },
    pb: { dimension: 'y', kind: 'padding', sides: ['bottom'] },
    pl: { dimension: 'x', kind: 'padding', sides: ['left'] },
    ps: { dimension: 'x', kind: 'padding', sides: ['left'] },
    pe: { dimension: 'x', kind: 'padding', sides: ['right'] },
    m: { kind: 'margin', sides: allSides },
    mx: { dimension: 'x', kind: 'margin', sides: ['left', 'right'] },
    my: { dimension: 'y', kind: 'margin', sides: ['top', 'bottom'] },
    mt: { dimension: 'y', kind: 'margin', sides: ['top'] },
    mr: { dimension: 'x', kind: 'margin', sides: ['right'] },
    mb: { dimension: 'y', kind: 'margin', sides: ['bottom'] },
    ml: { dimension: 'x', kind: 'margin', sides: ['left'] },
    ms: { dimension: 'x', kind: 'margin', sides: ['left'] },
    me: { dimension: 'x', kind: 'margin', sides: ['right'] },
    gap: { dimension: 'gap', kind: 'gap', axes: ['row', 'column'] },
    'gap-x': { dimension: 'gap', kind: 'gap', axes: ['column'] },
    'gap-y': { dimension: 'gap', kind: 'gap', axes: ['row'] },
    'space-x': {
        dimension: 'gap',
        kind: 'gap',
        axes: ['column'],
        isSpaceBetween: true,
    },
    'space-y': {
        dimension: 'gap',
        kind: 'gap',
        axes: ['row'],
        isSpaceBetween: true,
    },
};

// Longest prefix first, so `space-x-…` is not read as `s…` and `gap-x-…` not as `gap-…`.
const prefixes = Object.keys(utilities).toSorted(
    (left, right) => right.length - left.length,
);

const rawValuePattern = /^(\d+(\.\d+)?|px)$/;
// Cheap filter before parsing: classes that can be a spacing utility.
const classHintPattern =
    /(^|:)!?(p[xytrblse]?|m[xytrblse]?|gap(-[xy])?|space-[xy])-/;
// The debug panel, the inspector and the overlay itself.
const ignoredSelector = '[data-debug-panel]';
const breakpoints = ['sm', 'md', 'lg', 'xl', '2xl'];
// Thresholds of the breakpoint variants in rem, as `layoutRoot/breakpoints.css` defines them (and its test pins).
const breakpointRems: Record<string, number> = {
    sm: 40,
    md: 48,
    lg: 64,
    xl: 80,
    '2xl': 96,
};
// A responsive variant: `md`, `max-md`, and the window-only `screen-md` and `screen-max-md`.
const variantPattern = /^(screen-)?(max-)?(sm|md|lg|xl|2xl)$/;
// The application column, whose width the breakpoint variants measure inside it.
const appContainerSelector = '.\\@container\\/app';

// Shade of each step: position on its family's ladder.
const stepLevels: Record<string, number> = {
    xs: 0,
    sm: 1,
    md: 2,
    lg: 3,
    xl: 4,
    none: 0,
    margin: 1,
    region: 3,
};

// Hue of each family; the level sets the opacity.
const familyHues: Record<SpacingFamily, string> = {
    gap: '265 85% 60%',
    inset: '215 90% 55%',
    layout: '150 65% 38%',
    component: '35 90% 50%',
    raw: '0 0% 45%',
};

/**
 * Finds and measures the spacing classes of the page for the spacing overlay of the debug panel: padding, margin, gap
 * and space-between, from design-token roles and from raw scale classes.
 */
class SpacingOverlayUtils {
    /**
     * Reads a spacing class, undefined for a class that is not one, or whose variant does not apply now (`hover:`, a
     * breakpoint the window is below).
     */
    parseClass = (
        className: string,
        isBreakpointActive: (breakpoint: string) => boolean = this
            .isBreakpointActive,
    ): ISpacingClass | undefined => {
        const parts = className.split(':');
        const utility = parts.at(-1)?.replace(/^!|!$/g, '') ?? '';
        const variants = parts.slice(0, -1);

        if (
            utility.startsWith('-') ||
            variants.some(
                (variant) =>
                    !(
                        variantPattern.test(variant) &&
                        isBreakpointActive(variant)
                    ),
            )
        ) {
            return undefined;
        }

        const prefix = prefixes.find((item) => utility.startsWith(`${item}-`));
        if (prefix == null) {
            return undefined;
        }

        const value = utility.slice(prefix.length + 1);
        const source = this.getSource(
            className,
            utility,
            value,
            utilities[prefix].dimension,
        );
        if (source == null) {
            return undefined;
        }

        const {
            kind,
            sides = [],
            axes = [],
            isSpaceBetween = false,
        } = utilities[prefix];

        return { source, kind, sides, axes, isSpaceBetween };
    };

    /**
     * Regions of the padding or margin a class sets on an element: one rectangle per side wider than half a pixel.
     */
    getEdgeRegions = (
        spacing: ISpacingClass,
        rect: ISpacingRect,
        style: Pick<
            CSSStyleDeclaration,
            | 'paddingTop'
            | 'paddingRight'
            | 'paddingBottom'
            | 'paddingLeft'
            | 'marginTop'
            | 'marginRight'
            | 'marginBottom'
            | 'marginLeft'
            | 'borderTopWidth'
            | 'borderRightWidth'
            | 'borderBottomWidth'
            | 'borderLeftWidth'
        >,
    ): ISpacingRegion[] => {
        const read = (property: string) =>
            Number.parseFloat(style[property as keyof typeof style] ?? '') || 0;
        const isPadding = spacing.kind === 'padding';
        const size = (side: SpacingSide) =>
            read(
                `${spacing.kind}${side.charAt(0).toUpperCase()}${side.slice(1)}`,
            );
        const border = (side: SpacingSide) =>
            isPadding
                ? read(
                      `border${side.charAt(0).toUpperCase()}${side.slice(1)}Width`,
                  )
                : 0;

        // Padding sits inside the border, margin outside the element.
        const inner = {
            left: rect.x + border('left'),
            top: rect.y + border('top'),
            right: rect.x + rect.width - border('right'),
            bottom: rect.y + rect.height - border('bottom'),
        };

        return spacing.sides.flatMap((side): ISpacingRegion[] => {
            const px = size(side);
            if (px <= 0.5) {
                return [];
            }

            const regionOf = (): ISpacingRect => {
                switch (side) {
                    case 'top':
                        return {
                            x: inner.left,
                            y: isPadding ? inner.top : inner.top - px,
                            width: inner.right - inner.left,
                            height: px,
                        };
                    case 'bottom':
                        return {
                            x: inner.left,
                            y: isPadding ? inner.bottom - px : inner.bottom,
                            width: inner.right - inner.left,
                            height: px,
                        };
                    case 'left':
                        return {
                            x: isPadding ? inner.left : inner.left - px,
                            y: inner.top,
                            width: px,
                            height: inner.bottom - inner.top,
                        };
                    default:
                        return {
                            x: isPadding ? inner.right - px : inner.right,
                            y: inner.top,
                            width: px,
                            height: inner.bottom - inner.top,
                        };
                }
            };

            return [
                {
                    rect: regionOf(),
                    kind: spacing.kind,
                    source: spacing.source,
                    px,
                },
            ];
        });
    };

    /**
     * Regions of the gaps between the children of a container, from their rectangles in visual order: a column gap
     * between neighbours on one line, a row gap across the container between two lines (flex wrap, grid rows, a
     * vertical stack).
     */
    getGapRegions = (
        spacing: ISpacingClass,
        container: ISpacingRect,
        children: ISpacingRect[],
        gapPx?: Partial<Record<SpacingAxis, number>>,
    ): ISpacingRegion[] => {
        const regions: ISpacingRegion[] = [];
        const hasAxis = (axis: SpacingAxis) => spacing.axes.includes(axis);
        // A CSS gap is drawn at its own size from the start of the space: the rest (`justify-between`, auto margins,
        // margins of the children) is free space, not the gap.
        const push = (
            rect: ISpacingRect,
            distance: number,
            axis: SpacingAxis,
        ) => {
            const gap = gapPx?.[axis];
            const px = gap == null ? distance : Math.min(distance, gap);
            if (px > 0.5) {
                const sized =
                    axis === 'column'
                        ? { ...rect, width: px }
                        : { ...rect, height: px };
                regions.push({
                    rect: sized,
                    kind: 'gap',
                    source: spacing.source,
                    px,
                });
            }
        };

        // Visual order, not document order (`order-*`, grid placement, reversed flex): lines top to bottom, each
        // left to right.
        const ordered = this.sortVisually(children);
        const [first] = ordered;
        let lineBottom = first == null ? 0 : first.y + first.height;

        for (let index = 1; index < ordered.length; index++) {
            const previous = ordered[index - 1];
            const current = ordered[index];
            const previousRight = previous.x + previous.width;
            const currentBottom = current.y + current.height;
            const top = Math.max(previous.y, current.y);
            const bottom = Math.min(
                previous.y + previous.height,
                currentBottom,
            );
            const isSameLine =
                bottom - top > 0.5 && current.x >= previousRight - 0.5;

            if (isSameLine) {
                if (hasAxis('column')) {
                    const y = Math.min(previous.y, current.y);
                    push(
                        {
                            x: previousRight,
                            y,
                            width: current.x - previousRight,
                            height:
                                Math.max(
                                    previous.y + previous.height,
                                    currentBottom,
                                ) - y,
                        },
                        current.x - previousRight,
                        'column',
                    );
                }
                lineBottom = Math.max(lineBottom, currentBottom);
            } else {
                const previousBottom = previous.y + previous.height;
                const overlapLeft = Math.max(previous.x, current.x);
                const overlapRight = Math.min(
                    previousRight,
                    current.x + current.width,
                );
                if (hasAxis('row') && current.y >= lineBottom - 0.5) {
                    push(
                        {
                            x: container.x,
                            y: lineBottom,
                            width: container.width,
                            height: current.y - lineBottom,
                        },
                        current.y - lineBottom,
                        'row',
                    );
                } else if (
                    hasAxis('row') &&
                    overlapRight - overlapLeft > 0.5 &&
                    current.y >= previousBottom - 0.5
                ) {
                    // Stacked beside an item that spans both rows: the gap runs between the two, not across.
                    push(
                        {
                            x: overlapLeft,
                            y: previousBottom,
                            width: overlapRight - overlapLeft,
                            height: current.y - previousBottom,
                        },
                        current.y - previousBottom,
                        'row',
                    );
                }
                lineBottom = currentBottom;
            }
        }

        return regions;
    };

    /**
     * Measures every spacing class of the page (outside the debug panel) that applies now: its regions in viewport
     * coordinates, and per token the number of elements that use it. Where several classes set one side or axis, the
     * one the stylesheet applies wins (see the weight below).
     */
    scanDocument = (root: ParentNode = document.body): ISpacingScan => {
        const regions: ISpacingRegion[] = [];
        const usage = new Map<string, ISpacingUsage>();

        for (const element of root.querySelectorAll('[class]')) {
            const classNames = [...element.classList].filter((name) =>
                classHintPattern.test(name),
            );
            if (
                classNames.length === 0 ||
                element.closest(ignoredSelector) != null
            ) {
                continue;
            }

            const winners = new Map<
                string,
                { spacing: ISpacingClass; weight: number }
            >();
            classNames.forEach((className, order) => {
                const spacing = this.parseClass(className, (variant) =>
                    this.isBreakpointActive(variant, element),
                );
                if (spacing == null) {
                    return;
                }

                // The stylesheet decides, not the class list: an important class wins, then the widest active
                // breakpoint, then the class that sets fewer sides or axes (Tailwind emits `p-` before `px-` before
                // `pl-`, and `gap-` before `gap-x-`); the class order only breaks a tie the stylesheet would also leave.
                const isImportant = /(^|:)!|!$/.test(className);
                const reach =
                    spacing.kind === 'gap'
                        ? spacing.axes.length
                        : spacing.sides.length;
                const weight =
                    (isImportant ? 100_000 : 0) +
                    this.getVariantWeight(className) * 1000 +
                    (4 - reach) * 100 +
                    order;
                const slots =
                    spacing.kind === 'gap'
                        ? spacing.axes.map((axis) => `gap:${axis}`)
                        : spacing.sides.map(
                              (side) => `${spacing.kind}:${side}`,
                          );

                for (const slot of slots) {
                    const current = winners.get(slot);
                    if (current == null || current.weight < weight) {
                        winners.set(slot, { spacing, weight });
                    }
                }
            });

            if (winners.size === 0) {
                continue;
            }

            const box = element.getBoundingClientRect();
            if (box.width === 0 && box.height === 0) {
                continue;
            }

            const style = getComputedStyle(element);
            const rect = {
                x: box.x,
                y: box.y,
                width: box.width,
                height: box.height,
            };
            // A CSS gap only spaces the children of a flex or grid container.
            const isLayoutContainer = /flex|grid/.test(style.display);
            // Per token and step, so a class that sets two axes on different steps counts once on each.
            const used = new Map<string, ISpacingSource>();

            for (const [slot, { spacing }] of winners) {
                if (
                    spacing.kind === 'gap' &&
                    !spacing.isSpaceBetween &&
                    !isLayoutContainer
                ) {
                    continue;
                }

                const [, part] = slot.split(':');
                const narrowed =
                    spacing.kind === 'gap'
                        ? {
                              ...spacing,
                              axes: [part as ISpacingClass['axes'][number]],
                          }
                        : {
                              ...spacing,
                              sides: [part as ISpacingClass['sides'][number]],
                          };
                // A class that sets both axes (`p-…`) names each side by the step of its own axis.
                if (
                    spacing.kind !== 'gap' &&
                    narrowed.source.step?.includes(' / ')
                ) {
                    narrowed.source = this.withAxisStep(
                        narrowed.source,
                        part === 'left' || part === 'right' ? 'x' : 'y',
                    );
                }
                const found =
                    spacing.kind === 'gap'
                        ? this.getGapRegions(
                              narrowed,
                              this.getContentRect(rect, style),
                              this.getChildRects(element),
                              spacing.isSpaceBetween
                                  ? undefined
                                  : {
                                        column:
                                            Number.parseFloat(
                                                style.columnGap,
                                            ) || 0,
                                        row:
                                            Number.parseFloat(style.rowGap) ||
                                            0,
                                    },
                          )
                        : this.getEdgeRegions(narrowed, rect, style);

                regions.push(...found);
                if (found.length > 0) {
                    used.set(
                        `${narrowed.source.token}|${narrowed.source.step}`,
                        narrowed.source,
                    );
                }
            }

            for (const [key, source] of used) {
                const entry = usage.get(key);
                if (entry == null) {
                    usage.set(key, { source, count: 1 });
                } else {
                    entry.count++;
                }
            }
        }

        return { regions, usage: [...usage.values()] };
    };

    /**
     * Colour of a region: the family's hue, more opaque for a larger step.
     */
    getColour = (source: ISpacingSource, alphaScale = 1): string =>
        `hsl(${familyHues[source.family]} / ${(0.18 + source.level * 0.1) * alphaScale})`;

    /**
     * Name a person reads: the step of the spacing model while its preview is on, today's token otherwise.
     */
    getLabel = (source: ISpacingSource, isModelPreview: boolean): string =>
        isModelPreview && source.step != null ? source.step : source.token;

    /**
     * Whether a responsive variant (`md`, `max-md`, `screen-md`, `screen-max-md`) applies to the element now. Like the
     * app's variants, it measures the application column for an element inside it and the window for anything else
     * (and always for `screen-`); without an element, the window.
     */
    isBreakpointActive = (variant: string, element?: Element): boolean => {
        const match = variantPattern.exec(variant);
        if (match == null || typeof window === 'undefined') {
            return false;
        }

        const [, isScreen, isMax, breakpoint] = match;
        const remPx =
            Number.parseFloat(
                getComputedStyle(document.documentElement).fontSize,
            ) || 16;
        const threshold = breakpointRems[breakpoint] * remPx;
        // A container query never applies to its own container, so the column itself measures the window.
        const container = isScreen
            ? null
            : element?.parentElement?.closest(appContainerSelector);
        const width =
            container == null ? window.innerWidth : container.clientWidth;

        return isMax ? width < threshold : width >= threshold;
    };

    private readonly sortVisually = (rects: ISpacingRect[]): ISpacingRect[] => {
        const lines: { top: number; bottom: number; rects: ISpacingRect[] }[] =
            [];
        for (const rect of rects.toSorted((left, right) => left.y - right.y)) {
            const bottom = rect.y + rect.height;
            const line = lines.find(
                (item) =>
                    Math.min(item.bottom, bottom) - Math.max(item.top, rect.y) >
                    0.5,
            );
            if (line == null) {
                lines.push({ top: rect.y, bottom, rects: [rect] });
            } else {
                line.rects.push(rect);
                line.top = Math.min(line.top, rect.y);
                line.bottom = Math.max(line.bottom, bottom);
            }
        }

        return lines
            .toSorted((left, right) => left.top - right.top)
            .flatMap((line) =>
                line.rects.toSorted((left, right) => left.x - right.x),
            );
    };

    private readonly getVariantWeight = (className: string): number => {
        const match = variantPattern.exec(className.split(':').at(-2) ?? '');
        if (match == null) {
            return 0;
        }

        // A wider `min` variant wins over a narrower one; a `max` variant wins over every `min` one, the narrower first,
        // as in the stylesheet.
        const index = breakpoints.indexOf(match[3]);

        return match[2] == null ? index + 1 : breakpoints.length * 2 - index;
    };

    private readonly getContentRect = (
        rect: ISpacingRect,
        style: CSSStyleDeclaration,
    ): ISpacingRect => {
        const read = (value: string) => Number.parseFloat(value) || 0;
        const left = read(style.borderLeftWidth) + read(style.paddingLeft);
        const right = read(style.borderRightWidth) + read(style.paddingRight);

        return { ...rect, x: rect.x + left, width: rect.width - left - right };
    };

    // The in-flow children laid out by the container, in document order.
    // A `display: contents` wrapper has no box: its children are laid out by the container, so they count instead.
    private readonly getChildRects = (element: Element): ISpacingRect[] =>
        [...element.children].flatMap((child): ISpacingRect[] => {
            const { position, display } = getComputedStyle(child);
            if (display === 'contents') {
                return this.getChildRects(child);
            }

            const box = child.getBoundingClientRect();

            return position === 'absolute' ||
                position === 'fixed' ||
                display === 'none' ||
                (box.width === 0 && box.height === 0)
                ? []
                : [
                      {
                          x: box.x,
                          y: box.y,
                          width: box.width,
                          height: box.height,
                      },
                  ];
        });

    private readonly withAxisStep = (
        source: ISpacingSource,
        dimension: SpacingStepDimension,
    ): ISpacingSource => {
        const step = spacingStepUtils.getStep(source.token, dimension);
        const [, size] = step?.split(/-(.*)/) ?? [];

        return {
            ...source,
            step,
            level: stepLevels[size ?? ''] ?? source.level,
        };
    };

    private readonly getSource = (
        className: string,
        utility: string,
        value: string,
        dimension?: SpacingStepDimension,
    ): ISpacingSource | undefined => {
        if (rawValuePattern.test(value)) {
            return { className, token: utility, family: 'raw', level: 1 };
        }

        const entry = roleInspectorUtils.parseClass(className);
        if (entry?.layer !== 'spacing') {
            return undefined;
        }

        const step = spacingStepUtils.getStep(entry.role, dimension);
        const [family, size] = step?.split(' / ')[0].split(/-(.*)/) ?? [];

        return {
            className,
            token: entry.role,
            step,
            family: step == null ? 'component' : (family as SpacingFamily),
            level: stepLevels[size ?? ''] ?? 1,
        };
    };
}

export const spacingOverlayUtils = new SpacingOverlayUtils();
