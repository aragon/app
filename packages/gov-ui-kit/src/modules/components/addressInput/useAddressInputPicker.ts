import { type KeyboardEvent, type RefObject, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { addressUtils, useAddressPicker, useResolveAddresses } from '../../../core';
import { AddressNetworkContext } from '../../../core/components/addressResolution/addressNetworkProvider';
import { AddressResolutionContext } from '../../../core/components/addressResolution/addressResolutionProvider';
import { getResolvedAddressText } from '../../../core/components/addressResolution/useResolveAddressText';
import { useGukModulesContext } from '../gukModulesProvider';
import { getPickerItemId, type IAddressInputPickerProps } from './addressInputPicker';
import { addressPickerUtils, type IAddressPickerItem } from './addressPickerUtils';

export interface IUseAddressInputPickerParams {
    /**
     * Text of the field.
     */
    value: string;
    /**
     * Network the field names, if any: else the page's (the nearest `AddressNetworkProvider`). With neither, no list.
     */
    chainId?: number;
    /**
     * Network of the field when none is named, for the values the list reports.
     */
    fallbackChainId: number;
    /**
     * Keeps the field plain: no list, nothing recorded as recent.
     */
    hidePicker: boolean;
    /**
     * Whether a typed address must pass the EIP-55 checksum to count as an address.
     */
    enforceChecksum: boolean;
    /**
     * The typed ENS name and its address, once resolved.
     */
    typedEns?: { name: string; address: string };
    /**
     * Whether the field has the focus.
     */
    isFocused: boolean;
    /**
     * The field.
     */
    inputRef: RefObject<HTMLTextAreaElement | null>;
    /**
     * Called with a picked address, in checksum format, once the field is left: it becomes the value of the field.
     */
    onPick: (address: string) => void;
}

/**
 * The list of an address field: its rows, its state, its keys, and the recent addresses it records. The field passes
 * it its text and events, and renders the list with `listProps`.
 */
export const useAddressInputPicker = (params: IUseAddressInputPickerParams) => {
    const { value, chainId, fallbackChainId, hidePicker, enforceChecksum, typedEns, isFocused, inputRef, onPick } =
        params;

    const { copy } = useGukModulesContext();

    // The list to pick an address from, when an `AddressPickerProvider` gives one.
    const pickerContext = useAddressPicker();
    // The network of the list: the field's, else the page's. With none known the field offers nothing, rather than
    // names and recent addresses of another network.
    const pageChainId = useContext(AddressNetworkContext);
    const pickerChainId = chainId ?? pageChainId;
    const picker = hidePicker || pickerChainId == null ? undefined : pickerContext;
    const isEnabled = picker != null;
    const listId = useId();
    const [isOpen, setIsOpen] = useState(false);
    const [activeIndex, setActiveIndex] = useState(0);
    // True once the person moves through the list: only then can the "Add address" action be active, so Enter alone
    // never opens it.
    const [isNavigating, setIsNavigating] = useState(false);

    // The recent addresses first, then the saved ones, each for the network of the field.
    const recentGroup =
        picker?.recent == null
            ? []
            : [{ id: 'recent', label: copy.addressInput.recent, isRecent: true, rows: picker.recent.rows }];
    const groups = [...recentGroup, ...(picker?.groups ?? [])].map((group) => ({
        ...group,
        rows: pickerChainId == null ? [] : addressPickerUtils.forNetwork(group.rows, pickerChainId),
    }));
    // The rows' names are read only while the list is open, once each: a form with many address fields and a full
    // address book reads none until one opens.
    const isListOpen = isEnabled && isOpen && isFocused;
    const itemsToResolve = isListOpen
        ? groups.flatMap((group) => group.rows.map(({ address }) => ({ address, chainId: pickerChainId })))
        : [];
    // The names the rows show, read as every name is: the rules of the address book apply to the list too. The text
    // form leaves out another workspace's names; such a row shows that name when it needs no warning (not the same as
    // one of yours, not unsafe), under the title of its workspace.
    const store = useContext(AddressResolutionContext);
    const resolved = useResolveAddresses(itemsToResolve);
    let rowIndex = 0;
    const namedGroups = groups.map((group) => ({
        ...group,
        rows: group.rows.map((row) => {
            const index = rowIndex++;
            const otherName = resolved[index]?.names.find(
                (name) => name.source === 'other-workspace' && name.warnings.length === 0,
            );
            const text = getResolvedAddressText(resolved[index], itemsToResolve[index], store);
            return { ...row, shownName: text ?? otherName?.label };
        }),
    }));

    const typedAddress = addressUtils.isAddress(value, { strict: enforceChecksum })
        ? addressUtils.getChecksum(value)
        : undefined;
    const sections = isEnabled
        ? addressPickerUtils.buildSections({
              groups: namedGroups,
              query: value,
              typedAddress,
              ens: typedEns,
              canAdd: picker.onAdd != null,
          })
        : [];
    const items = sections.flatMap((section) => section.items);
    const isTyping = value.trim().length > 0;
    // The list shows its items; with none, it says so only when there is an address book to fill it, and never for typed
    // text that matches nothing.
    const hasContent = items.length > 0 || (!isTyping && (picker?.groups.length ?? 0) > 0);
    const isShown = isEnabled && isOpen && isFocused && hasContent;
    const activeItem = items[activeIndex] as IAddressPickerItem | undefined;
    // No item is active until the person moves to one: Enter alone never picks, so nothing fills the field unasked.
    const shownActiveIndex = activeItem == null || !isNavigating ? -1 : activeIndex;

    // The address last accepted, with the text it was accepted for: the field records it as recent when it is left.
    const acceptedRef = useRef<{ address: string; value: string }>(undefined);
    const isPickingRef = useRef(false);
    // Whether the person typed or pasted in the field since it was last left.
    const isEditedRef = useRef(false);

    const recordRecent = (address: string) =>
        pickerChainId == null ? undefined : picker?.recent?.onRecord({ address, chainId: pickerChainId });

    const open = () => {
        setIsOpen(true);
        setActiveIndex(0);
        setIsNavigating(false);
    };

    // Leaves the field first, so its blur handling runs on the text it held, then writes the picked address.
    const pickAddress = (pickedAddress: string) => {
        // A row is data from the app: only a valid address reaches the form and the recent list, in checksum format.
        if (!addressUtils.isAddress(pickedAddress)) {
            return;
        }

        const address = addressUtils.getChecksum(pickedAddress);
        setIsOpen(false);
        isPickingRef.current = true;
        inputRef.current?.blur();
        isPickingRef.current = false;
        onPick(address);
        recordRecent(address);
    };

    const handleRemoveRecent = (item: IAddressPickerItem) => {
        if (item.address != null) {
            picker?.recent?.onRemove({ address: item.address, chainId: pickerChainId ?? fallbackChainId });
        }
    };

    // "Add address": the form that names an address, filled with what was typed; the saved address is then picked.
    const handleAdd = async () => {
        const text = value.trim();
        // A piece of an address (0x and 3 or more hex characters) is no name; a word such as "face" is one.
        const isPieceOfAddress = /^0x[0-9a-f]{3,}$/i.test(text);
        const typed =
            typedAddress != null
                ? { address: typedAddress }
                : typedEns != null
                  ? { address: typedEns.address, name: typedEns.name }
                  : isPieceOfAddress || text.length === 0
                    ? {}
                    : { name: text };
        const addValue = { ...typed, chainId: pickerChainId ?? fallbackChainId };

        setIsOpen(false);
        const savedAddress = await picker?.onAdd?.(addValue);

        if (savedAddress != null) {
            pickAddress(savedAddress);
        }
    };

    const handlePick = (item: IAddressPickerItem) => {
        if (item.kind === 'add') {
            void handleAdd();
        } else if (item.address != null) {
            pickAddress(item.address);
        }
    };

    const handleActiveChange = (index: number) => {
        setActiveIndex(index);
        setIsNavigating(true);
    };

    // The keys of the list. Keys that compose a character (an input method) are not commands.
    const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
        if (!isEnabled || event.defaultPrevented || event.nativeEvent.isComposing) {
            return;
        }

        const lastIndex = items.length - 1;

        if (event.key === 'ArrowDown') {
            event.preventDefault();
            setIsOpen(true);
            setIsNavigating(true);
            // The first move shows the active item when none shows yet ("Add address" alone), then moves down. Never
            // below the first item, even with no items yet (rows may arrive later, as an ENS name resolves).
            setActiveIndex((index) => Math.max(Math.min(index + (shownActiveIndex < 0 ? 0 : 1), lastIndex), 0));
        } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            setIsNavigating(true);
            setActiveIndex((index) => Math.max(index - 1, 0));
        } else if (event.key === 'Enter') {
            // An address is one line: Enter only picks.
            event.preventDefault();

            if (isShown && shownActiveIndex >= 0 && activeItem != null) {
                handlePick(activeItem);
            }
        } else if (event.key === 'Delete' && isShown && shownActiveIndex >= 0 && activeItem?.kind === 'recent') {
            // Only a row the person moved to: otherwise Delete edits the text.
            event.preventDefault();
            handleRemoveRecent(activeItem);
        }
    };

    // Escape with the list open closes the list only. It is caught on the window, before a dialog around the field
    // hears it on the document and closes itself.
    useEffect(() => {
        if (!isShown) {
            return;
        }

        const handleEscape = (event: globalThis.KeyboardEvent) => {
            if (event.key === 'Escape' && event.target === inputRef.current) {
                event.stopPropagation();
                event.preventDefault();
                setIsOpen(false);
            }
        };

        window.addEventListener('keydown', handleEscape, { capture: true });

        return () => window.removeEventListener('keydown', handleEscape, { capture: true });
    }, [isShown, inputRef]);

    // The person typed or pasted in the field.
    const markEdited = () => {
        isEditedRef.current = true;
    };

    // The address the field accepts for its text, or none: recorded as recent if the field is left with that text.
    const setAccepted = useCallback((accepted?: { address: string; value: string }) => {
        acceptedRef.current = accepted;
    }, []);

    // The field is left: the list closes. A valid address typed or pasted in the field is recent once the field is
    // left; a pick records its own, and a value the field was given (a pre-filled form, imported actions) is never
    // recorded.
    const handleBlur = () => {
        setIsOpen(false);

        const accepted = acceptedRef.current;
        if (isEditedRef.current && !isPickingRef.current && accepted != null && accepted.value === value.trim()) {
            recordRecent(accepted.address);
        }
        isEditedRef.current = false;
    };

    // With the list, the field is a combobox that controls it.
    const comboboxProps = isEnabled
        ? {
              role: 'combobox',
              'aria-autocomplete': 'list' as const,
              'aria-expanded': isShown,
              'aria-controls': isShown ? listId : undefined,
              'aria-activedescendant':
                  isShown && shownActiveIndex >= 0 ? getPickerItemId(listId, shownActiveIndex) : undefined,
          }
        : {};

    const listProps: Omit<IAddressInputPickerProps, 'anchor'> = {
        id: listId,
        sections,
        activeIndex: shownActiveIndex,
        query: value,
        onPick: handlePick,
        onActiveChange: handleActiveChange,
        onRemoveRecent: handleRemoveRecent,
    };

    return {
        isEnabled,
        isShown,
        chainId: pickerChainId,
        comboboxProps,
        listProps,
        open,
        markEdited,
        setAccepted,
        handleKeyDown,
        handleBlur,
    };
};
