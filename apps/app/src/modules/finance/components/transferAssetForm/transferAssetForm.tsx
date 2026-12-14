import { AddressInput, addressUtils } from '@aragon/gov-ui-kit';
import { useState } from 'react';
import {
    AssetInput,
    type IAssetInputProps,
} from '@/modules/finance/components/assetInput';
import type { Network } from '@/shared/api/daoService';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { useFormField } from '@/shared/hooks/useFormField';
import type { AssetListParams } from '../../types';
import type { ITransferAssetFormData } from './transferAssetFormDefinitions';

export interface ITransferAssetFormProps
    extends Pick<IAssetInputProps, 'disableAssetField' | 'fieldPrefix'> {
    /**
     * Shows the recipient without letting it change, for a transfer that may only go to one recipient.
     */
    disableReceiverField?: boolean;
    /**
     * Address of the sender to fetch the asset list from.
     */
    sender: string;
    /**
     * Parameters for fetching the assets the sender can transfer: the assets of a DAO, or the balances of a Safe.
     */
    assetListParams: AssetListParams;
    /**
     * Network of the asset to be transferred.
     */
    network: Network;
}

export const TransferAssetForm: React.FC<ITransferAssetFormProps> = (props) => {
    const {
        assetListParams,
        network,
        fieldPrefix,
        disableAssetField,
        disableReceiverField,
    } = props;

    const { t } = useTranslations();

    const {
        onChange: onReceiverChange,
        value,
        ...receiverField
    } = useFormField<ITransferAssetFormData, 'receiver'>('receiver', {
        label: t('app.finance.transferAssetForm.receiver.label'),
        rules: {
            required: true,
            validate: (value) => addressUtils.isAddress(value?.address),
        },
        fieldPrefix,
        sanitizeOnBlur: false,
    });

    const [receiverInput, setReceiverInput] = useState<string | undefined>(
        value?.address,
    );

    const { id: chainId } = networkDefinitions[network];

    return (
        // The recipient first, then what is sent.
        <div className="flex w-full flex-col gap-section">
            <AddressInput
                chainId={chainId}
                helpText={t('app.finance.transferAssetForm.receiver.helpText')}
                onAccept={onReceiverChange}
                onChange={setReceiverInput}
                placeholder={t(
                    'app.finance.transferAssetForm.receiver.placeholder',
                )}
                value={receiverInput}
                {...receiverField}
                disabled={disableReceiverField}
            />
            <AssetInput
                disableAssetField={disableAssetField}
                disableMaxValidation={true}
                fetchAssetsParams={assetListParams}
                fieldPrefix={fieldPrefix}
            />
        </div>
    );
};
