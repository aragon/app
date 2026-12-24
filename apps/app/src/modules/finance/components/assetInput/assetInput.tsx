import {
    addressUtils,
    Button,
    formatterUtils,
    IconType,
    InputContainer,
    NumberFormat,
    Toggle,
    ToggleGroup,
} from '@aragon/gov-ui-kit';
import classNames from 'classnames';
import {
    type ChangeEvent,
    type MouseEvent,
    useCallback,
    useEffect,
    useId,
    useState,
} from 'react';
import { useFormContext } from 'react-hook-form';
import { formatUnits, maxUint256 } from 'viem';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useFormField } from '@/shared/hooks/useFormField';
import { bigIntUtils } from '@/shared/utils/bigIntUtils';
import type { IAsset } from '../../api/financeService';
import { FinanceDialogId } from '../../constants/financeDialogId';
import type { IAssetSelectionDialogParams } from '../../dialogs/assetSelectionDialog';
import { AssetInputToken } from './assetInputToken';

export interface IAssetInputPercentageSelectionConfig {
    /**
     * Total available balance for percentage calculations.
     */
    totalBalance?: bigint;
    /**
     * Token decimals for percentage calculations.
     */
    tokenDecimals: number;
}

export interface IAssetInputFormData {
    /**
     * The amount of tokens to be sent.
     */
    amount?: string;
    /**
     * The token to be transfered.
     */
    asset?: IAsset;
}

export interface IAssetInputProps {
    /**
     * Parameters for fetching the list of assets to be displayed on the asset selection dialog.
     */
    fetchAssetsParams?: IAssetSelectionDialogParams['initialParams'];
    /**
     * Prefix to be prepended to all form fields.
     */
    fieldPrefix?: string;
    /**
     * Callback called on asset amount change.
     */
    onAmountChange?: () => void;
    /**
     * Disables the token selection when set to true.
     */
    disableAssetField?: boolean;
    /**
     * Hides the max button when set to true.
     */
    hideMax?: boolean;
    /**
     * Hides the amount label when set to true.
     */
    hideAmountLabel?: boolean;
    /**
     * Hides the amount field when set to true. Show only asset selector.
     */
    hideAmount?: boolean;
    /**
     * Minimum value for the amount field.
     */
    minAmount?: number;
    /**
     * Configuration for percentage selection feature.
     */
    percentageSelection?: IAssetInputPercentageSelectionConfig;
    /**
     * Disables max amount validation. This allows an arbitrary amount to be set.
     * Max validation is still needed in certain cases like token locking/wrapping.
     * @default false
     */
    disableMaxValidation?: boolean;
}

const valuePercentages = ['0', '25', '50', '75', '100'] as const;

// An amount sent on chain is a uint256 in the token's smallest unit, sent exactly as written: one larger, or with more
// decimal places than the token has (it would be rounded), can't be sent. The max of the field, the balance, may not be
// known yet to catch it.
const isSendableAmount = (value?: string, decimals?: number) => {
    if (decimals == null) {
        return true;
    }

    const units = bigIntUtils.parseExactAmount(value, decimals);

    return units != null && units <= maxUint256;
};

