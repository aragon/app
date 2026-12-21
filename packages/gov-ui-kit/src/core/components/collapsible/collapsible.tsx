import classNames from 'classnames';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRandomId } from '../../hooks';
import { Button } from '../button';
import { Icon, IconType } from '../icon';
import type { ICollapsibleProps } from './collapsible.api';
import {
    collapsibleDefaultLineHeight,
    computeContentOverflow,
    computeElementLineHeight,
    computeOverlayHeightByRatio,
    computeOverlayHeightPx,
    measureElementHeights,
    calculateCollapsedHeight as utilsCalculateCollapsedHeight,
} from './collapsibleUtils';

/**
 * Collapsible component that can wrap any content and visually collapse it for space-saving purposes.
 *
 * Usage notes:
 *
 * - The expand/collapse trigger is rendered only when measured content is taller than the collapsed height
 *   (`collapsedPixels` or the calculated `collapsedLines` height); content that fits has no trigger.
 * - With `showOverlay`, the gradient is shown only while overflowing content is closed, and the overlay-mode
 *   trigger is a tertiary `Button`; without it, the trigger is a native button.
 *
 * @param props - The component props
 * @param props.collapsedLines - Number of text lines to show while collapsed (default: 3)
 * @param props.collapsedPixels - Exact pixel height for the collapsible container that will override collapsedLines prop if defined
 * @param props.overlayLines - Number of text lines used for the gradient overlay height when collapsed (default: 2)
 * @param props.isOpen - Controlled state of the collapsible container (default: false)
 * @param props.defaultOpen - Default state of the collapsible container (default: false)
 * @param props.buttonLabelClosed - The label to display on the trigger button when the collapsible container is closed
 * @param props.buttonLabelOpened - The label to display on the trigger button when the collapsible container is open
 * @param props.showOverlay - Show overlay when the collapsible container is open (default: false)
 * @param props.onToggle - Callback function that is called when the collapsible container is toggled
 * @param props.children - The content to be collapsible
 * @returns The rendered Collapsible component
 */
