'use client';

import {
    InputText,
    type ListboxMenuPlacement,
    mergeRefs,
    useListbox,
} from '@aragon/gov-ui-kit';
import classNames from 'classnames';
import {
    type ChangeEvent,
    type FocusEvent,
    forwardRef,
    type KeyboardEvent,
    useRef,
    useState,
} from 'react';
import { sanitizePlainText } from '@/shared/security';
import type {
    IAutocompleteInputGroup,
    IAutocompleteInputItem,
    IAutocompleteInputItemIndex,
    IAutocompleteInputProps,
} from './autocompleteInput.api';
import { AutocompleteInputGroup } from './autocompleteInputGroup';
import { AutocompleteInputItem } from './autocompleteInputItem';
import { AutocompleteInputMenu } from './autocompleteInputMenu';

const ungroupedKey = '_ungrouped';

export const AutocompleteInput = forwardRef<
    HTMLInputElement,
    IAutocompleteInputProps
>((props, ref) => {
    const {
        items,
        groups,
        onChange,
        wrapperClassName,
        onFocus,
        onBlur,
        onKeyDown,
        onOpenChange,
        selectItemLabel,
        keepInputOnSelect = false,
        defaultInputValue = '',
        keepOpenOnSelect = false,
        activateFirstMatch = false,
        keepMenuBelow = false,
        ...otherProps
    } = props;

    const [isOpen, setIsOpen] = useState(false);
    const [inputValue, setInputValue] = useState(defaultInputValue);
    const [activeIndex, setActiveIndex] = useState<number | null>(null);
    const [placement, setPlacement] = useState<ListboxMenuPlacement>('bottom');
    const inputRef = useRef<HTMLInputElement>(null);

    const getGroupById = (id?: string): IAutocompleteInputGroup | undefined =>
        groups?.find((group) => group.id === id);

    const matchesQuery = (item: IAutocompleteInputItem, query: string) => {
        const { groupId, name, info } = item;
        const {
            name: groupName,
            address: groupAddress,
            indexData,
        } = getGroupById(groupId) ?? {};
        const searchStrings = [
            name,
            info,
            groupName,
            groupAddress,
            ...(indexData ?? []),
        ];

        return searchStrings.some((stringValue) =>
            stringValue?.toLowerCase().includes(query.toLowerCase()),
        );
    };

    const getProcessedItems = (query: string): IAutocompleteInputItemIndex[] =>
        items
            .filter((item) => !item.hidden)
            .filter((item) =>
                item.isVisible == null
                    ? matchesQuery(item, query)
                    : item.isVisible(query),
            )
            // Items with no group first, each part in its list order.
            .sort(
                (itemOne, itemTwo) =>
                    (itemOne.groupId ? 1 : 0) - (itemTwo.groupId ? 1 : 0),
            )
            .map((item, index) => ({ ...item, index }));

    // The item Enter selects first: with `activateFirstMatch`, the first one the search matches, else the first one.
    const getStartIndex = (query: string) => {
        if (!activateFirstMatch || query === '') {
            return 0;
        }

        const index = getProcessedItems(query).findIndex((item) =>
            matchesQuery(item, query),
        );

        return Math.max(index, 0);
    };

    // With `activateFirstMatch`, an open menu always has an active item: the one the user moved to, else the start one.
    const currentIndex =
        activeIndex ??
        (activateFirstMatch && isOpen ? getStartIndex(inputValue) : null);

    const updateOpenState = (open: boolean) => {
        setIsOpen(open);
        onOpenChange?.(open);

        // A closed menu has no active item: it opens on the start one again.
        if (!open) {
            setActiveIndex(null);
        }
    };

    const keepsMenuOpen = (item: IAutocompleteInputItem) =>
        keepOpenOnSelect && !item.closesMenu;

    const handleItemSelected = (item: IAutocompleteInputItem) => {
        if (keepsMenuOpen(item)) {
            setInputValue('');
            setActiveIndex(activateFirstMatch ? null : 0);
        } else {
            updateOpenState(false);

            if (!keepInputOnSelect) {
                setInputValue('');
            }
        }

        onChange?.(item.id, inputValue);
    };

    const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
        const rawValue = event.target.value;
        const sanitizedValue = sanitizePlainText(rawValue);
        const shouldPreserveTrailingSpace =
            sanitizedValue.length > 0 && /\s$/.test(rawValue);
        const value = shouldPreserveTrailingSpace
            ? `${sanitizedValue} `
            : sanitizedValue;
        setInputValue(value);
        setActiveIndex(activateFirstMatch ? null : 0);
    };

    const handleInputFocus = (event: FocusEvent<HTMLInputElement>) => {
        updateOpenState(true);
        onFocus?.(event);
    };

    // The focus leaves the input: the menu closes. A press in the menu keeps the focus, unless it selects an item that
    // closes the menu.
    const handleInputBlur = (event: FocusEvent<HTMLInputElement>) => {
        if (isOpen) {
            updateOpenState(false);
        }

        onBlur?.(event);
    };

    const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        listbox.handleKeyDown(event);
        onKeyDown?.(event);

        const selectedItem =
            currentIndex != null ? processedItems[currentIndex] : undefined;

        if (event.key === 'Enter' && selectedItem != null) {
            handleItemSelected(selectedItem);
            event.preventDefault(); // Prevent default submit behaviour on enter press
        }
    };

    const processedItems = getProcessedItems(inputValue);

    const listbox = useListbox({
        isOpen,
        itemCount: processedItems.length,
        activeIndex: currentIndex ?? -1,
        onNavigate: setActiveIndex,
        onOpenChange: updateOpenState,
        inputRef,
        loop: true,
        getItemId: (index) => processedItems[index]?.id ?? '',
    });

    const groupedItems = Object.groupBy(
        processedItems,
        (item) => item.groupId ?? ungroupedKey,
    );

    const isBottomPlacement = placement === 'bottom';

    const inputWrapperClassName = classNames(
        {
            'border-surface-selected hover:border-surface-selected': isOpen,
        },
        {
            // `[&]:` sorts after the input's resting shadow at equal specificity; hover and focus shadows still win.
            // biome-ignore lint/plugin/noPrimitiveColors: no shadow role has the lg size
            '[&]:shadow-primary-lg': isOpen && otherProps.variant !== 'warning',
        },
        { 'rounded-b-none border-b-0': isOpen && isBottomPlacement },
        { 'z-10 rounded-t-none border-t-0': isOpen && !isBottomPlacement },
        wrapperClassName,
    );

    return (
        <>
            <InputText
                autoComplete="off"
                onBlur={handleInputBlur}
                onChange={handleInputChange}
                onFocus={handleInputFocus}
                onKeyDown={handleInputKeyDown}
                ref={mergeRefs([inputRef, ref])}
                value={inputValue}
                wrapperClassName={inputWrapperClassName}
                {...listbox.comboboxProps}
                {...otherProps}
            />
            {isOpen && (
                <AutocompleteInputMenu
                    // The bordered box of the input.
                    anchor={inputRef.current?.parentElement ?? null}
                    keepMenuBelow={keepMenuBelow}
                    listboxProps={listbox.listboxProps}
                    onPlacementChange={setPlacement}
                    placement={placement}
                    selectItemLabel={selectItemLabel}
                >
                    {Object.keys(groupedItems).map((groupId) => (
                        <AutocompleteInputGroup
                            group={getGroupById(groupId)}
                            key={groupId}
                        >
                            {groupedItems[groupId]?.map((item) => (
                                <AutocompleteInputItem
                                    isActive={currentIndex === item.index}
                                    item={item}
                                    key={item.id}
                                    // Use onMouseDown instead of onClick to make sure the callback is called before any
                                    // onBlur callback which might hide the autocomplete input and prevent the
                                    // handleItemSelected callback from being fired
                                    {...listbox.getItemProps(item.index)}
                                    onMouseDown={(event) => {
                                        // Keeps the focus in the input when the menu stays open.
                                        if (keepsMenuOpen(item)) {
                                            event.preventDefault();
                                        }

                                        handleItemSelected(item);
                                    }}
                                />
                            ))}
                        </AutocompleteInputGroup>
                    ))}
                </AutocompleteInputMenu>
            )}
        </>
    );
});

AutocompleteInput.displayName = 'AutocompleteInput';
