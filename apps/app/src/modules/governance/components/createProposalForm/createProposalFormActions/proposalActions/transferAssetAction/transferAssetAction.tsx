import {
    AlertInline,
    addressUtils,
    type IProposalActionComponentProps,
    invariant,
} from '@aragon/gov-ui-kit';
import { useEffect } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { erc20Abi, formatUnits, type Hex, zeroAddress } from 'viem';
import { useBalance, useReadContract } from 'wagmi';
import {
    type IAsset,
    useTokenInfo,
} from '@/modules/finance/api/financeService';
import {
    type ITransferAssetFormData,
    TransferAssetForm,
} from '@/modules/finance/components/transferAssetForm';
import type { AssetListParams } from '@/modules/finance/types';
import type { IImportedTransferActionData } from '@/modules/governance/utils/proposalActionsImportExportUtils';
import {
    type ITransferActionData,
    transferActionUtils,
} from '@/modules/governance/utils/transferActionUtils';
import { useDao } from '@/shared/api/daoService';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { useFormField } from '@/shared/hooks/useFormField';
import { useToken } from '@/shared/hooks/useToken';
import { networkUtils } from '@/shared/utils/networkUtils';
import type { IProposalActionData } from '../../../createProposalFormDefinitions';

export interface ITransferAssetActionProps
    extends IProposalActionComponentProps<
        IProposalActionData & IImportedTransferActionData & ITransferActionData
    > {}

