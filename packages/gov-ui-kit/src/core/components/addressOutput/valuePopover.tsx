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
import { useCopy } from '../../hooks';
import { Button } from '../button';
import { Clipboard } from '../clipboard';
import { useGukCoreContext } from '../gukCoreProvider';
import { IconType } from '../icon';
import { Link } from '../link';
import { Tooltip } from '../tooltip';

// The tooltip's own look is dark and tight; the popover takes the card of the dropdown instead, its arrow included.
const popoverClassName = classNames(
    'w-102 !items-stretch !rounded-xl border border-surface-default !bg-surface-primary !p-inset-tight--fixed-8 !type-body-compact--unstepped',
    '!break-normal !text-surface-primary !shadow-surface-sm [&>span>svg]:fill-(--guk-bg-surface-primary)',
);

// A dotted underline tells that the text opens a popover.
const triggerClassName = 'underline decoration-(--guk-text-surface-placeholder) decoration-dotted underline-offset-2';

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
            'min-w-0 type-title-item--unstepped type-strong break-words',
            isPlaceholder ? 'text-surface-secondary' : 'text-surface-primary',
        )}
    >
        {children}
    </bdi>
);

const PopoverCopy: React.FC<{ value: string; label: string }> = ({ value, label }) => {
    const { isCopied, handleCopy } = useCopy();
    const { copy } = useGukCoreContext();
    const shownLabel = isCopied ? copy.addressOutput.copied : label;

    return (
        <Button
            aria-label={shownLabel}
            className="shrink-0"
            iconLeft={isCopied ? IconType.CHECKMARK : IconType.COPY}
            onClick={() => void handleCopy(value)}
            size="sm"
            title={shownLabel}
            variant="tertiary"
        />
    );
};

/**
 * The full value on one line, as it is, in 12px, with its copy button: it closes every popover. It never wraps; a
 * narrower screen scrolls it sideways. With `href`, the value links there, in a new tab (its explorer page).
 */
export const PopoverValue: React.FC<{ value: string; copyLabel: string; href?: string }> = ({
    value,
    copyLabel,
    href,
}) => (
    <span className="flex items-center gap-tight--fixed-6">
        <span
            // biome-ignore lint/plugin/noPrimitiveTypography: 12px at every width, added with the address book after the migration; no role assigned yet
            className="min-w-0 flex-1 overflow-x-auto rounded-lg bg-surface-secondary px-related--fixed-10 py-inset-tight--fixed-8 font-mono text-xs leading-normal whitespace-nowrap text-surface-secondary"
        >
            {href == null ? (
                value
            ) : (
                <a
                    className="rounded-sm text-link-default ring-accent-focus focus-ring hover:text-link-hover"
                    href={href}
                    rel="noopener noreferrer"
                    target="_blank"
                >
                    {value}
                </a>
            )}
        </span>
        <PopoverCopy label={copyLabel} value={value} />
    </span>
);

/**
 * The full value where the user signs: no popover, its copy button beside it, and the link it has anywhere else.
 */
export const FullValue: React.FC<{ value: string; href?: string; isExternal?: boolean }> = (props) => {
    const { value, href, isExternal = true } = props;
    const isLink = href != null && href.length > 0;
    const text = <span className="type-body-compact--component-note type-mono break-all">{value}</span>;

    return (
        <Clipboard copyValue={value} size="sm" variant={isLink ? 'avatar' : 'avatar-neutral'}>
            {isLink ? (
                // The full value is never cut where the user signs: the link's box and text wrap instead of truncating.
                <Link
                    className="min-w-0 whitespace-normal!"
                    href={href}
                    isExternal={isExternal}
                    textClassName="whitespace-normal!"
                >
                    {text}
                </Link>
            ) : (
                text
            )}
        </Clipboard>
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
        <span
            className="flex w-full min-w-0 flex-col gap-related text-left"
            data-address-popover={true}
            onClick={stopClick}
        >
            {content(close)}
        </span>
    );

    return (
        <Tooltip
            className={popoverClassName}
            content={popoverContent}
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
