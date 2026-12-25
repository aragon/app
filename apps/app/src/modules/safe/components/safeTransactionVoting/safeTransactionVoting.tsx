'use client';

import {
    AlertCard,
    AlertInline,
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
import type { Network } from '@/shared/api/daoService';
import {
    useSafeInfo,
    useSafePendingTransaction,
    useSafePendingTransactions,
} from '@/shared/api/safeService';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { useDaoChain } from '@/shared/hooks/useDaoChain';
import { SafeDialogId } from '../../constants/safeDialogId';
import {
    safeBodyPollInterval,
    safeQueueReadLimit,
} from '../../constants/safeQueries';
import type { ISafeApproveTransactionDialogParams } from '../../dialogs/safeApproveTransactionDialog';
import type { ISafeCreateTransactionDialogParams } from '../../dialogs/safeCreateTransactionDialog';
import type { ISafeExecuteTransactionDialogParams } from '../../dialogs/safeExecuteTransactionDialog';
import { useIsContractWallet } from '../../hooks/useIsContractWallet';
import { useSafeGasRefund } from '../../hooks/useSafeGasRefund';
import { useSafeOwnerGuard } from '../../hooks/useSafeOwnerGuard';
import { useSafeTransactionWarnings } from '../../hooks/useSafeTransactionWarnings';
import {
    type ISafeAction,
    SafeActionBlockedReason,
    SafeLifecycleState,
} from '../../types';
import { safeSettingsUtils } from '../../utils/safeSettingsUtils';
import { safeTransactionDetailsUtils } from '../../utils/safeTransactionDetailsUtils';
import { safeTransactionLifecycleUtils } from '../../utils/safeTransactionLifecycleUtils';
import { safeTransactionUtils } from '../../utils/safeTransactionUtils';
import { SafeTransactionWarningTooltip } from '../safeTransactionWarningTooltip';
import { SafeVoteList } from '../safeVoteList';
import { SafeVotingBreakdown } from '../safeVotingBreakdown';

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

// A disconnected viewer is offered the action and asked to connect first; one that is not an owner is told why it
// cannot take it.
const isOffered = ({ blockedReason }: ISafeAction) =>
    blockedReason == null ||
    blockedReason === SafeActionBlockedReason.WALLET_REQUIRED ||
    blockedReason === SafeActionBlockedReason.NOT_OWNER;

/**
 * Confirmation progress, confirming owners and Safe settings of a queued Safe transaction, with the actions the
 * connected owner can take on it: confirm it, execute it once it holds enough confirmations on the current nonce, or
 * reject it by signing the rejection of its nonce. A rejection already queued on that nonce is reported with its
 * approvals. The state and the actions come from `safeTransactionLifecycleUtils`.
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
    const { check: checkOwner } = useSafeOwnerGuard({ network, safeAddress });
    const { buildEntityUrl } = useDaoChain({ network });
    const isContractWallet = useIsContractWallet({
        address: connectedAddress,
        network,
    });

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

    const chainId = networkDefinitions[network].id;
    const isRejectable =
        transaction != null &&
        !safeTransactionUtils.isRejection({
            safeTxHash: transaction.safeTxHash,
            nonce: transaction.nonce,
            safeAddress,
            chainId,
        });

    // The queue holds the rejection of the transaction once an owner signed one.
    const { data: queue, isLoading: isQueueLoading } =
        useSafePendingTransactions(
            {
                urlParams: { network, address: safeAddress },
                queryParams: { limit: safeQueueReadLimit },
            },
            { ...queryOptions, enabled: isRejectable },
        );

    const warnings = useSafeTransactionWarnings({
        network,
        safeAddress,
        transaction: transaction ?? undefined,
    });
    const gasRefund = useSafeGasRefund({
        network,
        transaction: transaction ?? undefined,
    });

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
            <Card className="flex w-full flex-col border border-surface-secondary p-inset-surface shadow-raised">
                <AlertInline
                    message={t(`${translationKey}.loadError`)}
                    variant="critical"
                />
            </Card>
        );
    }

    const isLoading = safeInfo == null || transaction == null;
    const owners = safeInfo?.owners ?? [];

    // A queue longer than one read can hold a rejection that is not in it, so its competitors are not known.
    const competitors =
        transaction != null && queue?.next === null
            ? safeTransactionUtils.getNonceCompetitors({
                  transactions: queue.results,
                  transaction,
              })
            : undefined;

    const lifecycle =
        safeInfo == null || transaction == null
            ? undefined
            : safeTransactionLifecycleUtils.getLifecycle({
                  transaction,
                  safe: { ...safeInfo, address: safeAddress, chainId },
                  competitors,
                  wallet:
                      connectedAddress == null
                          ? undefined
                          : { address: connectedAddress, isContractWallet },
                  // The dialog follows an execution already sent, so the card keeps offering to open it.
                  hasPendingExecution: false,
              });

    const signers =
        lifecycle?.approvals.confirmations.map(({ owner }) => owner) ?? [];

    const isOutcomeUnknown =
        lifecycle?.state === SafeLifecycleState.OUTCOME_UNKNOWN;
    const isWaitingForNonce =
        lifecycle?.state === SafeLifecycleState.AWAITING_EXECUTION &&
        !lifecycle.slot.isNext;

    // Once the nonce is used, its rejection has nothing left to cancel.
    const rejection = isOutcomeUnknown ? undefined : lifecycle?.slot.rejection;

    const openApproveDialog = (
        params: Omit<
            ISafeApproveTransactionDialogParams,
            'network' | 'safeAddress'
        >,
    ) =>
        checkOwner({
            action: params.action,
            onSuccess: () =>
                open(SafeDialogId.APPROVE_TRANSACTION, {
                    params: { network, safeAddress, ...params },
                }),
        });

    const openExecuteDialog = () => {
        const params: ISafeExecuteTransactionDialogParams = {
            network,
            safeAddress,
            safeTxHash,
            onSafeStateChange,
        };

        checkWalletConnection({
            onSuccess: () => open(SafeDialogId.EXECUTE_TRANSACTION, { params }),
        });
    };

    const openRejectionDialog = (rejectedNonce: string) => {
        // A rejection already queued takes one more approval instead of being queued again.
        if (rejection != null) {
            openApproveDialog({
                action: 'reject',
                safeTxHash: rejection.safeTxHash,
                onSafeStateChange: onRejectionSigned,
            });
            return;
        }

        const params: ISafeCreateTransactionDialogParams = {
            network,
            safeAddress,
            rejectedNonce,
            onCreated: onRejectionSigned,
        };

        checkOwner({
            action: 'reject',
            onSuccess: () => open(SafeDialogId.CREATE_TRANSACTION, { params }),
        });
    };

    // The technical details of the transaction are listed with the settings of the Safe until they get a place of
    // their own.
    const settings =
        safeInfo == null || transaction == null
            ? []
            : [
                  ...(gasRefund == null
                      ? []
                      : [
                            {
                                term: t('app.safe.safeGasRefund.term'),
                                definition: gasRefund,
                            },
                        ]),
                  safeSettingsUtils.addressRow({
                      address: safeAddress,
                      safeHref: buildEntityUrl({
                          type: ChainEntityType.ADDRESS,
                          id: safeAddress,
                      }),
                      version: safeInfo.version,
                      t,
                  }),
                  ...safeSettingsUtils.liveConfigurationRows({ safeInfo, t }),
                  ...safeTransactionDetailsUtils.getRows({
                      transaction,
                      safeAddress,
                      safeVersion: safeInfo.version,
                      chainId,
                      t,
                  }),
              ];

    const renderMainButton = (params: {
        label: string;
        onClick: () => void;
        disabled?: boolean;
    }) => {
        const { label, onClick, disabled } = params;
        const hasWarning = warnings.length > 0;
        const button = (
            <Button
                className="w-full md:w-fit"
                disabled={disabled}
                onClick={onClick}
                size="md"
                variant={hasWarning ? 'warning' : 'primary'}
            >
                {label}
            </Button>
        );

        return hasWarning ? (
            <SafeTransactionWarningTooltip warnings={warnings}>
                {button}
            </SafeTransactionWarningTooltip>
        ) : (
            button
        );
    };

    const renderAction = () => {
        if (isOutcomeUnknown) {
            return (
                <AlertInline
                    message={t(`${translationKey}.outcomeUnknown`)}
                    variant="warning"
                />
            );
        }

        const { state, actions } = lifecycle ?? {};

        if (actions == null) {
            return null;
        }

        // While the transaction waits for its nonce it cannot execute, but it still takes approvals.
        if (
            state === SafeLifecycleState.AWAITING_CONFIRMATIONS ||
            (isWaitingForNonce && isOffered(actions.approve))
        ) {
            return isOffered(actions.approve) ? (
                renderMainButton({
                    label: t(`${translationKey}.approve`),
                    onClick: () =>
                        openApproveDialog({
                            action: 'approve',
                            safeTxHash,
                            onSafeStateChange,
                        }),
                })
            ) : (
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

        return state === SafeLifecycleState.AWAITING_EXECUTION
            ? renderMainButton({
                  label: t(`${translationKey}.execute`),
                  disabled: !isOffered(actions.execute),
                  onClick: openExecuteDialog,
              })
            : null;
    };

    const renderRejectAction = () => {
        if (transaction == null || lifecycle == null) {
            return null;
        }

        const { reject } = lifecycle.actions;

        switch (reject.blockedReason) {
            case SafeActionBlockedReason.NONCE_USED:
            case SafeActionBlockedReason.IS_REJECTION:
                return null;
            case SafeActionBlockedReason.ALREADY_APPROVED:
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
            default:
                return (
                    <Button
                        className="w-full md:w-fit"
                        disabled={!isOffered(reject)}
                        onClick={() => openRejectionDialog(transaction.nonce)}
                        size="md"
                        variant="critical"
                    >
                        {t(`${translationKey}.reject`)}
                    </Button>
                );
        }
    };

    // Why an action is disabled, where neither its label nor another alert says so.
    const blockedReasons = [
        lifecycle?.state === SafeLifecycleState.AWAITING_EXECUTION
            ? lifecycle.actions.execute.blockedReason
            : undefined,
        lifecycle?.actions.reject.blockedReason,
    ];
    const isContractWalletBlocked = blockedReasons.includes(
        SafeActionBlockedReason.CONTRACT_WALLET_UNSUPPORTED,
    );
    const isQueueUnknown =
        !isQueueLoading &&
        blockedReasons.includes(SafeActionBlockedReason.QUEUE_UNKNOWN);

    const action = renderAction();

    return (
        <Card className="flex w-full flex-col border border-surface-secondary p-inset-surface shadow-raised">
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
                <SafeVotingBreakdown
                    approvalsAmount={signers.length}
                    membersCount={isLoading ? undefined : owners.length}
                    minApprovals={safeInfo?.threshold ?? 0}
                >
                    {isWaitingForNonce &&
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
                                                safeTransactionUtils.countCurrentOwnerApprovals(
                                                    {
                                                        transaction: rejection,
                                                        owners,
                                                    },
                                                ),
                                            threshold: safeInfo.threshold,
                                            nonce: rejection.nonce,
                                        },
                                    )}
                                </p>
                            </AlertCard>
                        </div>
                    )}
                    {action != null && (
                        <div className="flex flex-col gap-related pt-section">
                            <div className="flex flex-col items-start gap-related md:flex-row md:items-center">
                                {action}
                                {renderRejectAction()}
                            </div>
                            {isContractWalletBlocked && (
                                <AlertInline
                                    message={t(
                                        `${translationKey}.contractWalletUnsupported`,
                                    )}
                                    variant="info"
                                />
                            )}
                            {isQueueUnknown && (
                                <AlertInline
                                    message={t(
                                        `${translationKey}.queueUnknown`,
                                    )}
                                    variant="warning"
                                />
                            )}
                        </div>
                    )}
                </SafeVotingBreakdown>
                <ProposalVoting.Votes>
                    <SafeVoteList
                        connectedAddress={connectedAddress}
                        isLoading={isLoading}
                        signers={signers}
                    />
                </ProposalVoting.Votes>
                <ProposalVoting.Details settings={settings} />
            </Tabs.Root>
        </Card>
    );
};
