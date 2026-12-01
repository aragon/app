'use client';

import {
    Avatar,
    Clipboard,
    DaoAvatar,
    DefinitionList,
    Dialog,
    invariant,
} from '@aragon/gov-ui-kit';
import type { Network } from '@/shared/api/daoService';
import {
    type IDialogComponentProps,
    useDialogContext,
} from '@/shared/components/dialogProvider';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';

export interface IDepositDialogParams {
    /**
     * Network of the account.
     */
    network: Network;
    /**
     * Address of the account, where the tokens are sent.
     */
    address: string;
    /**
     * Name of the account.
     */
    name: string;
    /**
     * Source of the avatar of the account, the initials of its name when unset.
     */
    avatar?: string;
}

export interface IDepositDialogProps
    extends IDialogComponentProps<IDepositDialogParams> {}

/**
 * Where to send tokens to fund an account: its name and network, then its address to copy.
 */
export const DepositDialog: React.FC<IDepositDialogProps> = (props) => {
    const { location } = props;

    invariant(
        location.params != null,
        'DepositDialog: required parameters must be set.',
    );

    const { network, address, name, avatar } = location.params;

    const { t } = useTranslations();
    const { close } = useDialogContext();

    const { name: networkName, logo: networkLogo } =
        networkDefinitions[network];

    return (
        <>
            <Dialog.Header
                description={t('app.finance.depositDialog.description')}
                onClose={() => close(location.id)}
                title={t('app.finance.depositDialog.title')}
            />
            <Dialog.Content>
                <div className="flex flex-col gap-group pb-inset-surface">
                    <DefinitionList.Container>
                        <DefinitionList.Item
                            term={t('app.finance.depositDialog.name')}
                        >
                            <span className="flex items-center gap-related--fixed-8">
                                <DaoAvatar name={name} size="sm" src={avatar} />
                                {name}
                            </span>
                        </DefinitionList.Item>
                        <DefinitionList.Item
                            term={t('app.finance.depositDialog.network')}
                        >
                            <span className="flex items-center gap-related--fixed-8">
                                <Avatar alt="" size="sm" src={networkLogo} />
                                {networkName}
                            </span>
                        </DefinitionList.Item>
                    </DefinitionList.Container>
                    <div className="flex flex-col gap-tight rounded-xl bg-surface-secondary p-inset-surface-flat">
                        <p className="type-supporting--compact-detail text-surface-secondary">
                            {t('app.finance.depositDialog.address')}
                        </p>
                        <div className="flex items-center gap-related">
                            <p className="min-w-0 type-supporting--compact-detail break-all text-surface-primary">
                                {address}
                            </p>
                            <Clipboard copyValue={address} />
                        </div>
                    </div>
                </div>
            </Dialog.Content>
        </>
    );
};