export const TransferAssetAction: React.FC<ITransferAssetActionProps> = (
    props,
) => {
    const { action, index, chainId: actionsChainId } = props;

    const { setValue, getValues } = useFormContext();
    const { t } = useTranslations();

    // The view holds what the user picks (token, recipient, amount). The call it makes (`to`, `value`, `data`) is
    // built from them when the actions are committed (`transferActionUtils.buildTransferCall`): it is never written
    // here, nor read back.

    // In DAO context the view resolves the DAO from the action. Outside of it (a Safe transaction) the action carries
    // its sender in `from`, and the network is the one of the chain the actions are composed for.
    const isDaoContext = action.daoId != null;
    const { data: dao } = useDao(
        { urlParams: { id: action.daoId ?? '' } },
        { enabled: isDaoContext },
    );

    const network =
        dao?.network ??
        (actionsChainId == null
            ? undefined
            : networkUtils.getNetworkByChainId(actionsChainId));

    // action.daoId is set to the target DAO's id when the action is created by the ActionComposer,
    // so dao.address already points to the correct (target) DAO. action.from may additionally
    // carry an explicit address for imported/uploaded actions; fall back to dao.address otherwise.
    const senderAddress = action.from || dao?.address;

    invariant(
        network != null && senderAddress != null,
        'TransferAssetAction: the action needs its DAO (daoId) or, outside DAO context, its sender (from) and the chainId.',
    );

    const fieldName = `actions.[${index.toString()}]`;
    useFormField<Record<string, IProposalActionData>, typeof fieldName>(
        fieldName,
    );

    // A locked transfer sends only its `lockedToken`, set at creation: the token field is set from it and disabled.
    const { lockedToken } = action;
    const disableTokenSelection =
        action.type === transferActionUtils.lockedTransferType;
    // Locked to the native currency (an allowed native send): no token contract to read.
    const isLockedNative = disableTokenSelection && lockedToken === zeroAddress;
    const isLockedErc20 = disableTokenSelection && !isLockedNative;
    const { id: chainId, nativeCurrency } = networkDefinitions[network];

    // When action.from is empty or matches the fetched DAO, the fetched DAO *is* the source.
    // For imported actions with a different address we cannot inspect source DAO properties.
    const isSourceMatchingDao =
        dao != null &&
        (!action.from || addressUtils.isAddressEqual(action.from, dao.address));

    // Only apply the onlyParent filter when we know the source DAO has linked accounts.
    // When source differs from the fetched DAO we skip the filter (safe default).
    const isParentAccount =
        isSourceMatchingDao && (dao.linkedAccounts?.length ?? 0) > 0;

    const asset = useWatch<Record<string, ITransferAssetFormData['asset']>>({
        name: `${fieldName}.asset`,
        defaultValue: undefined,
    });

    const tokenAddress = asset?.token.address;
    const isNativeToken = tokenAddress === zeroAddress;

    // The token whose details are fetched: the locked token, or the token of an imported ERC-20 transfer until its
    // decimals are known.
    const isImportedErc20Action =
        action.rawAmount != null && tokenAddress != null && !isNativeToken;
    const fetchedTokenAddress = isLockedErc20 ? lockedToken : tokenAddress;
    const { data: token, isError: isTokenError } = useToken({
        address: fetchedTokenAddress as Hex,
        chainId,
        enabled: isLockedErc20 || isImportedErc20Action,
    });
    const { data: tokenInfo } = useTokenInfo(
        { urlParams: { network, address: fetchedTokenAddress ?? '' } },
        { enabled: isLockedErc20 || isImportedErc20Action },
    );
    const importedTokenLogo = tokenInfo?.logo ?? '';
    const { data: lockedTokenBalance } = useReadContract({
        abi: erc20Abi,
        address: lockedToken as Hex,
        functionName: 'balanceOf',
        args: [senderAddress as Hex],
        chainId,
        query: { enabled: isLockedErc20 },
    });

    // The balance of the sender for an asset that came without one (an imported action, the locked native currency), the max of the amount field.
    const shouldFetchAssetBalance =
        !isLockedErc20 && asset != null && asset.amount == null;
    const { data: nativeBalance } = useBalance({
        address: senderAddress as Hex,
        chainId,
        query: { enabled: shouldFetchAssetBalance && isNativeToken },
    });
    const { data: erc20Balance } = useReadContract({
        abi: erc20Abi,
        address: tokenAddress as Hex,
        functionName: 'balanceOf',
        args: [senderAddress as Hex],
        chainId,
        query: { enabled: shouldFetchAssetBalance && !isNativeToken },
    });

    // A transfer locked to the native currency selects it; its balance is read as for any asset that came without one.
    useEffect(() => {
        if (!isLockedNative || asset != null) {
            return;
        }

        setValue(`${fieldName}.asset`, {
            token: {
                address: zeroAddress,
                network,
                symbol: nativeCurrency.symbol,
                name: nativeCurrency.name,
                logo: '',
                decimals: nativeCurrency.decimals,
                priceUsd: '0',
                totalSupply: null,
            },
            amount: undefined,
        });
    }, [isLockedNative, asset, network, nativeCurrency, setValue, fieldName]);

    // A transfer locked to an ERC-20 token selects it once its details and the sender's balance are known.
    useEffect(() => {
        if (
            !isLockedErc20 ||
            lockedToken == null ||
            token == null ||
            lockedTokenBalance == null
        ) {
            return;
        }

        const lockedAsset: IAsset = {
            token: {
                ...token,
                address: lockedToken,
                network,
                logo: importedTokenLogo,
                priceUsd: '0',
            },
            amount: formatUnits(lockedTokenBalance, token.decimals),
        };
        setValue(`${fieldName}.asset`, lockedAsset);
    }, [
        isLockedErc20,
        lockedToken,
        token,
        lockedTokenBalance,
        importedTokenLogo,
        network,
        setValue,
        fieldName,
    ]);

    // An imported ERC-20 transfer gets its token's details, and its amount in units of the token, once the decimals
    // are known.
    useEffect(() => {
        if (
            !isImportedErc20Action ||
            token == null ||
            action.rawAmount == null ||
            tokenAddress == null
        ) {
            return;
        }

        setValue(`${fieldName}.asset`, {
            token: {
                ...token,
                address: tokenAddress,
                network,
                logo: importedTokenLogo,
                priceUsd: '0',
            },
            amount: undefined,
        });
        setValue(
            `${fieldName}.amount`,
            formatUnits(BigInt(action.rawAmount), token.decimals),
        );
        setValue(`${fieldName}.rawAmount`, undefined);
    }, [
        isImportedErc20Action,
        token,
        action.rawAmount,
        tokenAddress,
        importedTokenLogo,
        network,
        setValue,
        fieldName,
    ]);

    // An imported ERC-20 transfer waits for the decimals of its token, never guessed: until they are read, its amount
    // is unknown and the action is refused (publish, simulate and download stop at this field).
    const tokenUnreadableKey =
        'app.governance.createProposalForm.actionsImportExport.errors.tokenUnreadable';
    const { alert: rawAmountAlert, ref: rawAmountRef } = useFormField<
        Record<string, string | undefined>,
        'rawAmount'
    >('rawAmount', {
        rules: {
            validate: (value) => value == null || tokenUnreadableKey,
        },
        fieldPrefix: fieldName,
    });
    const showTokenUnreadable =
        (isImportedErc20Action && isTokenError) || rawAmountAlert != null;

    // The backend token info can resolve after the imported action was already initialized
    // with an empty logo, so patch the asset once the logo is known. The address check makes
    // sure the logo is not applied to another asset the user selected in the meantime.
    useEffect(() => {
        if (
            tokenInfo == null ||
            !tokenInfo.logo ||
            asset == null ||
            !addressUtils.isAddressEqual(
                asset.token.address,
                tokenInfo.address,
            ) ||
            asset.token.logo === tokenInfo.logo
        ) {
            return;
        }

        setValue(`${fieldName}.asset`, {
            ...asset,
            token: { ...asset.token, logo: tokenInfo.logo },
        });
    }, [tokenInfo, asset, fieldName, setValue]);

    // Sets the balance of an asset that came without one.
    useEffect(() => {
        if (isImportedErc20Action || !shouldFetchAssetBalance) {
            return;
        }

        const currentAsset = getValues(`${fieldName}.asset`) as
            | IAsset
            | undefined;
        const balance = isNativeToken ? nativeBalance?.value : erc20Balance;

        if (currentAsset == null || balance == null) {
            return;
        }

        const formattedBalance = formatUnits(
            balance,
            currentAsset.token.decimals,
        );

        if (currentAsset.amount !== formattedBalance) {
            setValue(`${fieldName}.asset`, {
                ...currentAsset,
                amount: formattedBalance,
            });
        }
    }, [
        isImportedErc20Action,
        shouldFetchAssetBalance,
        isNativeToken,
        nativeBalance,
        erc20Balance,
        setValue,
        fieldName,
        getValues,
    ]);

    // In DAO context, the indexed assets of the source: the fetched DAO by its canonical id when it is the source,
    // otherwise an id built from network + source address. Outside of it the actions are executed by a Safe, the only
    // account the action composer runs for without a DAO, so the assets are its balances.
    const assetListParams: AssetListParams = isDaoContext
        ? {
              queryParams: {
                  daoId: isSourceMatchingDao
                      ? dao.id
                      : `${network}-${senderAddress}`,
                  onlyParent: isParentAccount,
              },
          }
        : { safe: { network, address: senderAddress } };

    return (
        // Full width, as the form it holds: a flex child of the action card would shrink to its content.
        <div className="flex w-full flex-col gap-related--8-12">
            <TransferAssetForm
                assetListParams={assetListParams}
                disableAssetField={disableTokenSelection}
                disableReceiverField={action.lockedReceiver != null}
                fieldPrefix={fieldName}
                network={network}
                sender={senderAddress}
            />
            <div ref={rawAmountRef}>
                {showTokenUnreadable && (
                    <AlertInline
                        message={t(tokenUnreadableKey)}
                        variant="critical"
                    />
                )}
            </div>
        </div>
    );
};
