import classNames from 'classnames';
import { useEffect, useMemo, useRef, useState } from 'react';
import { formatUnits } from 'viem';
import { mainnet } from 'viem/chains';
import { useChains } from 'wagmi';
import { Accordion, AlertCard, Button, Dropdown, IconType, invariant, Tooltip } from '../../../../../core';
import { useGukModulesContext } from '../../../gukModulesProvider';
import { SmartContractFunctionDataListItem } from '../../../smartContract';
import { SmartContractFunctionWarningIcon } from '../../../smartContract/smartContractFunctionDataListItem/smartContractFunctionWarningIcon';
import { useProposalActionsContext } from '../proposalActionsContext';
import {
    ProposalActionsDecoder,
    ProposalActionsDecoderMode,
    ProposalActionsDecoderView,
} from '../proposalActionsDecoder';
import { type IProposalAction, ProposalActionTypeNoBasicView } from '../proposalActionsDefinitions';
import type { IProposalActionsItemProps, ProposalActionsItemViewMode } from './proposalActionsItem.api';

/**
 * The `<ProposalActions.Item />` component supports multiple view modes depending if a `CustomComponent` is passed to
 * render the basic view and if the parameters for the actions are defined.
 * **_NOTE:_** The component must be used inside a `<FormProvider />` component from `react-hook-form` when used in `editMode`.
 */
