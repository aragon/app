import { useQueryClient } from '@tanstack/react-query';
import classNames from 'classnames';
import {
    type ChangeEvent,
    type FocusEvent,
    forwardRef,
    type KeyboardEvent,
    type MouseEvent,
    useEffect,
    useRef,
    useState,
} from 'react';
import type { Address } from 'viem';
import { mainnet } from 'viem/chains';
import { normalize } from 'viem/ens';
import { type UseEnsAddressParameters, type UseEnsNameParameters, useConfig, useEnsAddress, useEnsName } from 'wagmi';
import {
    AddressOutput,
    addressUtils,
    Button,
    Clipboard,
    clipboardUtils,
    Icon,
    IconType,
    type IInputComponentProps,
    InputContainer,
    mergeRefs,
    Spinner,
    useDebouncedValue,
    useInputProps,
    useResolveAddressTexts,
} from '../../../core';
import { ChainEntityType, useBlockExplorer } from '../../hooks';
import type { IWeb3ComponentProps } from '../../types';
import { ensUtils } from '../../utils';
import { useGukModulesContext } from '../gukModulesProvider';
import { MemberAvatar } from '../member';
import { AddressInputPicker } from './addressInputPicker';
import { useAddressInputPicker } from './useAddressInputPicker';

export interface IAddressInputResolvedValue {
    /**
     * Address value.
     */
    address?: string;
    /**
     * ENS name linked to the given address.
     */
    name?: string;
}

export interface IAddressInputProps
    extends Omit<IInputComponentProps<HTMLTextAreaElement>, 'maxLength' | 'value' | 'onChange'>,
        IWeb3ComponentProps {
    /**
     * Current value of the address input.
     */
    value?: string;
    /**
     * Callback called whenever the current input value (address or ens) changes.
     */
    onChange?: (value?: string) => void;
    /**
     * Callback called with the address value object when the user input is valid. The component will output the address
     * in checksum format and the ENS name normalised. The value will be set to undefined when the user input is not a
     * valid address nor a valid ens name.
     */
    onAccept?: (value?: IAddressInputResolvedValue) => void;
    /**
     * Require an address to pass EIP-55 checksum validation.
     * @default true
     */
    enforceChecksum?: boolean;
    /**
     * Hides the control buttons (ENS/address toggle, block explorer link, copy, clear, and paste).
     * @default false
     */
    hideControls?: boolean;
    /**
     * Hides the list to pick an address from, for a field that never holds an account (a contract, a name being given):
     * the field is a plain input and records nothing as recent.
     * @default false
     */
    hidePicker?: boolean;
    /**
     * Shows the address in full when the field is not focused too, wrapping instead of truncating it, for a form where
     * the address shows nowhere else.
     * @default false
     */
    showCompleteAddress?: boolean;
}

// The × that clears a field with the list: a plain icon, no border, the colour of the secondary text.
const clearIconClassName =
    'flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-surface-secondary ring-accent-focus focus-ring hover:text-surface-primary';

/**
 * Usage notes:
 *
 * - The ENS/address toggle and paste controls call `onChange` with the replacement string, while clear calls it
 *   with `undefined`; these updates are the controlled `value` channel, not `onAccept`.
 * - Without the address list, when an unfocused valid address resolves to an ENS name, the component switches to ENS
 *   mode and invokes `onChange` with that ENS name. With the list, a field left with a resolved ENS name invokes
 *   `onChange` with its address instead, and shows it as picked.
 * - `onAccept` is withheld while either ENS lookup is fetching and runs only after those lookups settle, rather
 *   than emitting a transient `undefined` during resolution.
 * - With `enforceChecksum` (the default), a typed all-lowercase or all-uppercase address comes back through
 *   `onChange` in checksum form. Only a mixed-case address with a wrong checksum shows the checksum alert, and
 *   `onAccept` then receives `undefined`.
 * - ENS names always resolve on mainnet, and only when the `GukModulesProvider` wagmi config includes mainnet with
 *   an ENS universal resolver; otherwise ENS input is unsupported. `chainId` picks the block-explorer link and the
 *   network of the address list (else the network of the nearest `AddressNetworkProvider`; with neither, no list).
 */
