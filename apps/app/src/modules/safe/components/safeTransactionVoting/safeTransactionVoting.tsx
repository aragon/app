'use client';

import {
    AddressDisplayBoundary,
    AlertCard,
    AlertInline,
    addressUtils,
    Button,
    Card,
    ChainEntityType,
    IconType,
    ProposalVoting,
    ProposalVotingTab,
    Tabs,
    useGukModulesContext,
} from '@aragon/gov-ui-kit';
import { useConnectedWalletGuard } from '@/modules/application/hooks/useConnectedWalletGuard';
import { useWalletAccount } from '@/modules/application/hooks/useWalletAccount';
import { SafeMultisigProposalVotingBreakdownView } from '@/plugins/safeMultisigPlugin/components/safeMultisigProposalVotingBreakdown';
import { SafeMultisigVoteListView } from '@/plugins/safeMultisigPlugin/components/safeMultisigVoteList';
import {
    safeBodyPollInterval,
    safeQueueReadLimit,
} from '@/plugins/safeMultisigPlugin/constants';
import { safeMultisigSettingsUtils } from '@/plugins/safeMultisigPlugin/utils/safeMultisigSettingsUtils';
import type { Network } from '@/shared/api/daoService';
import {
    type ISafeMultisigTransaction,
    useSafeInfo,
    useSafePendingTransaction,
    useSafePendingTransactions,
} from '@/shared/api/safeService';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { useDaoChain } from '@/shared/hooks/useDaoChain';
import { SafeDialogId } from '../../constants/safeDialogId';
import type { ISafeCreateTransactionDialogParams } from '../../dialogs/safeCreateTransactionDialog';
import type { ISafeTransactionDialogParams } from '../../dialogs/safeTransactionDialog';
import { SafeApprovalReadiness } from '../../types';
import { safeTransactionUtils } from '../../utils/safeTransactionUtils';

export interface ISafeTransactionVotingProps {
    /**
     * Network the Safe is deployed on.
     */
    network: Network;
    /**
     * Address of the Safe the transaction belongs to.
     */
    safeAddress: string;
    /**
     * Hash of the queued Safe transaction.
     */
    safeTxHash: string;
    /**
     * Called once the transaction has been confirmed or executed, for the caller to refresh the queries it owns.
     */
    onSafeStateChange?: () => void;
    /**
     * Called once the connected owner has signed the rejection of the transaction, which queues next to the
     * transaction and leaves it as it is, for the caller to refresh the queries it owns.
     */
    onRejectionSigned?: () => void;
}

const translationKey = 'app.safe.safeTransactionVoting';

/**
 * Confirmation progress, confirming owners and Safe settings of a queued Safe transaction, with the actions the
 * connected owner can take on it: confirm it, execute it once it holds enough confirmations on the current nonce, or
 * reject it by signing the rejection of its nonce. A rejection already queued on that nonce is reported with its
 * approvals.
 */
