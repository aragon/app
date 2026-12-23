import classNames from 'classnames';
import {
    type MouseEvent as ReactMouseEvent,
    type ReactNode,
    type PointerEvent as ReactPointerEvent,
    useCallback,
    useEffect,
    useRef,
    useState,
} from 'react';
import { Tooltip } from '../tooltip';

// The tooltip's own look is dark and tight; the popover takes the card of the dropdown instead, its arrow included. It
// is as wide as its full value with the buttons beside it (see `PopoverLayout`), capped by the room on screen, where the
// value scrolls.
const popoverClassName = classNames(
    // Wider than a plain tooltip (20rem): a full address or a 66-character hash with its copy and explorer buttons fits
    // on one line, and wraps only where the screen is narrower. Inter's digits differ in width, so the cap fits a hash
    // of only its widest digit.
    'w-max !max-w-[min(47rem,var(--radix-tooltip-content-available-width))] !items-stretch !rounded-surface border border-surface-default !bg-surface-primary !p-inset-tight--fixed-8 !type-body-compact--unstepped',
    '!break-normal !text-surface-primary !shadow-overlay [&>span>svg]:fill-(--guk-bg-surface-primary)',
);

// A dotted underline tells that the text opens a popover. It takes the colour of the text (a linked address too), soft
// at rest and full on hover and focus.
const triggerClassName =
    'underline decoration-current/40 decoration-dotted decoration-2 underline-offset-4 hover:decoration-current focus-visible:decoration-current';

/**
 * The title of a popover: the name of the address, or what kind of value it is. A placeholder title (no name, or the
 * kind of value) is muted, so a name that reads the same never looks like it.
 */
export const PopoverTitle: React.FC<{ children: ReactNode; isPlaceholder?: boolean }> = ({
    children,
    isPlaceholder = false,
}) => (
    <bdi
        className={classNames(
            'min-w-0 type-title-item break-words',
            isPlaceholder ? 'text-surface-secondary' : 'text-surface-primary',
        )}
    >
        {children}
    </bdi>
);

// Adds nothing to the width of the popover: the block takes the width the full value sets, and its text wraps or
// truncates inside it.
const noIntrinsicWidth = '[contain:inline-size]';

/**
 * The inside of a popover: its header (avatar, title, source, edit button), a divider, then the other names and the full
 * value in its `ValueBox`. Without a header, the names and the value alone. The divider is as wide as the content, with
 * 16px above and below it. The popover is as wide as the full value with its buttons: the header and the names never
 * widen it.
 */
export const PopoverLayout: React.FC<{ header?: ReactNode; names?: ReactNode; value: ReactNode }> = (props) => {
    const { header, names, value } = props;

    return (
        <>
            {header != null && (
                <>
                    <span
                        className={classNames(
                            'flex flex-col px-related--fixed-12 pt-related--fixed-12 pb-group',
                            noIntrinsicWidth,
                        )}
                    >
                        {header}
                    </span>
                    <hr className="mx-related--fixed-12 border-surface-default" />
                </>
            )}
            <span
                className={classNames(
                    'flex flex-col gap-related px-related--fixed-12 pb-related--fixed-12',
                    header == null ? 'pt-related--fixed-12' : 'pt-group',
                )}
            >
                {names != null && <span className={noIntrinsicWidth}>{names}</span>}
                {value}
            </span>
        </>
    );
};

export interface IValuePopoverProps {
    // The card, given the function that closes the popover for an action inside it.
    content: (close: () => void) => ReactNode;
    // A link label, or an interactive container around it: no focusable trigger, and the popover opens on hover only.
    isLink: boolean;
    hasInteractiveAncestor: boolean;
    // Accessible name of the trigger, when its text alone does not say what it shows.
    triggerName?: string;
    children: ReactNode;
}

/**
 * The popover of an address or a hash: opens on hover, keyboard focus and tap, on the light card of the kit's dropdown.
 */
export const ValuePopover: React.FC<IValuePopoverProps> = (props) => {
    const { content, isLink, hasInteractiveAncestor, triggerName, children } = props;

    // A link label and an interactive container both rule out a focusable trigger of our own.
    const usePassiveTrigger = isLink || hasInteractiveAncestor;

    const [isOpen, setIsOpen] = useState(false);
    const isPinnedRef = useRef(false);
    const triggerRef = useRef<HTMLElement | null>(null);

    const setTriggerRef = useCallback((element: HTMLElement | null) => {
        triggerRef.current = element;
    }, []);

    const close = useCallback(() => {
        isPinnedRef.current = false;
        setIsOpen(false);
    }, []);

    const handleOpenChange = useCallback((open: boolean) => {
        if (!open && isPinnedRef.current) {
            return;
        }

        setIsOpen(open);
    }, []);

    // Radix ignores touch pointers on its tooltip trigger, so tap-to-open is driven through the controlled open state.
    const handlePointerDown = (event: ReactPointerEvent<HTMLElement>) => {
        // A tap belongs to the link label or to the surrounding container, never to the popover. The tooltip already
        // refuses the open that the tap-induced focus asks for, so nothing has to be suppressed here.
        if (event.pointerType !== 'touch' || usePassiveTrigger) {
            return;
        }

        if (isPinnedRef.current) {
            close();
            return;
        }

        isPinnedRef.current = true;
        setIsOpen(true);
    };

    useEffect(() => {
        if (!isOpen) {
            return;
        }

        const handleOutsidePress = (event: PointerEvent) => {
            const target = event.target as Element;

            // The popover is drawn in a portal: a press inside it, on its copy button for example, is not outside.
            if (!triggerRef.current?.contains(target) && target.closest?.('[data-address-popover]') == null) {
                close();
            }
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                close();
            }
        };

        document.addEventListener('pointerdown', handleOutsidePress);
        document.addEventListener('keydown', handleKeyDown);

        return () => {
            document.removeEventListener('pointerdown', handleOutsidePress);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [isOpen, close]);

    // The popover is drawn in a portal, but React bubbles its events through the component tree: a click inside it
    // would reach the click handlers around the address (a list row, an accordion header). It stops here.
    const stopClick = (event: ReactMouseEvent) => event.stopPropagation();

    const popoverContent = (
        // biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/noNoninteractiveElementInteractions lint/a11y/useKeyWithClickEvents: not an interaction, it only keeps clicks inside the popover from bubbling out
        <span className="flex w-full min-w-0 flex-col text-left" data-address-popover={true} onClick={stopClick}>
            {content(close)}
        </span>
    );

    return (
        <Tooltip
            className={popoverClassName}
            content={popoverContent}
            hasArrow={false}
            onOpenChange={handleOpenChange}
            open={isOpen}
            triggerAsChild={true}
        >
            {/* No cursor of its own unless the label is a link: the browser default shows. A list row that is a link or
             * a button lifts the trigger above its overlay, so it can be hovered, and gives it the pointer. */}
            {usePassiveTrigger ? (
                <span
                    className={classNames(
                        'inline-flex min-w-0 items-center',
                        { 'cursor-pointer': isLink },
                        triggerClassName,
                    )}
                    data-address-trigger={true}
                    onPointerDown={handlePointerDown}
                    ref={setTriggerRef}
                >
                    {children}
                </span>
            ) : (
                <button
                    aria-label={triggerName}
                    className={classNames('inline-flex min-w-0 items-center text-left', triggerClassName)}
                    data-address-trigger={true}
                    onPointerDown={handlePointerDown}
                    ref={setTriggerRef}
                    type="button"
                >
                    {children}
                </button>
            )}
        </Tooltip>
    );
};
