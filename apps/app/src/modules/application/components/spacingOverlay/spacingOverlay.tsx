'use client';

import classNames from 'classnames';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDebugContext } from '@/shared/components/debugProvider';
import {
    spacingOverlayControlName,
    storeSpacingOverlayValue,
} from '../../hooks/useSpacingOverlay';
import {
    type ISpacingRegion,
    type ISpacingScan,
    type SpacingFamily,
    spacingOverlayUtils,
} from '../../utils/spacingOverlayUtils';
import { spacingStepUtils } from '../../utils/spacingStepUtils';

const familyOrder: SpacingFamily[] = [
    'layout',
    'gap',
    'inset',
    'component',
    'raw',
];

const familyNames: Record<SpacingFamily, string> = {
    gap: 'gap',
    inset: 'inset',
    layout: 'layout',
    component: 'control size',
    raw: 'no token',
};

// Diagonal stripes tell a margin from a padding of the same colour.
const marginStripes =
    'repeating-linear-gradient(45deg, transparent 0 4px, rgb(255 255 255 / 0.6) 4px 6px)';

const emptyScan: ISpacingScan = { regions: [], usage: [] };

// Below the debug panel (z-50), so the open panel covers the overlay, its bar and its tooltip.
const overlayLayer = 45;

interface IHover {
    x: number;
    y: number;
    region: ISpacingRegion;
}

const isModelPreviewOn = () => spacingStepUtils.isPreviewActive();

const intersectsViewport = ({ rect }: ISpacingRegion) =>
    rect.x + rect.width > 0 &&
    rect.y + rect.height > 0 &&
    rect.x < window.innerWidth &&
    rect.y < window.innerHeight;

/**
 * Paints every padding, margin and gap of the page that a spacing class sets, coloured by family (gap, inset, layout,
 * control size, no token) and shaded by step, with a bar of the tokens in use: clicking one shows only its spaces,
 * hovering a space names it. Mounted by the debug panel only while "Show spacing" is on.
 */