export const AddressInput = forwardRef<HTMLTextAreaElement, IAddressInputProps>((props, ref) => {
    const {
        value = '',
        onChange,
        onAccept,
        enforceChecksum = true,
        hideControls = false,
        hidePicker = false,
        showCompleteAddress = false,
        wagmiConfig: wagmiConfigProps,
        chainId: chainIdProp,
        ...otherProps
    } = props;

    const chainId = chainIdProp ?? mainnet.id;

    const { containerProps, inputProps } = useInputProps(otherProps);
    const { onFocus, onBlur, onKeyDown, className: inputClassName, ...otherInputProps } = inputProps;

    const ensChainId = mainnet.id;

    const queryClient = useQueryClient();
    const wagmiConfigProvider = useConfig();
    // The latest callback: the accept effect runs on lookups, not when the callback changes.
    const onAcceptRef = useRef(onAccept);
    onAcceptRef.current = onAccept;
    const appliedInitialEnsModeRef = useRef(false);

    const wagmiConfig = wagmiConfigProps ?? wagmiConfigProvider;
    const mainnetChain = wagmiConfig.chains.find(({ id }) => id === ensChainId);

    const { buildEntityUrl } = useBlockExplorer({ chainId });

    // ENS always works on mainnet, so check mainnet for ENS support, not the current chain
    const supportEnsNames = mainnetChain?.contracts?.ensUniversalResolver != null;

    const inputRef = useRef<HTMLTextAreaElement>(null);

    const [debouncedValue, setDebouncedValue] = useDebouncedValue(value, { delay: 300 });
    const [isFocused, setIsFocused] = useState(false);

    const { copy } = useGukModulesContext();

    const isDebouncedValueValidEns = ensUtils.isEnsName(debouncedValue);
    const isDebouncedValueValidAddress = addressUtils.isAddress(debouncedValue);
    const isDebouncedValueValidStrictAddress = addressUtils.isAddress(debouncedValue, { strict: true });

    const hasChecksumError = enforceChecksum && isDebouncedValueValidAddress && !isDebouncedValueValidStrictAddress;

    const {
        data: ensAddress,
        isFetching: isEnsAddressLoading,
        queryKey: ensAddressQueryKey,
    } = useEnsAddress({
        name: isDebouncedValueValidEns ? normalize(debouncedValue) : undefined,
        config: wagmiConfig,
        chainId: ensChainId,
        query: { enabled: supportEnsNames && isDebouncedValueValidEns },
    });

    const {
        data: ensName,
        isFetching: isEnsNameLoading,
        queryKey: ensNameQueryKey,
    } = useEnsName({
        address: debouncedValue as Address,
        config: wagmiConfig,
        chainId: ensChainId,
        query: { enabled: supportEnsNames && isDebouncedValueValidAddress },
    });

    const isLoading = isEnsAddressLoading || isEnsNameLoading;
    const [displayMode, setDisplayMode] = useState<'ens' | 'address'>(ensUtils.isEnsName(value) ? 'ens' : 'address');

    const typedEns =
        isDebouncedValueValidEns && ensAddress != null && debouncedValue === value
            ? { name: normalize(debouncedValue), address: ensAddress }
            : undefined;

    const picker = useAddressInputPicker({
        value,
        chainId: chainIdProp,
        fallbackChainId: chainId,
        hidePicker,
        enforceChecksum,
        typedEns,
        isFocused,
        inputRef,
        onPick: (address) => {
            onChange?.(address);
            setDebouncedValue(address);
        },
    });

    // With the list, a valid address the field is left with shows as picked: its name, then the full address, whose
    // popover (on hover) holds the copy button and the explorer link, and × to clear it. A click on it, as anywhere in the
    // field, edits it.
    // A disabled field is never picked: it shows as a plain disabled input, which nothing clears or edits.
    const isPicked = picker.isEnabled && !containerProps.disabled && !isFocused && addressUtils.isAddress(value);

    const handleInputKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
        onKeyDown?.(event);
        const hadActiveItem = picker.hasActiveItem;
        picker.handleKeyDown(event);

        // With the list, Enter with no row moved to accepts what was typed, a valid address or a resolved ENS name: the
        // field is left and shows it as picked. Keys that compose a character are not commands.
        const isTypedValid = typedEns != null || addressUtils.isAddress(value, { strict: enforceChecksum });
        if (
            event.key === 'Enter' &&
            !event.nativeEvent.isComposing &&
            picker.isEnabled &&
            !hadActiveItem &&
            isTypedValid
        ) {
            inputRef.current?.blur();
        }
    };

    const handleInputChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
        const { value } = event.target;
        picker.markEdited();
        picker.open();

        if (!enforceChecksum) {
            onChange?.(value);
            return;
        }

        // Expose input value in checksum format when enforceChecksum property is set and value is a valid address. Note
        // that the strict isAddress check returns false when the hex section of the address is all in uppercase.
        const hexValue = value.slice(2);

        const isValidAddress = addressUtils.isAddress(value, { strict: true });
        const isValidUppercaseAddress = addressUtils.isAddress(value) && hexValue === hexValue.toUpperCase();

        const processedValue = isValidAddress || isValidUppercaseAddress ? addressUtils.getChecksum(value) : value;
        onChange?.(processedValue);
    };

    const toggleDisplayMode = () => {
        appliedInitialEnsModeRef.current = true;

        const newMode = displayMode === 'ens' ? 'address' : 'ens';
        const nextValue = newMode === 'ens' ? ensName : ensAddress;

        if (!nextValue) {
            return;
        }

        setDisplayMode(newMode);
        onChange?.(nextValue);
        setDebouncedValue(nextValue);
    };

    const handlePasteClick = async () => {
        const text = await clipboardUtils.paste();

        picker.markEdited();
        onChange?.(text);
    };

    const handleClearClick = () => onChange?.(undefined);

    // With a list, a click on the label or the help text leaves the field alone: only the field itself takes the focus
    // and opens the list. The label still names the field. A plain field keeps the label's usual click.
    const handleContainerClick = (event: MouseEvent<HTMLDivElement>) => {
        containerProps.onClick?.(event);

        if (picker.isEnabled && (event.target as Element).closest('label') != null) {
            event.preventDefault();
        } else if (isPicked) {
            inputRef.current?.focus();
        }
    };

    const handleInputFocus = (event: FocusEvent<HTMLTextAreaElement>) => {
        setIsFocused(true);
        picker.open();
        onFocus?.(event);
    };

    const handleInputBlur = (event: FocusEvent<HTMLTextAreaElement>) => {
        setIsFocused(false);
        picker.handleBlur();

        // With the list, a resolved ENS name the field is left with becomes its address, as picking its row does: the
        // field then shows it as picked, with its name and full address.
        if (picker.isEnabled && typedEns != null) {
            const address = addressUtils.getChecksum(typedEns.address);
            onChange?.(address);
            setDebouncedValue(address);
            onBlur?.(event);
            return;
        }

        // Trim on blur to avoid false form validation due to spaces/newlines
        const trimmed = value.trim();
        if (trimmed !== value) {
            onChange?.(trimmed);
        }
        onBlur?.(event);
    };

    // Trigger onAccept callback when appropriate -- valid address and passes checksum when required
    useEffect(() => {
        if (isLoading) {
            return;
        }

        const handleAccept = onAcceptRef.current;

        if (ensAddress) {
            // User input is a valid ENS name
            const normalizedEns = normalize(debouncedValue);
            picker.setAccepted({ address: ensAddress, value: debouncedValue });
            handleAccept?.({ address: ensAddress, name: normalizedEns });
        } else if (isDebouncedValueValidAddress && !hasChecksumError) {
            // User input is a valid address with or without a ENS name linked to it
            const checksumAddress = addressUtils.getChecksum(debouncedValue);
            picker.setAccepted({ address: checksumAddress, value: debouncedValue });
            handleAccept?.({ address: checksumAddress, name: ensName ?? undefined });
        } else {
            picker.setAccepted(undefined);
            handleAccept?.(undefined);
        }
    }, [
        ensAddress,
        ensName,
        debouncedValue,
        isDebouncedValueValidAddress,
        hasChecksumError,
        isLoading,
        picker.setAccepted,
    ]);

    // Sync displayMode with the current value to ensure button shows the correct toggle state
    useEffect(() => {
        const mode = ensUtils.isEnsName(value) ? 'ens' : 'address';
        setDisplayMode(mode);
    }, [value]);

    // Default to ENS mode on first render if an ENS exists for the provided address. Not with the list: an address shows
    // as picked, with its name.
    useEffect(() => {
        if (appliedInitialEnsModeRef.current || picker.isEnabled) {
            return;
        }

        if (!isFocused && ensName && addressUtils.isAddress(value)) {
            appliedInitialEnsModeRef.current = true;
            setDisplayMode('ens');
            onChange?.(ensName);
            setDebouncedValue(ensName);
        }
    }, [ensName, value, isFocused, onChange, setDebouncedValue, picker.isEnabled]);

    // Update react-query cache to avoid fetching the ENS address when the ENS name has been successfully resolved.
    // E.g. user types 0x..123 which is resolved into test.eth, therefore set test.eth as resolved ENS name of 0x..123
    useEffect(() => {
        if (ensName && isDebouncedValueValidAddress) {
            const queryKey = [...ensAddressQueryKey];
            (queryKey[1] as UseEnsAddressParameters).name = ensName;
            queryClient.setQueryData(queryKey, debouncedValue);
        }
    }, [queryClient, ensName, debouncedValue, isDebouncedValueValidAddress, ensAddressQueryKey]);

    // Update react-query cache to avoid fetching the ENS name when the ENS address has been successfully resolved.
    // E.g. user types test.eth which is resolved into 0x..123, therefore set 0x..123 as resolved ENS address of test.eth
    useEffect(() => {
        if (ensAddress && isDebouncedValueValidEns) {
            const queryKey = [...ensNameQueryKey];
            (queryKey[1] as UseEnsNameParameters).address = ensAddress;
            queryClient.setQueryData(queryKey, normalize(debouncedValue));
        }
    }, [queryClient, ensAddress, debouncedValue, isDebouncedValueValidEns, ensNameQueryKey]);

    // While the list is open the person is still choosing: no error until the field is left.
    const alert = picker.isShown
        ? undefined
        : hasChecksumError
          ? { message: copy.addressInput.checksum, variant: 'critical' as const }
          : containerProps.alert;

    // Display the address truncated when not focused, unless it must show in full. Do NOT truncate ENS. With the list,
    // a valid address shows as picked instead.
    const displayTruncatedAddress =
        !showCompleteAddress && !picker.isEnabled && addressUtils.isAddress(value) && !isFocused;

    const addressValue = ensAddress ?? (addressUtils.isAddress(value) ? value : undefined);
    const addressUrl = addressValue
        ? buildEntityUrl({ type: ChainEntityType.ADDRESS, id: addressValue, chainId })
        : undefined;

    const processedValue = displayTruncatedAddress ? addressUtils.truncateAddress(value) : value;

    // The name of a picked address, read as every name is.
    const [pickedName] = useResolveAddressTexts(isPicked ? [{ address: value, chainId: picker.chainId }] : []);

    // Fit the textarea to its text whenever the shown text or its wrapping changes, so a full address is never cut.
    // While an address shows as picked, the textarea is kept for the focus only, out of sight.
    // biome-ignore lint/correctness/useExhaustiveDependencies: the height depends on the text and wrapping, read from the DOM.
    useEffect(() => {
        if (inputRef.current) {
            // Needed to trigger a calculation for the new scrollHeight of the textarea
            inputRef.current.style.height = 'auto';
            inputRef.current.style.height = isPicked ? '' : `${inputRef.current.scrollHeight.toString()}px`;
        }
    }, [processedValue, isFocused, isPicked]);

    const handlePickedClear = () => {
        onChange?.(undefined);
        inputRef.current?.focus();
    };

    const canToggleToAddress = displayMode === 'ens' && ensAddress != null && !isFocused && !isLoading && !isPicked;
    const canToggleToEns = displayMode === 'address' && ensName != null && !isFocused && !isLoading && !isPicked;

    return (
        <InputContainer
            {...containerProps}
            alert={alert}
            onClick={handleContainerClick}
            wrapperClassName={classNames(containerProps.wrapperClassName, {
                // biome-ignore lint/plugin/noPrimitiveColors: no shadow role has the lg size
                'rounded-b-none border-b-0 border-surface-selected! shadow-primary-lg': picker.isShown,
            })}
        >
            <div className="ml-control-md shrink-0">
                {isLoading && <Spinner size="lg" variant="neutral" />}
                {!isLoading && <MemberAvatar address={addressValue} chainId={ensChainId} wagmiConfig={wagmiConfig} />}
            </div>
            {/* Relative: the hidden field of a picked address stays inside the field, never stretching the page. */}
            <div className="relative flex min-w-0 grow flex-col">
                {isPicked && (
                    <div className="flex min-w-0 flex-row items-center gap-related px-control-md py-inset-tight--fixed-8 type-control">
                        {pickedName != null && <span className="shrink-0 text-surface-primary">{pickedName}</span>}
                        <span className="min-w-0 text-surface-secondary">
                            <AddressOutput
                                address={value}
                                chainId={picker.chainId}
                                // The field is the control: a click edits the address, the popover opens on hover.
                                hasInteractiveAncestor={true}
                                mode="address"
                                showCompleteAddress={true}
                            />
                        </span>
                    </div>
                )}
                <textarea
                    {...picker.comboboxProps}
                    autoCapitalize="off"
                    autoCorrect="off"
                    className={classNames(
                        // min-h-11 is required to prevent placeholder displacement
                        'min-h-11 resize-none px-control-md!',
                        {
                            'whitespace-normal': isFocused || showCompleteAddress || picker.isEnabled,
                            // Important: the input's own `size-full` would otherwise make it as tall as the view.
                            'sr-only!': isPicked,
                        },
                        inputClassName,
                    )}
                    onBlur={handleInputBlur}
                    onFocus={handleInputFocus}
                    onKeyDown={handleInputKeyDown}
                    ref={mergeRefs([ref, inputRef])}
                    rows={1}
                    // An address or ENS name is not prose: no spell check, autocorrect or capitals.
                    spellCheck={false}
                    type="text"
                    {...otherInputProps}
                    onChange={handleInputChange}
                    value={processedValue}
                />
            </div>
            {picker.isShown && (
                <AddressInputPicker
                    {...picker.listProps}
                    // The bordered box of the field: the parent of the text's column.
                    anchor={inputRef.current?.parentElement?.parentElement ?? null}
                />
            )}
            {!hideControls && (
                <div className="mr-control-sm flex flex-row gap-related--fixed-8">
                    {canToggleToAddress && (
                        <Button className="min-w-max" onClick={toggleDisplayMode} size="sm" variant="tertiary">
                            0x…
                        </Button>
                    )}
                    {canToggleToEns && (
                        <Button className="min-w-max" onClick={toggleDisplayMode} size="sm" variant="tertiary">
                            ENS
                        </Button>
                    )}
                    {isPicked && (
                        // A plain ×, as in the design: no border, the colour of the secondary text.
                        <button
                            aria-label={copy.addressInput.clear}
                            className={clearIconClassName}
                            onClick={handlePickedClear}
                            type="button"
                        >
                            <Icon icon={IconType.CLOSE} size="md" />
                        </button>
                    )}
                    {addressValue != null && !isFocused && !isPicked && (
                        <>
                            <Clipboard copyValue={value} variant="button" />
                            {addressUrl == null ? (
                                <Button
                                    disabled={true}
                                    iconLeft={IconType.LINK_EXTERNAL}
                                    size="sm"
                                    variant="tertiary"
                                />
                            ) : (
                                <Button
                                    href={addressUrl}
                                    iconLeft={IconType.LINK_EXTERNAL}
                                    size="sm"
                                    target="_blank"
                                    variant="tertiary"
                                />
                            )}
                        </>
                    )}
                    {value.length > 0 &&
                        isFocused &&
                        (picker.isEnabled ? (
                            // The same × as the picked state.
                            <button
                                aria-label={copy.addressInput.clear}
                                className={clearIconClassName}
                                onMouseDown={handleClearClick}
                                type="button"
                            >
                                <Icon icon={IconType.CLOSE} size="md" />
                            </button>
                        ) : (
                            <Button onMouseDown={handleClearClick} size="sm" variant="tertiary">
                                {copy.addressInput.clear}
                            </Button>
                        ))}
                    {value.length === 0 && (
                        <Button onClick={handlePasteClick} size="sm" variant="tertiary">
                            {copy.addressInput.paste}
                        </Button>
                    )}
                </div>
            )}
        </InputContainer>
    );
});

AddressInput.displayName = 'AddressInput';