export const SafeTransactionVoting: React.FC<ISafeTransactionVotingProps> = (
    props,
) => {
    const {
        network,
        safeAddress,
        safeTxHash,
        onSafeStateChange,
        onRejectionSigned,
    } = props;

    const { t } = useTranslations();
    const { copy } = useGukModulesContext();
    const { open } = useDialogContext();
    const { address: connectedAddress } = useWalletAccount();
    const { check: checkWalletConnection } = useConnectedWalletGuard();
    const { buildEntityUrl } = useDaoChain({ network });

    // Owners confirm from anywhere, so both reads poll at the Safe body card's cadence.
    const queryOptions = { refetchInterval: safeBodyPollInterval };
    const { data: safeInfo, isError: isSafeInfoError } = useSafeInfo(
        { urlParams: { network, address: safeAddress } },
        queryOptions,
    );
    const { data: transaction, isError: isTransactionError } =
        useSafePendingTransaction(
            {
                urlParams: { network, address: safeAddress, safeTxHash },
                queryParams: { limit: safeQueueReadLimit },
            },
            queryOptions,
        );

    const isRejection = (candidate: ISafeMultisigTransaction) =>
        safeTransactionUtils.isRejection({
            safeTxHash: candidate.safeTxHash,
            nonce: candidate.nonce,
            safeAddress,
            chainId: networkDefinitions[network].id,
        });
    const isRejectable = transaction != null && !isRejection(transaction);

    // The queue holds the rejection of the transaction once an owner signed one.
    const { data: queue } = useSafePendingTransactions(
        {
            urlParams: { network, address: safeAddress },
            queryParams: { limit: safeQueueReadLimit },
        },
        { ...queryOptions, enabled: isRejectable },
    );

    // Once executed, the transaction leaves the queue before the transaction list refreshes: it has nothing left to
    // confirm, so the card is not rendered rather than showing a misleading empty state.
    if (transaction === null) {
        return null;
    }

    // A failed poll keeps the data already read, so only a read that never succeeded is reported.
    if (
        (safeInfo == null && isSafeInfoError) ||
        (transaction == null && isTransactionError)
    ) {
        return (
            <Card className="flex w-full flex-col border border-surface-secondary p-inset-surface shadow-surface-sm">
                <AlertInline
                    message={t(`${translationKey}.loadError`)}
                    variant="critical"
                />
            </Card>
        );
    }

    const isLoading = safeInfo == null || transaction == null;
    const owners = safeInfo?.owners ?? [];

    // The same confirmations the readiness counts, so the progress, the voters and the actions always agree.
    const signers =
        transaction == null
            ? []
            : safeTransactionUtils
                  .getCurrentOwnerConfirmations({ transaction, owners })
                  .map(({ owner }) => owner);

    const readiness =
        safeInfo == null || transaction == null
            ? undefined
            : safeTransactionUtils.getApprovalReadiness({
                  currentNonce: safeInfo.nonce,
                  owners: safeInfo.owners,
                  threshold: safeInfo.threshold,
                  transaction,
              });

    const isConnected = connectedAddress != null;
    const isOwner = owners.some((owner) =>
        addressUtils.isAddressEqual(owner, connectedAddress),
    );
    const hasConfirmed = signers.some((signer) =>
        addressUtils.isAddressEqual(signer, connectedAddress),
    );

    // A disconnected viewer is offered the action and asked to connect first; a connected wallet that is not an owner
    // has nothing to sign or execute.
    const canAct = !isConnected || isOwner;

    const openTransactionDialog = () => {
        const params: ISafeTransactionDialogParams = {
            network,
            safeAddress,
            safeTxHash,
            onSafeStateChange,
        };

        checkWalletConnection({
            onSuccess: () => open(SafeDialogId.TRANSACTION, { params }),
        });
    };

    // A transaction is rejected while it can still execute, and a rejection is not rejected in turn: its rejection
    // would be the very same transaction.
    const isRejectableNow =
        isRejectable &&
        safeInfo != null &&
        safeTransactionUtils.isTransactionLive({
            transaction,
            currentNonce: safeInfo.nonce,
        });

    // A nonce has one rejection, so an owner rejecting a transaction that already has one approves that rejection.
    const rejection =
        isRejectableNow && queue != null
            ? safeTransactionUtils
                  .getNonceCompetitors({
                      transactions: queue.results,
                      transaction,
                  })
                  .find(isRejection)
            : undefined;
    const rejectionSigners =
        rejection == null
            ? []
            : safeTransactionUtils
                  .getCurrentOwnerConfirmations({
                      transaction: rejection,
                      owners,
                  })
                  .map(({ owner }) => owner);
    const hasRejected = rejectionSigners.some((signer) =>
        addressUtils.isAddressEqual(signer, connectedAddress),
    );

    const openRejectionDialog = (rejectedNonce: string) => {
        const params: ISafeCreateTransactionDialogParams = {
            network,
            safeAddress,
            rejectedNonce,
            onCreated: onRejectionSigned,
        };

        checkWalletConnection({
            onSuccess: () => open(SafeDialogId.CREATE_TRANSACTION, { params }),
        });
    };

    const settings =
        safeInfo == null
            ? []
            : safeMultisigSettingsUtils.parseSettings({
                  address: safeAddress,
                  safeHref: buildEntityUrl({
                      type: ChainEntityType.ADDRESS,
                      id: safeAddress,
                  }),
                  version: safeInfo.version,
                  safeInfo,
                  t,
              });

    const renderActions = () => {
        if (readiness === SafeApprovalReadiness.AWAITING_APPROVALS) {
            if (hasConfirmed) {
                return (
                    <Button
                        className="w-full md:w-fit"
                        disabled={true}
                        iconLeft={IconType.CHECKMARK}
                        size="md"
                        variant="secondary"
                    >
                        {t(`${translationKey}.approved`)}
                    </Button>
                );
            }

            return canAct ? (
                <Button
                    className="w-full md:w-fit"
                    onClick={openTransactionDialog}
                    size="md"
                    variant="primary"
                >
                    {t(`${translationKey}.approve`)}
                </Button>
            ) : null;
        }

        if (
            readiness === SafeApprovalReadiness.READY_TO_EXECUTE ||
            readiness === SafeApprovalReadiness.WAITING_FOR_NONCE
        ) {
            return canAct ? (
                <Button
                    className="w-full md:w-fit"
                    disabled={
                        readiness === SafeApprovalReadiness.WAITING_FOR_NONCE
                    }
                    onClick={openTransactionDialog}
                    size="md"
                    variant="primary"
                >
                    {t(`${translationKey}.execute`)}
                </Button>
            ) : null;
        }

        if (readiness === SafeApprovalReadiness.SUPERSEDED) {
            return (
                <AlertInline
                    message={t(`${translationKey}.superseded`)}
                    variant="warning"
                />
            );
        }

        return null;
    };

    const renderRejectAction = () => {
        if (!(canAct && isRejectableNow)) {
            return null;
        }

        if (hasRejected) {
            return (
                <Button
                    className="w-full md:w-fit"
                    disabled={true}
                    iconLeft={IconType.CHECKMARK}
                    size="md"
                    variant="secondary"
                >
                    {t(`${translationKey}.rejected`)}
                </Button>
            );
        }

        return (
            <Button
                className="w-full md:w-fit"
                onClick={() => openRejectionDialog(transaction.nonce)}
                size="md"
                variant="critical"
            >
                {t(`${translationKey}.reject`)}
            </Button>
        );
    };

    const actions = renderActions();

    // Approving or rejecting a Safe transaction is a decision surface: addresses show their name and full address
    // together.
    return (
        <AddressDisplayBoundary>
            <Card className="flex w-full flex-col border border-surface-secondary p-inset-surface shadow-surface-sm">
                <Tabs.Root
                    className="flex w-full flex-col gap-group-stepped"
                    defaultValue={ProposalVotingTab.BREAKDOWN}
                >
                    <Tabs.List>
                        {Object.values(ProposalVotingTab).map((tab) => (
                            <Tabs.Trigger
                                key={tab}
                                label={copy.proposalVotingTabs[tab]}
                                value={tab}
                            />
                        ))}
                    </Tabs.List>
                    <SafeMultisigProposalVotingBreakdownView
                        approvalsAmount={signers.length}
                        membersCount={isLoading ? undefined : owners.length}
                        minApprovals={safeInfo?.threshold ?? 0}
                    >
                        {readiness ===
                            SafeApprovalReadiness.WAITING_FOR_NONCE &&
                            safeInfo != null &&
                            transaction != null && (
                                <div className="pt-section">
                                    <AlertCard
                                        message={t(
                                            `${translationKey}.waitingForNonce.title`,
                                            { currentNonce: safeInfo.nonce },
                                        )}
                                        variant="warning"
                                    >
                                        <p>
                                            {t(
                                                `${translationKey}.waitingForNonce.description`,
                                                { nonce: transaction.nonce },
                                            )}
                                        </p>
                                    </AlertCard>
                                </div>
                            )}
                        {rejection != null && safeInfo != null && (
                            <div className="pt-section">
                                <AlertCard
                                    message={t(
                                        `${translationKey}.rejectionQueued.title`,
                                    )}
                                    variant="warning"
                                >
                                    <p>
                                        {t(
                                            `${translationKey}.rejectionQueued.description`,
                                            {
                                                approvals:
                                                    rejectionSigners.length,
                                                threshold: safeInfo.threshold,
                                                nonce: rejection.nonce,
                                            },
                                        )}
                                    </p>
                                </AlertCard>
                            </div>
                        )}
                        {actions != null && (
                            <div className="flex flex-col items-start gap-related pt-section md:flex-row md:items-center">
                                {actions}
                                {renderRejectAction()}
                            </div>
                        )}
                    </SafeMultisigProposalVotingBreakdownView>
                    <ProposalVoting.Votes>
                        <SafeMultisigVoteListView
                            connectedAddress={connectedAddress}
                            isLoading={isLoading}
                            signers={signers}
                        />
                    </ProposalVoting.Votes>
                    <ProposalVoting.Details settings={settings} />
                </Tabs.Root>
            </Card>
        </AddressDisplayBoundary>
    );
};