export const AssetInput: React.FC<IAssetInputProps> = (props) => {
    const {
        fetchAssetsParams,
        fieldPrefix,
        onAmountChange,
        disableAssetField,
        hideMax,
        hideAmountLabel,
        hideAmount,
        minAmount,
        percentageSelection,
        disableMaxValidation = false,
    } = props;

    const { t } = useTranslations();
    const { open, close } = useDialogContext();
    const inputId = useId();
    const { clearErrors } = useFormContext();

    const [percentageValue, setPercentageValue] = useState('100');

    const isPercentageSelectionEnabled = percentageSelection != null;
    const { totalBalance, tokenDecimals } = percentageSelection ?? {};

    const assetField = useFormField<IAssetInputFormData, 'asset'>('asset', {
        rules: { required: true },
        fieldPrefix,
    });

    const {
        label: amountLabel,
        onChange: onAmountFieldChange,
        ...amountField
    } = useFormField<IAssetInputFormData, 'amount'>('amount', {
        label: t('app.finance.transferAssetForm.amount.label'),
        rules: hideAmount
            ? undefined
            : {
                  required: true,
                  max: disableMaxValidation
                      ? undefined
                      : assetField.value?.amount,
                  min: minAmount,
                  validate: (value) =>
                      Number.parseFloat(value ?? '') > 0 &&
                      isSendableAmount(value, assetField.value?.token.decimals),
              },
        fieldPrefix,
    });

    const handleAmountFieldChange = (
        amount?: string | ChangeEvent<HTMLInputElement>,
    ) => {
        onAmountFieldChange(amount);
        onAmountChange?.();

        // Clear percentage selection when manually typing
        if (isPercentageSelectionEnabled) {
            setPercentageValue('');
        }
    };

    const updateAmountField = useCallback(
        (percentageValue?: string) => {
            if (
                totalBalance == null ||
                tokenDecimals == null ||
                percentageValue == null
            ) {
                return;
            }

            const processedValue =
                (totalBalance * BigInt(percentageValue)) / BigInt(100);
            const parsedValue = formatUnits(processedValue, tokenDecimals);
            onAmountFieldChange(parsedValue);
        },
        [totalBalance, tokenDecimals, onAmountFieldChange],
    );

    const handlePercentageChange = useCallback(
        (value?: string) => {
            if (!value) {
                return;
            }

            updateAmountField(value);
            setPercentageValue(value);
        },
        [updateAmountField],
    );

    // Update amount field and percentage value to 100% on user balance change
    useEffect(() => handlePercentageChange('100'), [handlePercentageChange]);

    // Prevent default behaviour of the select button mouse-down event to avoid displaying a validation error on the
    // amount field on select button click.
    const handleSelectMouseDown = (event: MouseEvent) => event.preventDefault();

    // Only update asset field when selecting a new token and clear amount value and errors when selecting a new token
    const handleAssetChange = (asset: IAsset) => {
        if (
            addressUtils.isAddressEqual(
                asset.token.address,
                assetField.value?.token.address,
            )
        ) {
            return;
        }

        assetField.onChange(asset);
        handleAmountFieldChange('');
        clearErrors(amountField.name);
    };

    const handleOpenDialog = () => {
        if (!fetchAssetsParams || disableAssetField) {
            return;
        }

        const params: IAssetSelectionDialogParams = {
            initialParams: fetchAssetsParams,
            onAssetClick: handleAssetChange,
            close: () => close(FinanceDialogId.ASSET_SELECTION),
        };
        open(FinanceDialogId.ASSET_SELECTION, { params, stack: true });
    };

    const handleMaxAmount = (e: MouseEvent<HTMLButtonElement>) => {
        e.preventDefault();
        handleAmountFieldChange(assetField.value?.amount);
    };

    const inputClassName = classNames(
        'size-full [appearance:textfield] rounded-control bg-transparent px-control-lg py-control-lg caret-(--guk-bg-surface-secondary-inverse) outline-none', // base styles
        'placeholder:type-control placeholder:text-surface-placeholder', // placeholder styles
        '[&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none', // remove incr/decr buttons for number type
    );

    // While no token is picked the amount can't be typed: its help text says to pick the token first, in place of the
    // amount's own error, and the field holds no value. Not when the token is not the user's to pick.
    const isWaitingForToken = assetField.value == null && !disableAssetField;

    const amountValue =
        Number(amountField.value) * Number(assetField.value?.token.priceUsd);
    const formattedAmountValue = assetField.value?.token
        ? formatterUtils.formatNumber(amountValue, {
              format: NumberFormat.FIAT_TOTAL_SHORT,
          })
        : '$0.00';

    const renderAssetButton = (size: 'md' | 'sm' = 'sm') =>
        disableAssetField ? (
            <AssetInputToken
                className="cursor-default px-control-sm"
                token={assetField.value?.token}
            />
        ) : (
            <Button
                className="shrink-0"
                iconRight={IconType.CHEVRON_DOWN}
                // Names the asset field on the page, so a failed submit can scroll to it and focus it.
                name={assetField.name}
                onClick={handleOpenDialog}
                onMouseDown={handleSelectMouseDown}
                size={size}
                variant={assetField.alert ? 'critical' : 'tertiary'}
            >
                <AssetInputToken token={assetField.value?.token} />
            </Button>
        );

    return hideAmount ? (
        <InputContainer
            alert={assetField.alert}
            className="w-fit"
            id={inputId}
            useCustomWrapper={true}
            variant={assetField.variant}
        >
            {renderAssetButton('md')}
        </InputContainer>
    ) : (
        <div className="flex flex-col gap-y-related">
            <InputContainer
                id={inputId}
                label={hideAmountLabel ? undefined : amountLabel}
                wrapperClassName="pl-control-sm--fixed-6 pr-control-lg items-center"
                {...amountField}
                alert={isWaitingForToken ? undefined : amountField.alert}
                helpText={
                    isWaitingForToken
                        ? t('app.finance.assetInput.selectTokenFirst')
                        : undefined
                }
            >
                {renderAssetButton()}
                <input
                    className={classNames(inputClassName, {
                        'cursor-pointer': isWaitingForToken,
                    })}
                    // While it waits for the token, picking one is all the user can do: a click on it opens the token
                    // list. The token button before it is the keyboard's way there.
                    disabled={assetField.value == null && disableAssetField}
                    onChange={handleAmountFieldChange}
                    onClick={isWaitingForToken ? handleOpenDialog : undefined}
                    onMouseDown={
                        isWaitingForToken ? handleSelectMouseDown : undefined
                    }
                    // An example value, never the field's value.
                    placeholder="0"
                    readOnly={isWaitingForToken}
                    tabIndex={isWaitingForToken ? -1 : undefined}
                    type="number"
                    value={isWaitingForToken ? '' : (amountField.value ?? '')}
                />
                {/* A hint worked out from the amount, not a value: gray, like other hints inside fields. */}
                <p className="text-surface-secondary">{formattedAmountValue}</p>
            </InputContainer>
            {isPercentageSelectionEnabled && (
                <ToggleGroup
                    isMultiSelect={false}
                    onChange={handlePercentageChange}
                    value={percentageValue}
                    variant="space-between"
                >
                    {valuePercentages.map((value) => (
                        <Toggle
                            key={value}
                            label={t(
                                `app.finance.assetInput.percentage.${value}`,
                            )}
                            value={value}
                        />
                    ))}
                </ToggleGroup>
            )}
            {assetField.value?.amount && !hideMax && (
                <div className="flex items-center self-end pr-control-lg">
                    <button
                        className="flex cursor-pointer gap-x-phrase text-link-default hover:text-link-hover-action"
                        onClick={handleMaxAmount}
                        type="button"
                    >
                        {t('app.finance.assetInput.maxButtonLabel')}
                        <span className="text-surface-secondary">
                            {formatterUtils.formatNumber(
                                assetField.value.amount,
                                {
                                    format: NumberFormat.TOKEN_AMOUNT_SHORT,
                                },
                            )}
                        </span>
                    </button>
                </div>
            )}
        </div>
    );
};
