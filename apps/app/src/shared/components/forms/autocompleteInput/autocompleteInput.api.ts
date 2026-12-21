import type { IconType, IInputTextProps } from '@aragon/gov-ui-kit';

export interface IAutocompleteInputGroup {
    /**
     * ID of the group.
     */
    id: string;
    /**
     * Name of the group.
     */
    name: string;
    /**
     * Address of the contract the group's actions call, shown beside the name.
     */
    address: string;
    /**
     * Array of data strings to be used for indexing the group. The group will be displayed on the result list when one
     * of the string matches the current input search value.
     */
    indexData?: string[];
}

export interface IAutocompleteInputItem<TMeta = undefined> {
    /**
     * ID of the item.
     */
    id: string;
    /**
     * Name of the item.
     */
    name: string;
    /**
     * Icon of the item.
     */
    icon: IconType;
    /**
     * Optional info to render on the right side of the item.
     */
    info?: string;
    /**
     * ID of the group the item belongs to.
     */
    groupId?: string;
    /**
     * Additional metadata of the item.
     */
    meta?: TMeta;
    /**
     * Hides the item from the autocomplete list when set to true.
     */
    hidden?: boolean;
    /**
     * Decides when the item shows, in place of the search: `() => true` shows it for every query, a test of the query
     * shows it only for the queries it fits, whatever the item's texts.
     */
    isVisible?: (query: string) => boolean;
    /**
     * Closes the menu when the item is selected, even with `keepOpenOnSelect`: for an item that opens something else,
     * such as a dialog or a file picker.
     */
    closesMenu?: boolean;
}

export interface IAutocompleteInputItemIndex extends IAutocompleteInputItem {
    /**
     * Index of the element inside the items array.
     */
    index: number;
}

export interface IAutocompleteInputProps
    extends Omit<IInputTextProps, 'onChange'> {
    /**
     * Items to be rendered.
     */
    items: IAutocompleteInputItem[];
    /**
     * Information about the item groups.
     */
    groups?: IAutocompleteInputGroup[];
    /**
     * ID of the current selected item.
     */
    value?: string;
    /**
     * Callback called with the ID of the item selected and the current input value.
     */
    onChange?: (value: string, inputValue: string) => void;
    /**
     * Callback called on open property change.
     */
    onOpenChange?: (isOpen: boolean) => void;
    /**
     * Label displayed on the menu footer for selecting an item.
     */
    selectItemLabel: string;
    /**
     * Keeps the typed text in the input after an item is selected, so a value the parent
     * rejects can still be seen and corrected.
     * @default false
     */
    keepInputOnSelect?: boolean;
    /**
     * Text the input starts with, for a parent that kept a rejected value in the form
     * and needs it back on screen when the input mounts again.
     */
    defaultInputValue?: string;
    /**
     * Keeps the menu open after an item is selected, with the search cleared, so several items can be added in a row.
     * An item with `closesMenu` still closes it. Ignores `keepInputOnSelect`.
     * @default false
     */
    keepOpenOnSelect?: boolean;
    /**
     * Makes an item active as soon as the menu opens, so Enter works before anything is typed: the first item, or
     * after a search the first item that matches it (not an item shown by its `isVisible`).
     * @default false
     */
    activateFirstMatch?: boolean;
    /**
     * Keeps the menu under the input, never flipped above it when there is no room below, so the search opens in
     * place.
     * @default false
     */
    keepMenuBelow?: boolean;
}