export const ProposalActionsItem = <TAction extends IProposalAction = IProposalAction>(
    props: IProposalActionsItemProps<TAction>,
) => {
    const {
        action,
        index,
        value,
        CustomComponent,
        arrayControls,
        actionCount,
        editMode: editModeProp,
        formPrefix,
        chainId = mainnet.id,
        warnings = [],
        ...web3Props
    } = props;

    invariant(
        index != null,
        'ProposalActionsItem: component must be used inside the ProposalActions.Container component to work properly.',
    );

    const { copy } = useGukModulesContext();
    const { editMode: editModeContext } = useProposalActionsContext();

    // Use prop if provided, otherwise fall back to context
    const editMode = editModeProp ?? editModeContext;

    const chains = useChains();
    const chain = chains.find((chain) => chain.id === chainId);
    const currencySymbol = chain?.nativeCurrency.symbol ?? 'ETH';

    const itemRef = useRef<HTMLDivElement>(null);
    const shouldScrollRef = useRef(false);
    const supportsBasicView = CustomComponent != null;

    // View mode support depends on the CustomComponent (the only source of a basic view) and ABI availability. Important cases:
    // - Actions with a basic view: decoded and raw views enabled in "watch" mode (no edits)
    // - Actions without a basic view (ABI is NOT present): decoded view disabled; raw view in edit mode
    // - Actions without a basic view (ABI is present): decoded view enabled in edit mode; raw view in watch mode
    //   - Exception: write actions without params show the "no params" message in decoded view; raw view in watch mode
    //     with pre-populated data field with fn selector, because leaving the data field empty was confusing and could
    //     cause a failure when the selector is not added manually
    // - RAW_CALLDATA: no params case, but decoded view disabled; raw view enabled in edit mode for calldata input
    // - Native transfer: basic view available; decoded view disabled; raw view in watch mode
    const isAbiAvailable = action.inputData != null;
    const isRawCalldataAction = action.type === (ProposalActionTypeNoBasicView.RAW_CALLDATA as string);

    // A native transfer sends value with empty calldata ('0x') and has no parameters to decode. It must be detected
    // from these intrinsic transaction properties, not from the encoded `data` alone: while editing a parameter in the
    // decoded view an invalid/empty value transiently re-encodes the calldata to '0x', and keying off that would
    // misclassify a parameterised call as a native transfer — disabling the decoded view and bouncing the user to raw.
    // The "no parameters" term keeps the decoded view stable while editing a parameterised (incl. payable) call; the
    // "sends value" term keeps the decoded "no params" view for parameter-less write functions, which send no value.
    const isSendingValue = (() => {
        try {
            const normalizedValue = action.value.trim();
            return normalizedValue !== '' && BigInt(normalizedValue) > BigInt(0);
        } catch {
            return false;
        }
    })();
    // `isNativeSend` is the header's rule: a call with no calldata, whatever it sends. `isNativeTransfer` adds "sends
    // value", for the view modes: a native transfer has no decoded view.
    const isNativeSend = action.data === '0x' && !action.inputData?.parameters.length;
    const isNativeTransfer = isNativeSend && isSendingValue;
    // A send with no value set yet, such as a transfer whose token is not picked: titled as a plain transfer.
    const isUnsetSend = isNativeSend && action.value.trim() === '';
    // The selector of a contract call: the first 4 bytes of its calldata, what is signed.
    const functionSelector = /^0x[0-9a-fA-F]{8}/.test(action.data) ? action.data.slice(0, 10).toLowerCase() : undefined;
    const supportsDecodedView = isAbiAvailable && !isRawCalldataAction && !isNativeTransfer;

    const [activeViewMode, setActiveViewMode] = useState<ProposalActionsItemViewMode>(
        supportsBasicView
            ? 'BASIC'
            : supportsDecodedView
              ? ProposalActionsDecoderView.DECODED
              : ProposalActionsDecoderView.RAW,
    );

    const onViewModeChange = (value: ProposalActionsItemViewMode) => {
        setActiveViewMode(value);
        itemRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };

    useEffect(() => {
        if (!shouldScrollRef.current) {
            return;
        }

        shouldScrollRef.current = false;
        requestAnimationFrame(() => itemRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    }, []);

    const handleMoveClick = (direction: 'up' | 'down') => {
        const control = direction === 'up' ? arrayControls?.moveUp : arrayControls?.moveDown;

        if (control) {
            shouldScrollRef.current = true;
            control.onClick(index, action);
        }
    };

    // Display value warning when a transaction is sending value but it's not a native transfer (data !== '0x')
    const parsedValue = (() => {
        try {
            const normalizedValue = action.value.trim();
            return normalizedValue === '' ? BigInt(0) : BigInt(normalizedValue);
        } catch {
            return BigInt(0);
        }
    })();
    const displayValueWarning = parsedValue !== BigInt(0) && action.data.trim() !== '0x';
    const displayDecodeWarning = isRawCalldataAction && activeViewMode === ProposalActionsDecoderView.RAW;
    const displayHeaderWarning = displayValueWarning || displayDecodeWarning;

    const warningLabel = warnings.length > 0 ? warnings.map(({ message }) => message).join('. ') : undefined;

    const formattedValue = formatUnits(parsedValue, 18); // use parsedValue to avoid crashes

    const viewModes = [
        { mode: 'BASIC' as const, disabled: !supportsBasicView },
        { mode: ProposalActionsDecoderView.DECODED, disabled: !supportsDecodedView },
        { mode: ProposalActionsDecoderView.RAW },
    ];
    const enabledViewModesCount = viewModes.filter(({ disabled }) => !disabled).length;
    const showViewModeDropdown = enabledViewModesCount > 1;
    const showMovementControls = editMode && arrayControls && actionCount != null && actionCount > 1;
    const showFooterControls = showViewModeDropdown || showMovementControls;

    const { EDIT, WATCH, READ } = ProposalActionsDecoderMode;

    const decodedViewMode = useMemo(() => {
        if (!editMode) {
            return READ;
        }

        return supportsBasicView ? WATCH : EDIT;
    }, [editMode, supportsBasicView]);

    const rawViewMode = useMemo(() => {
        if (!editMode) {
            return READ;
        }

        // There is a case when basic view is supported but not decoded view, i.e., native transfer
        return supportsDecodedView || supportsBasicView ? WATCH : EDIT;
    }, [editMode, supportsBasicView, supportsDecodedView]);

    return (
        <Accordion.Item ref={itemRef} value={value ?? index.toString()}>
            <Accordion.ItemHeader
                className="min-w-0"
                index={index}
                removeControl={editMode && arrayControls != null ? arrayControls.remove : undefined}
            >
                {isNativeSend ? (
                    // No function, selector or contract: the recipient and the amount are in the body.
                    <div className="flex items-center gap-related">
                        <p className="type-title-item--picker-row text-surface-primary">
                            {isUnsetSend ? copy.proposalActionsItem.transfer : copy.proposalActionsItem.nativeTransfer}
                        </p>
                        {warningLabel != null && <SmartContractFunctionWarningIcon label={warningLabel} />}
                    </div>
                ) : (
                    <SmartContractFunctionDataListItem.Structure
                        asChild={true}
                        chainId={chainId}
                        className="w-full bg-transparent"
                        contractAddress={action.to}
                        contractName={action.inputData?.contract}
                        displayWarning={displayHeaderWarning}
                        functionName={action.inputData?.function}
                        functionSelector={functionSelector}
                        warningLabel={warningLabel}
                    />
                )}
            </Accordion.ItemHeader>
            <Accordion.ItemContent
                className={classNames({ 'cursor-default': editMode })}
                forceMount={editMode ? true : undefined}
            >
                <div className="flex flex-col items-start gap-y-section--24-32 self-start">
                    {warnings.map(({ message, description }) => (
                        <AlertCard className="w-full" key={message} message={message} variant="warning">
                            {description}
                        </AlertCard>
                    ))}
                    {displayDecodeWarning && (
                        <AlertCard
                            className="w-full"
                            message={copy.proposalActionsItem.decodeWarningAlert}
                            variant="warning"
                        >
                            {copy.proposalActionsItem.decodeWarningDescription}
                        </AlertCard>
                    )}
                    {displayValueWarning && (
                        <AlertCard message={copy.proposalActionsItem.nativeSendAlert} variant="warning">
                            {copy.proposalActionsItem.nativeSendDescription(formattedValue, currencySymbol)}
                        </AlertCard>
                    )}
                    {activeViewMode === 'BASIC' && CustomComponent != null && (
                        <CustomComponent action={action} chainId={chainId} index={index} {...web3Props} />
                    )}
                    {activeViewMode === ProposalActionsDecoderView.DECODED && (
                        <ProposalActionsDecoder
                            action={action}
                            formPrefix={formPrefix}
                            mode={decodedViewMode}
                            view={ProposalActionsDecoderView.DECODED}
                        />
                    )}
                    {activeViewMode === ProposalActionsDecoderView.RAW && (
                        <ProposalActionsDecoder
                            action={action}
                            formPrefix={formPrefix}
                            mode={rawViewMode}
                            view={ProposalActionsDecoderView.RAW}
                        />
                    )}
                    {showFooterControls && (
                        <div className="flex w-full flex-row justify-between">
                            {showViewModeDropdown && (
                                <Dropdown.Container label={copy.proposalActionsItem.menu.dropdownLabel} size="sm">
                                    {viewModes.map(({ mode, disabled }) => (
                                        <Dropdown.Item
                                            disabled={disabled}
                                            key={mode}
                                            onSelect={() => onViewModeChange(mode)}
                                            selected={activeViewMode === mode}
                                        >
                                            {copy.proposalActionsItem.menu[mode]}
                                        </Dropdown.Item>
                                    ))}
                                </Dropdown.Container>
                            )}
                            {showMovementControls && (
                                <div className="flex items-center gap-related text-surface-secondary">
                                    <Tooltip content={arrayControls.moveDown.label} triggerAsChild={true}>
                                        <Button
                                            aria-label={arrayControls.moveDown.label}
                                            disabled={arrayControls.moveDown.disabled}
                                            iconLeft={IconType.CHEVRON_DOWN}
                                            onClick={() => handleMoveClick('down')}
                                            size="sm"
                                            variant="tertiary"
                                        />
                                    </Tooltip>
                                    <p className="type-caption--compact-label text-surface-secondary">
                                        {index + 1} {copy.proposalActionsItem.of} {actionCount}
                                    </p>
                                    <Tooltip content={arrayControls.moveUp.label} triggerAsChild={true}>
                                        <Button
                                            aria-label={arrayControls.moveUp.label}
                                            disabled={arrayControls.moveUp.disabled}
                                            iconLeft={IconType.CHEVRON_UP}
                                            onClick={() => handleMoveClick('up')}
                                            size="sm"
                                            variant="tertiary"
                                        />
                                    </Tooltip>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </Accordion.ItemContent>
        </Accordion.Item>
    );
};
