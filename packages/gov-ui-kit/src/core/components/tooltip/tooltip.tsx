import { Arrow, Content, Portal, Provider, Root, Trigger } from '@radix-ui/react-tooltip';
import classNames from 'classnames';
import type React from 'react';
import { type ReactNode, type PointerEvent as ReactPointerEvent, useRef, useState } from 'react';
import { getIsKeyboardModality } from './keyboardModality';

export type TooltipVariant = 'neutral' | 'info' | 'warning' | 'critical' | 'success';

export interface ITooltipProps {
    /**
     * Content of the tooltip
     */
    content: ReactNode;
    /**
     * Defines the variant of the tooltip
     * @default neutral
     */
    variant?: TooltipVariant;
    /**
     * The open state of the tooltip when it is initially rendered. Use when you do not need to control its open state.
     */
    defaultOpen?: boolean;
    /**
     * The controlled open state of the tooltip. Must be used in conjunction with `onOpenChange`.
     */
    open?: boolean;
    /**
     * Event handler called when the open state of the tooltip changes.
     */
    onOpenChange?: (open: boolean) => void;
    /**
     * The duration from when the mouse enters the trigger until the tooltip opens.
     * @default 300
     */
    delayDuration?: number;
    /**
     * When `true`, hovering the content will keep the tooltip open.
     */
    disableHoverableContent?: boolean;
    /**
     * Additional class names for the tooltip content.
     */
    className?: string;
    /**
     * Children elements to trigger the tooltip.
     */
    children?: ReactNode;
    /**
     * When `true`, the tooltip will use children button as a trigger, to avoid a button inside a button.
     */
    triggerAsChild?: boolean;
    /**
     * Whether the tooltip points at its trigger with an arrow. A card-like popover with a border and a shadow leaves it
     * out: the arrow would sit on the border line and outside the shadow.
     * @default true
     */
    hasArrow?: boolean;
}

const variantToArrowFill: Record<TooltipVariant, string> = {
    // biome-ignore lint/plugin/noPrimitiveColors: the critical tooltip has no background role
    critical: 'fill-critical-300',
    info: 'fill-(--guk-bg-info-solid-tooltip)',
    neutral: 'fill-(--guk-bg-surface-tertiary-inverse)',
    success: 'fill-(--guk-bg-success-solid-tooltip)',
    warning: 'fill-(--guk-bg-warning-solid-tooltip)',
};

const variantToContentClassName: Record<TooltipVariant, string> = {
    // biome-ignore lint/plugin/noPrimitiveColors: the critical tooltip has no background role
    critical: 'bg-critical-300 text-critical-secondary shadow-overlay-critical',
    info: 'bg-info-solid-tooltip text-info-secondary shadow-overlay-info',
    neutral: 'bg-surface-tertiary-inverse text-surface-inverse shadow-overlay',
    success: 'bg-success-solid-tooltip text-success-secondary shadow-overlay-success',
    warning: 'bg-warning-solid-tooltip text-warning-secondary shadow-overlay-warning',
};

export const Tooltip: React.FC<ITooltipProps> = (props) => {
    const {
        children,
        content,
        open,
        defaultOpen,
        delayDuration = 300,
        disableHoverableContent,
        variant = 'neutral',
        onOpenChange,
        className,
        triggerAsChild,
        hasArrow = true,
        ...otherProps
    } = props;

    const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen ?? false);
    const isControlled = open != null;
    const isOpen = isControlled ? open : uncontrolledOpen;

    const isPointerOverTriggerRef = useRef(false);

    // Radix ignores touch pointers when opening on hover, so the trigger only counts as hovered for mouse and pen.
    const handleTriggerPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
        if (event.pointerType === 'touch') {
            return;
        }

        isPointerOverTriggerRef.current = true;
    };

    const handleTriggerPointerLeave = () => {
        isPointerOverTriggerRef.current = false;
    };

    // Radix opens the tooltip on every focus, without telling a keyboard `Tab` apart from focus moved by script, so a
    // dialog autofocusing its first tabbable element opens the tooltip of whatever trigger it lands on. Radix's own
    // open is refused here rather than default-preventing the focus event: React shares one event object along the
    // whole propagation path, and every Radix primitive composes its handlers with `composeEventHandlers`, which
    // skips them once the event is default-prevented — a trigger passed through `triggerAsChild` would lose its own
    // focus handling. An open is honoured when the pointer is over the trigger, or when the last interaction was a
    // key press, which is the `:focus-visible` heuristic.
    const handleRootOpenChange = (nextOpen: boolean) => {
        if (nextOpen && !isPointerOverTriggerRef.current && !getIsKeyboardModality()) {
            return;
        }

        if (!isControlled) {
            setUncontrolledOpen(nextOpen);
        }

        onOpenChange?.(nextOpen);
    };

    return (
        <Provider>
            <Root
                delayDuration={delayDuration}
                disableHoverableContent={disableHoverableContent}
                onOpenChange={handleRootOpenChange}
                open={isOpen}
            >
                <Trigger
                    asChild={triggerAsChild}
                    onPointerLeave={handleTriggerPointerLeave}
                    onPointerMove={handleTriggerPointerMove}
                >
                    {children}
                </Trigger>
                <Portal>
                    <Content
                        className={classNames(
                            variantToContentClassName[variant],
                            'z-50 box-border flex min-h-6 max-w-[min(20rem,var(--radix-tooltip-content-available-width))] items-center rounded-tooltip px-inset-tight--fixed-8 py-inset-tight--fixed-6 type-tooltip text-pretty wrap-break-word whitespace-normal',
                            className,
                        )}
                        // Keeps 8px to the window edge, so a tooltip or popover never touches it but may reach past
                        // the main column; the available width it reports leaves that room on both sides, so on a phone
                        // it is the screen less 16px. Without an arrow, 4px keep it off its trigger.
                        collisionPadding={8}
                        sideOffset={hasArrow ? 0 : 4}
                        {...otherProps}
                    >
                        {content}
                        {hasArrow && <Arrow className={classNames(variantToArrowFill[variant], 'h-1 w-3')} />}
                    </Content>
                </Portal>
            </Root>
        </Provider>
    );
};