export const SpacingOverlay: React.FC = () => {
    const [scan, setScan] = useState<ISpacingScan>(emptyScan);
    const [isModelPreview, setIsModelPreview] = useState(isModelPreviewOn);
    const [isolated, setIsolated] = useState<string>();
    const [hover, setHover] = useState<IHover>();
    const { updateValue } = useDebugContext();

    const switchOff = () => {
        storeSpacingOverlayValue(false);
        updateValue(spacingOverlayControlName, false);
    };

    useEffect(() => {
        let frame: number | undefined;
        const schedule = () => {
            if (frame != null) {
                return;
            }

            frame = window.requestAnimationFrame(() => {
                frame = undefined;
                setScan(spacingOverlayUtils.scanDocument());
                setIsModelPreview(isModelPreviewOn());
            });
        };

        // Content that loads, opens or changes class, and the spacing preview switching, all move the spaces.
        const observer = new MutationObserver((mutations) => {
            const isOwnChange = mutations.every(
                ({ target }) =>
                    target instanceof Element &&
                    target.closest('[data-debug-panel]') != null,
            );
            if (!isOwnChange) {
                schedule();
            }
        });

        schedule();
        observer.observe(document.documentElement, {
            subtree: true,
            childList: true,
            attributes: true,
            // The type and colour previews change sizes too.
            attributeFilter: [
                'class',
                'style',
                'data-spacing',
                'data-typography',
                'data-theme',
                'open',
            ],
        });
        window.addEventListener('scroll', schedule, true);
        window.addEventListener('resize', schedule);
        // A web font that finishes loading changes the size of its text.
        document.fonts?.addEventListener('loadingdone', schedule);

        return () => {
            observer.disconnect();
            window.removeEventListener('scroll', schedule, true);
            window.removeEventListener('resize', schedule);
            document.fonts?.removeEventListener('loadingdone', schedule);
            if (frame != null) {
                window.cancelAnimationFrame(frame);
            }
        };
    }, []);

    const labelOf = (region: Pick<ISpacingRegion, 'source'>) =>
        spacingOverlayUtils.getLabel(region.source, isModelPreview);

    const visibleRegions = useMemo(
        () =>
            scan.regions.filter(
                (region) =>
                    intersectsViewport(region) &&
                    (isolated == null ||
                        spacingOverlayUtils.getLabel(
                            region.source,
                            isModelPreview,
                        ) === isolated),
            ),
        [scan, isolated, isModelPreview],
    );

    // One chip per name in use, summed over the tokens that share it (several today's names map to one step).
    const chips = useMemo(() => {
        const byLabel = new Map<
            string,
            { label: string; count: number; source: ISpacingRegion['source'] }
        >();
        for (const { source, count } of scan.usage) {
            const label = spacingOverlayUtils.getLabel(source, isModelPreview);
            const chip = byLabel.get(label);
            if (chip == null) {
                byLabel.set(label, { label, count, source });
            } else {
                chip.count += count;
            }
        }

        return [...byLabel.values()].toSorted(
            (left, right) =>
                familyOrder.indexOf(left.source.family) -
                    familyOrder.indexOf(right.source.family) ||
                left.source.level - right.source.level ||
                left.label.localeCompare(right.label),
        );
    }, [scan, isModelPreview]);

    useEffect(() => {
        const handlePointerMove = (event: PointerEvent) => {
            const { clientX: x, clientY: y } = event;
            const hits = visibleRegions.filter(
                ({ rect }) =>
                    x >= rect.x &&
                    x <= rect.x + rect.width &&
                    y >= rect.y &&
                    y <= rect.y + rect.height,
            );
            const region = hits.toSorted(
                (left, right) =>
                    left.rect.width * left.rect.height -
                    right.rect.width * right.rect.height,
            )[0];

            setHover(region == null ? undefined : { x, y, region });
        };

        window.addEventListener('pointermove', handlePointerMove);

        return () =>
            window.removeEventListener('pointermove', handlePointerMove);
    }, [visibleRegions]);

    const describe = ({ source, kind, px }: ISpacingRegion) => {
        const label = labelOf({ source });
        const today =
            label === source.token ? undefined : `today: ${source.token}`;

        return {
            title: `${label} · ${Math.round(px * 10) / 10}px`,
            detail: [kind, familyNames[source.family], today]
                .filter((part) => part != null)
                .join(' · '),
        };
    };

    const hoverText = hover == null ? undefined : describe(hover.region);

    return createPortal(
        <>
            <div
                aria-hidden="true"
                className="pointer-events-none fixed inset-0"
                data-debug-panel=""
                style={{ zIndex: overlayLayer }}
            >
                {visibleRegions.map((region, index) => (
                    <div
                        // biome-ignore lint/suspicious/noArrayIndexKey: regions have no identity across scans
                        key={index}
                        style={{
                            position: 'absolute',
                            left: region.rect.x,
                            top: region.rect.y,
                            width: region.rect.width,
                            height: region.rect.height,
                            backgroundColor: spacingOverlayUtils.getColour(
                                region.source,
                            ),
                            backgroundImage:
                                region.kind === 'margin'
                                    ? marginStripes
                                    : undefined,
                        }}
                    />
                ))}
            </div>

            {hover != null && hoverText != null && (
                <div
                    className="pointer-events-none fixed flex flex-col rounded-lg border border-surface-secondary bg-surface-primary px-inset-tight py-inset-tight shadow-overlay"
                    data-debug-panel=""
                    role="tooltip"
                    style={{
                        left: hover.x + 12,
                        top: hover.y + 12,
                        zIndex: overlayLayer + 2,
                    }}
                >
                    <span className="type-caption type-mono type-strong text-surface-primary">
                        {hoverText.title}
                    </span>
                    <span className="type-caption text-surface-secondary">
                        {hoverText.detail}
                    </span>
                </div>
            )}

            <nav
                aria-label="Spacing tokens on this page"
                className="fixed bottom-4 left-1/2 flex max-w-[calc(100vw-8rem)] -translate-x-1/2 items-center gap-tight overflow-x-auto rounded-full border border-surface-secondary bg-surface-primary px-inset-tight py-inset-tight shadow-overlay"
                data-debug-panel=""
                style={{ zIndex: overlayLayer + 1 }}
            >
                <button
                    aria-pressed={isolated == null}
                    className={classNames(
                        'shrink-0 cursor-pointer rounded-full px-inset-tight type-caption',
                        isolated == null
                            ? 'bg-surface-tertiary text-surface-primary'
                            : 'text-surface-secondary',
                    )}
                    onClick={() => setIsolated(undefined)}
                    type="button"
                >
                    All
                </button>
                {chips.map(({ label, count, source }) => (
                    <button
                        aria-pressed={isolated === label}
                        className={classNames(
                            'flex shrink-0 cursor-pointer items-center gap-tight rounded-full px-inset-tight type-caption',
                            isolated === label
                                ? 'bg-surface-tertiary text-surface-primary'
                                : 'text-surface-secondary',
                        )}
                        key={label}
                        onClick={() =>
                            setIsolated((current) =>
                                current === label ? undefined : label,
                            )
                        }
                        title={familyNames[source.family]}
                        type="button"
                    >
                        <span
                            aria-hidden="true"
                            className="size-3 rounded-sm"
                            style={{
                                backgroundColor: spacingOverlayUtils.getColour(
                                    source,
                                    2,
                                ),
                            }}
                        />
                        <span className="type-mono">{label}</span>
                        <span className="text-surface-tertiary type-numeric">
                            {count}
                        </span>
                    </button>
                ))}
                <button
                    aria-label="Hide spacing"
                    className="shrink-0 cursor-pointer rounded-full px-inset-tight type-caption text-surface-secondary"
                    onClick={switchOff}
                    title="Hide spacing (also in the debug panel)"
                    type="button"
                >
                    ✕
                </button>
            </nav>
        </>,
        document.body,
    );
};
