import { type KeyboardEvent, type MouseEvent, type RefObject, useEffect, useId, useLayoutEffect, useRef } from 'react';

export interface IUseListboxParams {
    /**
     * Whether the list shows.
     */
    isOpen: boolean;
    /**
     * Number of items in the list.
     */
    itemCount: number;
    /**
     * Index of the active item, -1 for none.
     */
    activeIndex: number;
    /**
     * Called with the item to make active, as the arrow keys or the pointer move to it.
     */
    onNavigate: (index: number) => void;
    /**
     * Called to open the list (Arrow down) or close it (Escape).
     */
    onOpenChange: (isOpen: boolean) => void;
    /**
     * The field that controls the list.
     */
    inputRef: RefObject<HTMLElement | null>;
    /**
     * Moves from the last item to the first and back, instead of stopping at the ends.
     * @default false
     */
    loop?: boolean;
    /**
     * Id of an item, for `aria-activedescendant`. Defaults to an id made from the id of the list.
     */
    getItemId?: (index: number) => string;
}

// A press on an item keeps the focus in the field.
const keepFocus = (event: MouseEvent) => event.preventDefault();

/**
 * The item the arrow keys move to from the active one (-1 for none): the first one going down, the last one going up
 * with `loop`, else the first one.
 */
export const getNextListboxIndex = (
    activeIndex: number,
    direction: 'down' | 'up',
    itemCount: number,
    loop = false,
): number => {
    const lastIndex = Math.max(itemCount - 1, 0);

    if (activeIndex < 0) {
        return direction === 'up' && loop ? lastIndex : 0;
    }

    if (direction === 'down') {
        return activeIndex >= lastIndex ? (loop ? 0 : lastIndex) : activeIndex + 1;
    }

    return activeIndex <= 0 ? (loop ? lastIndex : 0) : activeIndex - 1;
};

/**
 * A text field that controls a list of options: the field keeps the focus and announces the active option
 * (`aria-activedescendant`). The caller owns the open state, the active index and what an item does; the hook gives
 * the ARIA props, the arrow keys, Escape and keeping the active item in view. Render the list with `ListboxMenu`.
 */
export const useListbox = (params: IUseListboxParams) => {
    const { isOpen, itemCount, activeIndex, onNavigate, onOpenChange, inputRef, loop = false, getItemId } = params;

    const listId = useId();
    const listRef = useRef<HTMLDivElement>(null);
    const itemId = (index: number) => getItemId?.(index) ?? `${listId}-item-${index.toString()}`;

    // Arrow down opens the list and moves down, Arrow up moves up. Keys that compose a character (an input method)
    // are not commands.
    const handleKeyDown = (event: KeyboardEvent) => {
        if (event.defaultPrevented || event.nativeEvent.isComposing) {
            return;
        }

        if (event.key === 'ArrowDown') {
            event.preventDefault();
            onOpenChange(true);
            onNavigate(getNextListboxIndex(activeIndex, 'down', itemCount, loop));
        } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            onNavigate(getNextListboxIndex(activeIndex, 'up', itemCount, loop));
        }
    };

    // Escape with the list open closes the list only. It is caught on the window, before a dialog around the field
    // hears it on the document and closes itself.
    const onOpenChangeRef = useRef(onOpenChange);
    onOpenChangeRef.current = onOpenChange;

    useEffect(() => {
        if (!isOpen) {
            return;
        }

        const handleEscape = (event: globalThis.KeyboardEvent) => {
            if (event.key === 'Escape' && event.target === inputRef.current) {
                event.stopPropagation();
                event.preventDefault();
                onOpenChangeRef.current(false);
            }
        };

        window.addEventListener('keydown', handleEscape, { capture: true });

        return () => window.removeEventListener('keydown', handleEscape, { capture: true });
    }, [isOpen, inputRef]);

    // Keeps the active item in view as the keys move through the list.
    // biome-ignore lint/correctness/useExhaustiveDependencies: the active item is read from the DOM when it changes.
    useLayoutEffect(() => {
        const item = listRef.current?.querySelector('[aria-selected="true"]');
        item?.scrollIntoView?.({ block: 'nearest' });
    }, [activeIndex, isOpen]);

    const comboboxProps = {
        role: 'combobox',
        'aria-autocomplete': 'list' as const,
        'aria-expanded': isOpen,
        'aria-controls': isOpen ? listId : undefined,
        'aria-activedescendant': isOpen && activeIndex >= 0 ? itemId(activeIndex) : undefined,
    };

    // The list: render it with `role="listbox"`.
    const listboxProps = { id: listId, ref: listRef };

    // An item: render it with `role="option"`. The pointer makes it active, and a press keeps the focus in the field.
    const getItemProps = (index: number) => ({
        id: itemId(index),
        'aria-selected': index === activeIndex,
        tabIndex: -1,
        onMouseEnter: () => onNavigate(index),
        onMouseDown: keepFocus,
    });

    return { comboboxProps, listboxProps, getItemProps, handleKeyDown };
};
