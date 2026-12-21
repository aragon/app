import { autoUpdate, computePosition, flip, size } from '@floating-ui/dom';
import classNames from 'classnames';
import { type ComponentProps, type MouseEvent, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export type ListboxMenuPlacement = 'bottom' | 'top';

export interface IListboxMenuProps extends ComponentProps<'div'> {
    /**
     * The bordered box of the field: the menu hangs under it, as wide.
     */
    anchor: HTMLElement | null;
    /**
     * Flips the menu above the field when there is no room below.
     * @default false
     */
    canFlip?: boolean;
    /**
     * Fits the menu in the space left below the field, never shorter than this height in px, so its list scrolls
     * instead of overflowing. Without it the menu keeps its own height.
     */
    minHeight?: number;
    /**
     * Called with where the menu opens, above or below the field, and again whenever it moves.
     */
    onPlacementChange?: (placement: ListboxMenuPlacement) => void;
}

// Room kept from the edge of the window before the menu flips.
const flipPadding = 10;

// A press in the menu outside its items (a header, the footer, the scrollbar) keeps the focus in the field. An item
// decides for itself (`useListbox`'s `getItemProps`).
const keepFocus = (event: MouseEvent<HTMLElement>) => {
    if ((event.target as Element).closest('[role="option"]') == null) {
        event.preventDefault();
    }
};

/**
 * The menu of a `useListbox` field: hangs under the field, in a portal so a card that clips its content does not cut
 * it. Inside a dialog it mounts in the dialog itself: a click on it is then a click inside the dialog, which a dialog
 * would otherwise take as an outside click that closes it.
 */
export const ListboxMenu: React.FC<IListboxMenuProps> = (props) => {
    const { anchor, canFlip = false, minHeight, onPlacementChange, className, children, ...otherProps } = props;

    const menuRef = useRef<HTMLDivElement>(null);
    const [placement, setPlacement] = useState<ListboxMenuPlacement>('bottom');
    // None at first, so each mount reports where it opens, even where an earlier menu of the same field was.
    const placementRef = useRef<ListboxMenuPlacement | undefined>(undefined);
    const onPlacementChangeRef = useRef(onPlacementChange);
    onPlacementChangeRef.current = onPlacementChange;

    useLayoutEffect(() => {
        const menu = menuRef.current;

        if (anchor == null || menu == null) {
            return;
        }

        const place = () =>
            void computePosition(anchor, menu, {
                placement: 'bottom-start',
                strategy: 'fixed',
                middleware: [
                    ...(canFlip ? [flip({ padding: flipPadding })] : []),
                    size({
                        apply: ({ rects, availableHeight }) => {
                            menu.style.width = `${rects.reference.width.toString()}px`;
                            menu.style.maxHeight =
                                minHeight == null ? '' : `${Math.max(availableHeight, minHeight).toString()}px`;
                        },
                    }),
                ],
            }).then(({ x, y, placement: computed }) => {
                menu.style.left = `${x.toString()}px`;
                menu.style.top = `${y.toString()}px`;
                const side = computed.startsWith('top') ? 'top' : 'bottom';

                if (side !== placementRef.current) {
                    placementRef.current = side;
                    setPlacement(side);
                    onPlacementChangeRef.current?.(side);
                }
            });

        return autoUpdate(anchor, menu, place);
    }, [anchor, canFlip, minHeight]);

    const isBottom = placement === 'bottom';
    const menuClassName = classNames(
        // biome-ignore lint/plugin/noPrimitiveColors: no shadow role has the lg size
        'pointer-events-auto fixed z-[var(--guk-dropdown-container-content-z-index)] flex flex-col overflow-hidden border-x border-accent-active bg-surface-primary shadow-primary-lg',
        { 'rounded-b-control border-b': isBottom, 'rounded-t-control border-t': !isBottom },
        className,
    );

    const menu = (
        // biome-ignore lint/a11y/noStaticElementInteractions: the press is only kept from taking the focus.
        // biome-ignore lint/a11y/noNoninteractiveElementInteractions: the press is only kept from taking the focus.
        <div className={menuClassName} data-placement={placement} onMouseDown={keepFocus} ref={menuRef} {...otherProps}>
            {children}
        </div>
    );

    const container = anchor?.closest<HTMLElement>('[role="dialog"], [role="alertdialog"]') ?? document.body;

    return createPortal(menu, container);
};
