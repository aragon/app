import { spacingOverlayUtils } from './spacingOverlayUtils';

const style = (values: Record<string, string>) =>
    values as unknown as Parameters<
        typeof spacingOverlayUtils.getEdgeRegions
    >[2];

const rect = (x: number, y: number, width: number, height: number) => ({
    x,
    y,
    width,
    height,
});

describe('spacingOverlay utils', () => {
    const isMd = (breakpoint: string) =>
        breakpoint === 'sm' || breakpoint === 'md';

    describe('parseClass', () => {
        it('reads a role with its step, family and sides', () => {
            const spacing = spacingOverlayUtils.parseClass(
                'px-inset-item',
                isMd,
            );

            expect(spacing).toEqual(
                expect.objectContaining({
                    kind: 'padding',
                    sides: ['left', 'right'],
                }),
            );
            expect(spacing?.source).toEqual(
                expect.objectContaining({
                    token: 'inset-item',
                    step: 'inset-lg',
                    family: 'inset',
                    level: 3,
                }),
            );
        });

        it('reads a gap exception and a space-between role', () => {
            expect(
                spacingOverlayUtils.parseClass('gap-group-stepped--16-24', isMd)
                    ?.source,
            ).toEqual(
                expect.objectContaining({ step: 'gap-md', family: 'gap' }),
            );
            expect(
                spacingOverlayUtils.parseClass('space-y-related', isMd),
            ).toEqual(
                expect.objectContaining({
                    kind: 'gap',
                    axes: ['row'],
                    isSpaceBetween: true,
                }),
            );
        });

        it('reads a raw scale class as raw, and the padding of a control size as an inset step', () => {
            expect(spacingOverlayUtils.parseClass('p-4', isMd)?.source).toEqual(
                expect.objectContaining({ token: 'p-4', family: 'raw' }),
            );
            expect(
                spacingOverlayUtils.parseClass('px-control-md', isMd)?.source,
            ).toEqual(
                expect.objectContaining({ family: 'inset', step: 'inset-md' }),
            );
        });

        it('applies a breakpoint variant only when the window is that wide, and skips state variants', () => {
            expect(
                spacingOverlayUtils.parseClass('md:gap-4', isMd),
            ).toBeDefined();
            expect(
                spacingOverlayUtils.parseClass('lg:gap-4', isMd),
            ).toBeUndefined();
            expect(
                spacingOverlayUtils.parseClass('hover:p-4', isMd),
            ).toBeUndefined();
        });

        it('checks a breakpoint against the real thresholds, max and screen variants included', () => {
            const width = window.innerWidth;
            window.innerWidth = 1100;
            expect(spacingOverlayUtils.isBreakpointActive('sm')).toBe(true);
            expect(spacingOverlayUtils.isBreakpointActive('lg')).toBe(true);
            expect(spacingOverlayUtils.isBreakpointActive('xl')).toBe(false);
            expect(spacingOverlayUtils.isBreakpointActive('2xl')).toBe(false);
            expect(spacingOverlayUtils.isBreakpointActive('max-xl')).toBe(true);
            expect(spacingOverlayUtils.isBreakpointActive('screen-lg')).toBe(
                true,
            );
            expect(spacingOverlayUtils.isBreakpointActive('hover')).toBe(false);
            expect(spacingOverlayUtils.parseClass('lg:gap-4')).toBeDefined();
            expect(
                spacingOverlayUtils.parseClass('max-md:p-4'),
            ).toBeUndefined();
            window.innerWidth = width;
        });

        it('measures the application column, not the window, for an element inside it', () => {
            const column = document.createElement('div');
            column.className = '@container/app';
            const child = document.createElement('div');
            column.append(child);
            document.body.append(column);
            jest.spyOn(column, 'clientWidth', 'get').mockReturnValue(700);
            const width = window.innerWidth;
            window.innerWidth = 1400;
            expect(spacingOverlayUtils.isBreakpointActive('md', child)).toBe(
                false,
            );
            expect(
                spacingOverlayUtils.isBreakpointActive('max-md', child),
            ).toBe(true);
            expect(
                spacingOverlayUtils.isBreakpointActive('screen-md', child),
            ).toBe(true);
            expect(spacingOverlayUtils.isBreakpointActive('md', column)).toBe(
                true,
            );
            window.innerWidth = width;
            column.remove();
        });

        it('ignores classes that are not spacing', () => {
            expect(
                spacingOverlayUtils.parseClass('flex', isMd),
            ).toBeUndefined();
            expect(
                spacingOverlayUtils.parseClass('text-surface-primary', isMd),
            ).toBeUndefined();
            expect(
                spacingOverlayUtils.parseClass('-mt-2', isMd),
            ).toBeUndefined();
        });
    });

    describe('getEdgeRegions', () => {
        it('draws padding inside the border, one region per set side', () => {
            const spacing = spacingOverlayUtils.parseClass(
                'px-inset-item',
                isMd,
            );
            const regions = spacingOverlayUtils.getEdgeRegions(
                spacing!,
                rect(0, 0, 100, 50),
                style({
                    paddingLeft: '16px',
                    paddingRight: '16px',
                    borderLeftWidth: '1px',
                    borderRightWidth: '1px',
                    borderTopWidth: '1px',
                    borderBottomWidth: '1px',
                }),
            );

            expect(regions.map(({ rect: value, px }) => [value, px])).toEqual([
                [rect(1, 1, 16, 48), 16],
                [rect(83, 1, 16, 48), 16],
            ]);
        });

        it('draws margin outside the element and skips a zero side', () => {
            const spacing = spacingOverlayUtils.parseClass('my-4', isMd);
            const regions = spacingOverlayUtils.getEdgeRegions(
                spacing!,
                rect(10, 100, 200, 40),
                style({ marginTop: '16px', marginBottom: '0px' }),
            );

            expect(regions).toHaveLength(1);
            expect(regions[0].rect).toEqual(rect(10, 84, 200, 16));
            expect(regions[0].kind).toEqual('margin');
        });
    });

    describe('getGapRegions', () => {
        const gap = spacingOverlayUtils.parseClass('gap-4', isMd)!;
        const columnGap = spacingOverlayUtils.parseClass('gap-x-4', isMd)!;

        it('draws column gaps between neighbours of one row', () => {
            const regions = spacingOverlayUtils.getGapRegions(
                gap,
                rect(0, 0, 232, 20),
                [rect(0, 0, 100, 20), rect(116, 0, 100, 20)],
            );

            expect(regions).toEqual([
                expect.objectContaining({ rect: rect(100, 0, 16, 20), px: 16 }),
            ]);
        });

        it('draws one row gap across the container between wrapped lines', () => {
            const regions = spacingOverlayUtils.getGapRegions(
                gap,
                rect(0, 0, 216, 60),
                [
                    rect(0, 0, 100, 20),
                    rect(116, 0, 100, 24),
                    rect(0, 40, 100, 20),
                ],
            );

            expect(regions.map(({ rect: value }) => value)).toEqual([
                rect(100, 0, 16, 24),
                rect(0, 24, 216, 16),
            ]);
        });

        it('follows the visual order, not the document order', () => {
            const regions = spacingOverlayUtils.getGapRegions(
                gap,
                rect(0, 0, 232, 20),
                [rect(116, 0, 100, 20), rect(0, 0, 100, 20)],
            );

            expect(regions).toEqual([
                expect.objectContaining({ rect: rect(100, 0, 16, 20), px: 16 }),
            ]);
        });

        it('draws a gap at its own size, not the free space a justify-between row leaves', () => {
            const regions = spacingOverlayUtils.getGapRegions(
                gap,
                rect(0, 0, 1000, 20),
                [rect(0, 0, 100, 20), rect(900, 0, 100, 20)],
                { column: 16, row: 16 },
            );

            expect(regions).toEqual([
                expect.objectContaining({ rect: rect(100, 0, 16, 20), px: 16 }),
            ]);
        });

        it('draws the row gap between two items stacked beside one that spans both rows', () => {
            const regions = spacingOverlayUtils.getGapRegions(
                gap,
                rect(0, 0, 216, 100),
                [
                    rect(0, 0, 100, 100),
                    rect(116, 0, 100, 40),
                    rect(116, 56, 100, 44),
                ],
            );

            expect(regions.map(({ rect: value }) => value)).toContainEqual(
                rect(116, 40, 100, 16),
            );
        });

        it('draws row gaps of a vertical stack, and only the axis the class sets', () => {
            const children = [rect(0, 0, 100, 20), rect(0, 28, 100, 20)];

            expect(
                spacingOverlayUtils
                    .getGapRegions(gap, rect(0, 0, 100, 48), children)
                    .map(({ rect: value, px }) => [value, px]),
            ).toEqual([[rect(0, 20, 100, 8), 8]]);
            expect(
                spacingOverlayUtils.getGapRegions(
                    columnGap,
                    rect(0, 0, 100, 48),
                    children,
                ),
            ).toEqual([]);
        });
    });

    describe('getLabel', () => {
        it('names the step while the model preview is on, today’s token otherwise', () => {
            const { source } = spacingOverlayUtils.parseClass(
                'px-inset-item',
                isMd,
            )!;

            expect(spacingOverlayUtils.getLabel(source, true)).toEqual(
                'inset-lg',
            );
            expect(spacingOverlayUtils.getLabel(source, false)).toEqual(
                'inset-item',
            );
        });
    });

    describe('scanDocument', () => {
        it('names a side by the class the stylesheet applies, not the later one in the class list', () => {
            const element = document.createElement('div');
            element.className = 'px-2 p-4';
            element.style.padding = '16px 8px';
            element.getBoundingClientRect = () =>
                ({ x: 0, y: 0, width: 200, height: 100 }) as DOMRect;
            document.body.append(element);

            const { regions } = spacingOverlayUtils.scanDocument(document.body);
            const left = regions.find(
                ({ rect: value }) => value.x === 0 && value.width === 8,
            );
            const top = regions.find(
                ({ rect: value }) => value.y === 0 && value.height === 16,
            );

            expect(left?.source.token).toEqual('px-2');
            expect(top?.source.token).toEqual('p-4');
            element.remove();
        });
    });
});
