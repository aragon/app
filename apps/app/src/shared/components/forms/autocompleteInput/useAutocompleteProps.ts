import { mergeRefs } from '@aragon/gov-ui-kit';
import {
    autoUpdate,
    flip,
    type SizeOptions,
    size,
    useDismiss,
    useFloating,
    useInteractions,
    useListNavigation,
    useRole,
} from '@floating-ui/react';
import {
    type ComponentProps,
    type ForwardedRef,
    type HTMLProps,
    type MouseEvent,
    useRef,
} from 'react';

export interface IUseAutocompletePropsParams {
    /**
     * Defines if the autocomplete menu is open or not.
     */
    isOpen?: boolean;
    /**
     * Callback called on autocomplete menu open or close.
     */
    onOpenChange: (open: boolean) => void;
    /**
     * Current active index.
     */
    activeIndex: number | null;
    /**
     * Callback to updated the current active index.
     */
    setActiveIndex: (index: number | null) => void;
    /**
     * Ref for the autocomplete input.
     */
    inputRef?: ForwardedRef<HTMLInputElement>;
    /**
     * Keeps the menu under the input, never flipped above it when there is no room below.
     * @default false
     */
    keepMenuBelow?: boolean;
}

// Virtual padding applied to the autocomplete menu to flip it when needed.
const menuVirtualPadding = 10;

// Height a menu kept below its input keeps at least, so a few items still show when the input is near the edge.
const minMenuHeight = 128;

export const useAutocompleteProps = (params: IUseAutocompletePropsParams) => {
    const {
        isOpen,
        onOpenChange,
        activeIndex,
        setActiveIndex,
        inputRef,
        keepMenuBelow = false,
    } = params;

    const listRef = useRef<Array<HTMLElement | null>>([]);

    const updateFloatingStyle: SizeOptions['apply'] = (state) => {
        const { elements, availableHeight } = state;
        const inputWrapperWidth =
            (
                elements.reference as Element
            ).parentElement?.offsetWidth.toString() ?? '0';
        Object.assign(elements.floating.style, {
            width: `${inputWrapperWidth}px`,
            // A menu that cannot flip fits the space left below the input, so its list scrolls instead of overflowing.
            maxHeight: keepMenuBelow
                ? `${Math.max(availableHeight, minMenuHeight).toString()}px`
                : '',
        });
    };

    const { refs, floatingStyles, context } = useFloating<HTMLInputElement>({
        whileElementsMounted: autoUpdate,
        open: isOpen,
        onOpenChange,
        placement: 'bottom',
        middleware: [
            // Update menu placement to keep it in view
            ...(keepMenuBelow ? [] : [flip({ padding: menuVirtualPadding })]),
            size({ apply: updateFloatingStyle }), // Match menu width with reference item width
        ],
    });

    const role = useRole(context, { role: 'listbox' });
    const dismiss = useDismiss(context);

    const listNavParams = {
        listRef,
        activeIndex,
        onNavigate: setActiveIndex,
        virtual: true,
        loop: true,
    };
    const listNav = useListNavigation(context, listNavParams);

    const { getReferenceProps, getFloatingProps, getItemProps } =
        useInteractions([role, dismiss, listNav]);

    // Keeps the focus in the input on a press outside the items (scrollbar, group header, footer).
    const keepInputFocus = (event: MouseEvent<HTMLElement>) => {
        if (!(event.target as Element).closest('[role="option"]')) {
            event.preventDefault();
        }
    };

    const floatingMenuProps = getFloatingProps({
        ref: refs.setFloating,
        style: floatingStyles,
        onMouseDown: keepInputFocus,
    });

    const combinedInputRefs = mergeRefs([refs.setReference, inputRef]);
    const inputProps: ComponentProps<'input'> = getReferenceProps({
        ref: combinedInputRefs,
    });

    const getMenuItemProps = (
        itemIndex: number,
        props: HTMLProps<HTMLElement>,
    ) => {
        const updateListRef = (node: HTMLElement | null) => {
            listRef.current[itemIndex] = node;
        };

        return getItemProps({ ref: updateListRef, ...props });
    };

    return { inputProps, floatingMenuProps, getMenuItemProps, context };
};
