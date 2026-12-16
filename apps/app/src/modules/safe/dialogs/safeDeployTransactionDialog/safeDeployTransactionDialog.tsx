'use client';

import {
    DaoDataListItem,
    type IInputFileAvatarValue,
    invariant,
} from '@aragon/gov-ui-kit';
import { useCallback, useMemo, useState } from 'react';
import type { TransactionReceipt } from 'viem';
import safeWallet from '@/assets/images/safeWallet.png';
import { publishDaoDialogUtils } from '@/modules/createDao/dialogs/publishDaoDialog/publishDaoDialogUtils';
import type { Network } from '@/shared/api/daoService';
import type { IDialogComponentProps } from '@/shared/components/dialogProvider';
import type { IResourcesInputResource } from '@/shared/components/forms/resourcesInput';
import {
    type ITransactionDialogStep,
    type ITransactionDialogStepMeta,
    TransactionDialog,
    TransactionDialogStep,
} from '@/shared/components/transactionDialog';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { usePinMetadata } from '@/shared/hooks/usePinMetadata';
import { useStepper } from '@/shared/hooks/useStepper';
import { ipfsUtils } from '@/shared/utils/ipfsUtils';
import { monitoringUtils } from '@/shared/utils/monitoringUtils';
import { safeDeploymentUtils } from '../../utils/safeDeploymentUtils';

export enum SafeDeployTransactionStep {
    PIN_METADATA = 'PIN_METADATA',
}

export interface ISafeDeployTransactionDialogCreatedSafe {
    /**
     * Network the Safe is deployed on.
     */
    network: Network;
    /**
     * Address of the deployed Safe.
     */
    address: string;
    /**
     * IPFS URI of the Safe logo, when one was uploaded.
     */
    avatarUri?: string;
    /**
     * IPFS URI of the metadata of the Safe (name, description, links and logo) pinned before the deployment.
     */
    metadataUri: string;
}

export interface ISafeDeployTransactionDialogParams {
    /**
     * Network to deploy the Safe on.
     */
    network: Network;
    /**
     * Name the user gave to the Safe.
     */
    name: string;
    description?: string;
    avatar?: IInputFileAvatarValue;
    /**
     * Links the user gave to the Safe.
     */
    resources: IResourcesInputResource[];
    /**
     * Addresses of the Safe owners.
     */
    owners: string[];
    /**
     * Number of owner approvals a Safe transaction needs.
     */
    threshold: number;
    /**
     * Called when the user finishes the confirmed deployment.
     */
    onCreated: (safe: ISafeDeployTransactionDialogCreatedSafe) => void;
}

export interface ISafeDeployTransactionDialogProps
    extends IDialogComponentProps<ISafeDeployTransactionDialogParams> {}

type SafeAddressRead =
    | { status: 'pending' | 'error'; receipt: TransactionReceipt }
    | { status: 'success'; receipt: TransactionReceipt; address: string };

export const SafeDeployTransactionDialog: React.FC<
    ISafeDeployTransactionDialogProps