export const Collapsible: React.FC<ICollapsibleProps> = (props) => {
    const {
        collapsedLines = 3,
        collapsedPixels,
        overlayLines = 2,
        isOpen: isOpenProp,
        defaultOpen = false,
        buttonLabelOpened,
        buttonLabelClosed,
        showOverlay = false,
        className,
        onToggle,
        children,
        ...otherProps
    } = props;

    const [isOpenState, setIsOpenState] = useState(defaultOpen);
    const [isOverflowing, setIsOverflowing] = useState(false);
    const [maxHeightPx, setMaxHeightPx] = useState(0);
    const [lineHeightPx, setLineHeightPx] = useState<number>(collapsibleDefaultLineHeight);
    const [overlayHeightPx, setOverlayHeightPx] = useState<number>(0);

    const isOpen = isOpenProp ?? isOpenState;
    const contentRef = useRef<HTMLDivElement>(null);
    const contentId = useRandomId();

    const getLineHeight: () => number = useCallback(
        () => computeElementLineHeight(contentRef.current, collapsibleDefaultLineHeight),
        [],
    );

    const recalcMeasurements: () => void = useCallback(() => {
        const content = contentRef.current;
        if (!content) {
            return;
        }

        const lh = getLineHeight();
        setLineHeightPx(lh);

        // Compute requested collapsed height for open-state maxHeight and overflow comparisons
        const collapsedHeight = utilsCalculateCollapsedHeight(collapsedLines, lh, collapsedPixels);

        // Measure actual DOM heights with current state (clamped or not)
        const { clampedClientHeight: clampedH, fullHeight } = measureElementHeights(content);

        // Overflow: compare full height to requested collapsed height
        const overflowing = computeContentOverflow(fullHeight, collapsedHeight);
        setIsOverflowing(overflowing);
        setMaxHeightPx(overflowing ? fullHeight : collapsedHeight);

        // Overlay height by ratio of actual clamped height to requested overlayLines
        const overlayHeightByRatio = computeOverlayHeightByRatio({
            collapsedLines,
            overlayLines,
            clampedClientHeight: clampedH,
        });

        // Fallback to legacy computation if ratio returns 0 but overlay should show
        const legacyOverlayFallback = computeOverlayHeightPx({
            showOverlay,
            isOpen,
            collapsedLines,
            overlayLines,
            lineHeight: lh,
            collapsedHeight,
        });

        const finalOverlayHeight = !showOverlay || isOpen ? 0 : overlayHeightByRatio || legacyOverlayFallback;
        setOverlayHeightPx(finalOverlayHeight);
    }, [collapsedLines, collapsedPixels, overlayLines, showOverlay, isOpen, getLineHeight]);

    const toggle: () => void = useCallback(() => {
        setIsOpenState(!isOpen);
        onToggle?.(!isOpen);
    }, [isOpen, onToggle]);

    useEffect(() => {
        const content = contentRef.current;
        if (!content) {
            return;
        }

        const observer = new ResizeObserver(() => recalcMeasurements());
        observer.observe(content);
        recalcMeasurements();

        if (typeof window !== 'undefined') {
            window.addEventListener('resize', recalcMeasurements);
        }

        return () => {
            observer.disconnect();
            if (typeof window !== 'undefined') {
                window.removeEventListener('resize', recalcMeasurements);
            }
        };
    }, [recalcMeasurements]);

    const collapsedHeightComputed = utilsCalculateCollapsedHeight(collapsedLines, lineHeightPx, collapsedPixels);

    // Uses pixel-based max-height with overlay to handle rich-text content correctly.
    // line-clamp counts block elements, not visual lines, causing incorrect heights.
    const useLineClamp = collapsedPixels == null && !showOverlay;
    const collapsedClampStyle: React.CSSProperties =
        !isOpen && useLineClamp
            ? {
                  display: '-webkit-box',
                  WebkitLineClamp: collapsedLines,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
              }
            : {};

    const overlayClassName = classNames(
        'pointer-events-none absolute bottom-0 left-0 z-[var(--guk-collapsible-overlay-z-index)] w-full',
    );

    const triggerClassName = classNames(
        { 'mt-0': showOverlay && !isOpen },
        // Inline (no overlay) the trigger reads as the next line of the text, 4 under it; under opened content with an
        // overlay it is a control of its own, a group apart (16).
        { 'mt-group': showOverlay && isOpen },
        { 'mt-tight': !showOverlay && isOverflowing },
    );

    return (
        <div className={classNames('relative', { 'bg-surface-primary': showOverlay }, className)} {...otherProps}>
            <div
                className="relative overflow-hidden transition-all"
                data-testid="collapsible-content"
                id={contentId}
                ref={contentRef}
                style={{
                    ...(isOpen
                        ? { maxHeight: maxHeightPx }
                        : useLineClamp
                          ? {}
                          : { maxHeight: collapsedHeightComputed }),
                    ...collapsedClampStyle,
                }}
            >
                {children}
                {isOverflowing && !isOpen && showOverlay && (
                    <div
                        className={classNames(
                            overlayClassName,
                            'bg-linear-to-t from-(--guk-gradient-surface-secondary) via-(--guk-gradient-surface-secondary)/70 to-(--guk-gradient-surface-secondary-transparent)',
                        )}
                        data-testid="collapsible-overlay"
                        style={{ height: overlayHeightPx }}
                    />
                )}
            </div>
            {isOverflowing && (
                <div className={triggerClassName}>
                    {showOverlay ? (
                        <Button
                            aria-controls={contentId}
                            aria-expanded={isOpen}
                            className="relative z-1"
                            iconRight={isOpen ? IconType.CHEVRON_UP : IconType.CHEVRON_DOWN}
                            onClick={toggle}
                            size="md"
                            variant="tertiary"
                        >
                            {isOpen ? buttonLabelOpened : buttonLabelClosed}
                        </Button>
                    ) : (
                        <button
                            aria-controls={contentId}
                            aria-expanded={isOpen}
                            className="group flex cursor-pointer items-center text-link-default hover:text-link-hover-action active:text-link-active-action"
                            onClick={toggle}
                            type="button"
                        >
                            {isOpen ? buttonLabelOpened : buttonLabelClosed}
                            <Icon
                                className="ml-tight--fixed-8 icon-accent-default group-hover:icon-accent-hover-action group-active:icon-accent-active-action"
                                icon={isOpen ? IconType.CHEVRON_UP : IconType.CHEVRON_DOWN}
                                size="sm"
                            />
                        </button>
                    )}
                </div>
            )}
        </div>
    );
};