> = (props) => {
    const { location } = props;
    invariant(
        location.params != null,
        'SafeDeployTransactionDialog: required parameters must be set.',
    );
    const {
        network,
        name,
        description,
        avatar,
        resources,
        owners,
        threshold,
        onCreated,
    } = location.params;

    const { t } = useTranslations();
    const translationKey = 'app.safe.safeDeployTransactionDialog';

    // A new salt keeps two deployments with the same signers from sharing one address.
    const [saltNonce] = useState(() => {
        const random = crypto.getRandomValues(new Uint32Array(1))[0];
        return ((BigInt(Date.now()) << BigInt(32)) | BigInt(random)).toString();
    });
    const [predictedAddress, setPredictedAddress] = useState<string>();
    const [addressRead, setAddressRead] = useState<SafeAddressRead>();

    const stepper = useStepper<
        ITransactionDialogStepMeta,
        SafeDeployTransactionStep | TransactionDialogStep
    >({
        initialActiveStep: SafeDeployTransactionStep.PIN_METADATA,
    });

    // The Safe's details are pinned as one JSON, shaped like the metadata of an Aragon account, before the deployment
    // is prepared: a retried preparation or signature never pins them again.
    const buildMetadata = useCallback(
        (avatarCid?: string) =>
            publishDaoDialogUtils.prepareMetadata(
                { name, description: description ?? '', resources },
                avatarCid,
            ),
        [name, description, resources],
    );

    const {
        pinMetadata,
        status: pinningStatus,
        metadataCid,
        avatarCid,
    } = usePinMetadata({
        buildMetadata,
        avatarFile: avatar?.file,
        onSuccess: stepper.nextStep,
    });

    const customSteps: ITransactionDialogStep<SafeDeployTransactionStep>[] =
        useMemo(
            () => [
                {
                    id: SafeDeployTransactionStep.PIN_METADATA,
                    order: 0,
                    meta: {
                        label: t(
                            `app.createDao.publishDaoDialog.step.${SafeDeployTransactionStep.PIN_METADATA}.label`,
                        ),
                        errorLabel: t(
                            `app.createDao.publishDaoDialog.step.${SafeDeployTransactionStep.PIN_METADATA}.errorLabel`,
                        ),
                        state: pinningStatus,
                        action: pinMetadata,
                        auto: true,
                    },
                },
            ],
            [t, pinMetadata, pinningStatus],
        );

    const handlePrepareTransaction = async () => {
        invariant(
            metadataCid != null,
            'SafeDeployTransactionDialog: metadata not pinned for prepare transaction step.',
        );
        const { address, transaction } =
            await safeDeploymentUtils.buildDeployment({
                network,
                owners,
                threshold,
                saltNonce,
            });
        setPredictedAddress(address);

        return transaction;
    };

    // The address is read from the receipt instead of using predictedAddress: when the user cancels in the wallet, viem
    // resolves with the replacement's receipt, which is successful but deploys nothing.
    const handleReadAddress = async (receipt: TransactionReceipt) => {
        setAddressRead({ status: 'pending', receipt });
        try {
            const address = await safeDeploymentUtils.getSafeAddress(receipt);
            setAddressRead({ status: 'success', receipt, address });
        } catch (error) {
            monitoringUtils.logError(error, {
                context: { network, hash: receipt.transactionHash },
            });
            setAddressRead({ status: 'error', receipt });
        }
    };

    // A confirmed transaction is not enough: the confirm step only succeeds once the Safe address is read.
    const steps = stepper.steps.map((step) => {
        const isConfirmed =
            step.id === TransactionDialogStep.CONFIRM &&
            step.meta.state === 'success';

        if (!isConfirmed) {
            return step;
        }

        if (addressRead?.status === 'error') {
            const retryReadAddress = () =>
                void handleReadAddress(addressRead.receipt);

            return {
                ...step,
                meta: {
                    ...step.meta,
                    state: 'error' as const,
                    errorLabel: t(`${translationKey}.addressError`),
                    action: retryReadAddress,
                },
            };
        }

        return {
            ...step,
            meta: {
                ...step.meta,
                state: addressRead?.status ?? 'pending',
                action: undefined,
            },
        };
    });

    const handleCreated = (receipt: TransactionReceipt) => {
        const metadataUri = ipfsUtils.cidToUri(metadataCid);
        invariant(
            addressRead?.status === 'success' &&
                addressRead.receipt.transactionHash ===
                    receipt.transactionHash &&
                metadataUri != null,
            'SafeDeployTransactionDialog: the receipt has no deployed Safe.',
        );
        onCreated({
            network,
            address: addressRead.address,
            metadataUri,
            ...(avatarCid != null && {
                avatarUri: ipfsUtils.cidToUri(avatarCid),
            }),
        });
    };

    return (
        <TransactionDialog<SafeDeployTransactionStep>
            customSteps={customSteps}
            description={t(`${translationKey}.description`)}
            dialogId={location.id}
            network={network}
            onSuccess={handleReadAddress}
            prepareTransaction={handlePrepareTransaction}
            preventCloseWhileBusy={true}
            stepper={{ ...stepper, steps }}
            submitLabel={t(`${translationKey}.submit`)}
            successLink={{
                label: t(`${translationKey}.success`),
                onClick: handleCreated,
            }}
            title={t(`${translationKey}.title`)}
        >
            {/* The predicted address does not exist yet: nothing to name or explore, so no popover. */}
            <DaoDataListItem.Structure
                address={predictedAddress}
                addressPopover={false}
                description={description}
                logoSrc={avatar?.url ?? safeWallet.src}
                name={name}
                network={networkDefinitions[network].name}
            />
        </TransactionDialog>
    );
};
