'use client';

import {
    Accordion,
    AddressNetworkProvider,
    AddressOutput,
    AssetTransfer,
    AvatarIcon,
    type AvatarIconVariant,
    addressUtils,
    DateFormat,
    formatterUtils,
    IconType,
    type ITagProps,
    NumberFormat,
    useGukModulesContext,
} from '@aragon/gov-ui-kit';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useState } from 'react';
import {
    type ITransactionTransfer,
    TransactionSide,
} from '@/modules/finance/api/financeService';
import { TransactionExecutionDetails } from '@/modules/finance/components/transactionExecutionDetails';
import {
    type ITransactionListItemProps,
    TransactionList,
} from '@/modules/finance/components/transactionList';
import { SafeExecutionDetails } from '@/modules/safe/components/safeExecutionDetails';
import { SafeTransactionSimulation } from '@/modules/safe/components/safeTransactionSimulation';
import { SafeTransactionVoting } from '@/modules/safe/components/safeTransactionVoting';
import { SafeTransactionWarningTooltip } from '@/modules/safe/components/safeTransactionWarningTooltip';
import { safeQueueReadLimit } from '@/modules/safe/constants/safeQueries';
import { useSafeTransactionWarnings } from '@/modules/safe/hooks/useSafeTransactionWarnings';
import { safeTransactionUtils } from '@/modules/safe/utils/safeTransactionUtils';
import type { IDao } from '@/shared/api/daoService';
import {
    useSafePendingTransaction,
    useSafePendingTransactions,
} from '@/shared/api/safeService';
import { ListItemSummary } from '@/shared/components/listItemSummary';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import {
    type IWorkspaceTransaction,
    type IWorkspaceTransactionExecution,
    type IWorkspaceTransactionPendingExecution,
    type IWorkspaceTransactionTransfer,
    WorkspaceQueryServiceKey,
} from '../../api/workspaceQueryService';
import {
    type IWorkspaceAccount,
    WorkspaceAccountType,
} from '../../api/workspaceService';
import { useWorkspaceAccountName } from '../../hooks/useWorkspaceAccountText';
import { workspaceTransactionUtils } from '../../utils/workspaceTransactionUtils';

export interface IWorkspaceTransactionListItemProps
    extends Pick<ITransactionListItemProps, 'index'> {
    /**
     * Transaction to render.
     */
    transaction: IWorkspaceTransaction;
    /**
     * Account the transaction belongs to. Its type decides how an execution is decoded and its name labels the
     * row, else its address.
     */
    account?: IWorkspaceAccount;
    /**
     * Value identifying the item in its accordion container. It must be unique within the container, which a
     * transaction ID alone is not when the same transfer is listed once per account.
     */
    value: string;
    /**
     * DAO the transaction belongs to. An execution of a DAO account cannot be expanded without it, as its actions are
     * decoded in the context of the DAO, so it is rendered as a block-explorer row instead. Its name, which already
     * carries the name the workspace gave the account (`useWorkspaceDaos`), labels the row of a DAO account.
     */
    dao?: IDao;
    /**
     * State of the other pending transactions queued on the nonce of a pending Safe transaction
     * (`workspaceTransactionUtils.getNonceRivalsState`), which changes when its rejection is signed.
     */
    nonceRivalsState?: string;
}

/**
 * Interval (in milliseconds) at which the transactions are refreshed while a Safe state change has not reached its row.
 * The backend indexes an execution within seconds, so a short interval shows it soon after. The refreshes read only the
 * backend store and spend no Safe API budget.
 */
const safeStateRefreshInterval = 2000;

/**
 * Number of refreshes after which a Safe state change that never reached its row stops being awaited: about two
 * minutes.
 */
const safeStateRefreshAttempts = 60;

/**
 * State of a transaction that a confirmation or an execution changes: the confirmations of a pending Safe transaction,
 * none once executed.
 */
const getSafeRowState = (transaction: IWorkspaceTransaction) =>
    workspaceTransactionUtils.isPendingExecution(transaction)
        ? `pending-${transaction.confirmations.toString()}`
        : 'executed';

/**
 * What a Safe state change is awaited on: the row itself after a confirmation or an execution, its nonce rivals after
 * a rejection, which queues next to the row and leaves it as it is.
 */
type SafeStateSubject = 'row' | 'nonceRivals';

type TransactionHeaderCopy = ReturnType<
    typeof useGukModulesContext
>['copy']['transactionDataListItemStructure'];

type TranslationFunction = ReturnType<typeof useTranslations>['t'];

interface ITransactionHeaderDisplay {
    /**
     * Icon of the transaction type.
     */
    icon: IconType;
    /**
     * Variant of the transaction type icon.
     */
    iconVariant: AvatarIconVariant;
    /**
     * Title of the transaction: its type for a transfer, the account it belongs to for an execution.
     */
    title: string;
    /**
     * Account of a transfer, displayed after its type in a muted tone ("at" or "from" the account).
     */
    titleAccount?: string;
    /**
     * Identifier displayed after the title of an execution: the slug of the proposal behind it or the nonce of its
     * Safe transaction, when known.
     */
    identifier?: string;
    /**
     * Token amount of a transfer, displayed on the right of the header.
     */
    value?: string;
    /**
     * Status of an execution, displayed on the right of the header.
     */
    status?: ITagProps;
}

/**
 * Kind of a row, deciding how its header is built and what it expands to, along with the data that kind needs.
 */
type WorkspaceTransactionRow =
    | {
          /**
           * Transfer of an asset, expanding to the transferred asset.
           */
          kind: 'transfer';
          /**
           * Transfer to render.
           */
          transaction: IWorkspaceTransactionTransfer;
      }
    | {
          /**
           * Safe transaction, executed or pending, expanding to the actions read from the Safe.
           */
          kind: 'safe';
          /**
           * Execution to render.
           */
          transaction:
              | IWorkspaceTransactionExecution
              | IWorkspaceTransactionPendingExecution;
          /**
           * Hash of the Safe transaction.
           */
          safeTxHash: string;
      }
    | {
          /**
           * Execution of a DAO account, expanding to its actions decoded in the context of the DAO.
           */
          kind: 'daoExecution';
          /**
           * Execution to render.
           */
          transaction: IWorkspaceTransactionExecution;
          /**
           * DAO the execution belongs to.
           */
          dao: IDao;
      }
    | {
          /**
           * Execution that cannot be decoded, rendered as a block-explorer row.
           */
          kind: 'explorerLink';
          /**
           * Execution to render.
           */
          transaction: IWorkspaceTransactionExecution;
      };

type ExecutionRow = Extract<
    WorkspaceTransactionRow,
    { kind: 'safe' | 'daoExecution' }
>;

interface IBuildExecutionDisplayParams {
    /**
     * Row of the execution to display.
     */
    row: ExecutionRow;
    /**
     * Whether the execution is the onchain rejection of its Safe nonce.
     */
    isRejection: boolean;
    /**
     * Slug of the proposal that triggered the execution, when known.
     */
    proposalSlug?: string;
    /**
     * Name of the account the execution belongs to.
     */
    accountName?: string;
    /**
     * Translation function.
     */
    t: TranslationFunction;
}

const getRow = (
    transaction: IWorkspaceTransaction,
    accountType?: WorkspaceAccountType,
    dao?: IDao,
): WorkspaceTransactionRow => {
    if (!workspaceTransactionUtils.isExecution(transaction)) {
        return { kind: 'transfer', transaction };
    }

    // A pending transaction only exists on a Safe, whatever the type of its account resolves to.
    if (workspaceTransactionUtils.isPendingExecution(transaction)) {
        return {
            kind: 'safe',
            transaction,
            safeTxHash: transaction.safeTxHash,
        };
    }

    const { safeTxHash } = transaction;
    if (accountType === WorkspaceAccountType.SAFE && safeTxHash != null) {
        return { kind: 'safe', transaction, safeTxHash };
    }

    return dao == null
        ? { kind: 'explorerLink', transaction }
        : { kind: 'daoExecution', transaction, dao };
};

const buildExecutionStatus = (
    execution: ExecutionRow['transaction'],
    t: TranslationFunction,
): ITagProps => {
    if (!workspaceTransactionUtils.isPendingExecution(execution)) {
        return execution.isSuccessful === false
            ? {
                  label: t(
                      'app.workspace.workspaceTransactionList.item.status.failed',
                  ),
                  variant: 'critical',
              }
            : {
                  label: t(
                      'app.workspace.workspaceTransactionList.item.status.executed',
                  ),
                  variant: 'success',
              };
    }

    const status = workspaceTransactionUtils.isExecutable(execution)
        ? 'executable'
        : 'active';

    return {
        label: t(
            `app.workspace.workspaceTransactionList.item.status.${status}`,
        ),
        variant: 'info',
    };
};

const buildExecutionDisplay = (
    params: IBuildExecutionDisplayParams,
): ITransactionHeaderDisplay => {
    const { row, isRejection, proposalSlug, accountName, t } = params;
    const { transaction } = row;

    // An execution is titled by its account and identified by the proposal behind it, whose key also tells the
    // processes of a DAO apart, else, for a Safe transaction, by its nonce. Without either it is identified by its
    // account alone, its status tag already saying it executed.
    const safeTransactionIdentifier =
        row.kind === 'safe' && transaction.nonce != null
            ? safeTransactionUtils.getIdentifier(transaction.nonce, accountName)
            : undefined;

    return {
        icon: isRejection ? IconType.CLOSE : IconType.BLOCKCHAIN_SMARTCONTRACT,
        iconVariant: isRejection ? 'critical' : 'neutral',
        title: accountName ?? transaction.account.address,
        identifier: proposalSlug?.toUpperCase() ?? safeTransactionIdentifier,
        status: buildExecutionStatus(transaction, t),
    };
};

const buildTransferDisplay = (
    transfer: ITransactionTransfer,
    headerCopy: TransactionHeaderCopy,
    accountLabel: string,
    t: TranslationFunction,
): ITransactionHeaderDisplay => {
    const isDeposit = transfer.side === TransactionSide.DEPOSIT;
    const formattedAmount = formatterUtils.formatNumber(transfer.value, {
        format: NumberFormat.TOKEN_AMOUNT_SHORT,
    });

    return {
        icon: isDeposit ? IconType.DEPOSIT : IconType.WITHDRAW,
        iconVariant: isDeposit ? 'success' : 'warning',
        title: isDeposit ? headerCopy.received : headerCopy.sent,
        titleAccount: t(
            `app.workspace.workspaceTransactionList.item.${isDeposit ? 'receivedAt' : 'sentFrom'}`,
            { account: accountLabel },
        ),
        value:
            formattedAmount == null
                ? '-'
                : `${formattedAmount} ${transfer.token.symbol}`,
    };
};

/**
 * Workspace transaction rendered as an expandable accordion item: executions expand to their summary and decoded actions
 * (read from the Safe of a Safe account, in the context of the DAO otherwise), transfers to the transferred asset.
 * Safe transactions still waiting to be executed are listed with their confirmation status and expand to their voting
 * card, where owners confirm, execute or reject them, and their Tenderly simulation, above their decoded actions. The
 * onchain rejection of a Safe nonce is listed as one and has neither actions nor a simulation. Must be rendered inside
 * an `<Accordion.Container />`.
 */
export const WorkspaceTransactionListItem: React.FC<
    IWorkspaceTransactionListItemProps
> = (props) => {
    const { transaction, value, index, account, dao, nonceRivalsState } = props;

    const { t } = useTranslations();
    const { copy } = useGukModulesContext();
    const headerCopy = copy.transactionDataListItemStructure;
    const queryClient = useQueryClient();

    const row = getRow(transaction, account?.type, dao);
    // Your name for the account, else the DAO's own, else what the address book knows.
    const accountName = useWorkspaceAccountName(
        transaction.account,
        dao?.name || undefined,
    );

    // Rows come from the backend store, which learns of a confirmation or a rejection once it syncs the Safe and of an
    // execution once it indexes the execution event: a single refresh right after the change usually reads the old
    // rows, so they are refreshed until the change reaches them or the attempts run out. Each change is awaited on
    // its own subject only, as the sync can drop the rivals of an executed transaction before its execution is indexed.
    const safeStates: Record<SafeStateSubject, string> = {
        row: getSafeRowState(transaction),
        nonceRivals: nonceRivalsState ?? '',
    };
    const [awaited, setAwaited] = useState<{
        subject: SafeStateSubject;
        state: string;
    }>();
    const awaitedSubjectState =
        awaited == null ? undefined : safeStates[awaited.subject];

    const refreshTransactions = useCallback(
        () =>
            void queryClient.invalidateQueries({
                queryKey: [WorkspaceQueryServiceKey.TRANSACTIONS],
            }),
        [queryClient],
    );

    useEffect(() => {
        if (awaited == null) {
            return;
        }

        // The change reached the rows. The wait ends here, as the rivals of a nonce can return to an earlier state.
        if (awaited.state !== awaitedSubjectState) {
            setAwaited(undefined);
            return;
        }

        let attempts = 0;
        const interval = setInterval(() => {
            attempts += 1;
            refreshTransactions();

            if (attempts >= safeStateRefreshAttempts) {
                clearInterval(interval);
                setAwaited(undefined);
            }
        }, safeStateRefreshInterval);

        return () => clearInterval(interval);
    }, [awaited, awaitedSubjectState, refreshTransactions]);

    const awaitSafeState = (subject: SafeStateSubject) => {
        setAwaited({ subject, state: safeStates[subject] });
        refreshTransactions();
    };

    // Read from the queue of the Safe, which its approval card shares, once for all the rows of that Safe.
    const isPending = workspaceTransactionUtils.isPendingExecution(transaction);
    const queueUrlParams = {
        network: transaction.network,
        address: transaction.account.address,
    };
    const queueQueryParams = { limit: safeQueueReadLimit };
    const { data: queue } = useSafePendingTransactions(
        { urlParams: queueUrlParams, queryParams: queueQueryParams },
        { enabled: isPending },
    );
    const listedTransaction = isPending
        ? queue?.results.find(
              ({ safeTxHash }) => safeTxHash === transaction.safeTxHash,
          )
        : undefined;
    // Only a transaction past the first page of the queue is read on its own.
    const { data: unlistedTransaction } = useSafePendingTransaction(
        {
            urlParams: {
                ...queueUrlParams,
                safeTxHash: isPending ? transaction.safeTxHash : '',
            },
            queryParams: queueQueryParams,
        },
        {
            enabled:
                isPending && queue?.next != null && listedTransaction == null,
        },
    );
    const queuedTransaction =
        listedTransaction ?? unlistedTransaction ?? undefined;
    const warnings = useSafeTransactionWarnings({
        network: transaction.network,
        safeAddress: transaction.account.address,
        transaction: queuedTransaction,
    });

    if (row.kind === 'explorerLink') {
        return (
            <TransactionList.Item index={index} transaction={row.transaction} />
        );
    }

    // A rejection shares the nonce, and so the identifier, of the transaction it rejects: the row says which one it is.
    const isRejection =
        row.kind === 'safe' &&
        row.transaction.nonce != null &&
        safeTransactionUtils.isRejection({
            safeTxHash: row.safeTxHash,
            nonce: row.transaction.nonce,
            safeAddress: row.transaction.account.address,
            chainId: networkDefinitions[row.transaction.network].id,
        });

    const {
        icon,
        iconVariant,
        title,
        titleAccount,
        identifier,
        status,
        value: amount,
    } = row.kind === 'transfer'
        ? buildTransferDisplay(
              row.transaction,
              headerCopy,
              accountName ??
                  addressUtils.truncateAddress(transaction.account.address),
              t,
          )
        : buildExecutionDisplay({
              row,
              isRejection,
              proposalSlug: row.transaction.proposalSlug,
              accountName,
              t,
          });

    const isAddressTitle = addressUtils.isAddress(title);
    const formattedDate = formatterUtils.formatDate(
        workspaceTransactionUtils.getTimestamp(transaction) * 1000,
        { format: DateFormat.YEAR_MONTH_DAY_TIME },
    );

    // The list mixes the accounts of several networks: each row names its addresses on the transaction's own network.
    return (
        <Accordion.Item value={value}>
            <AddressNetworkProvider
                chainId={networkDefinitions[row.transaction.network].id}
            >
                <Accordion.ItemHeader>
                    <ListItemSummary
                        avatar={
                            warnings.length > 0 ? (
                                <SafeTransactionWarningTooltip
                                    warnings={warnings}
                                />
                            ) : (
                                <AvatarIcon
                                    icon={icon}
                                    responsiveSize={{ md: 'md' }}
                                    variant={iconVariant}
                                />
                            )
                        }
                        description={
                            isRejection
                                ? t(
                                      'app.workspace.workspaceTransactionList.item.rejection',
                                      { date: formattedDate },
                                  )
                                : formattedDate
                        }
                        identifier={identifier}
                        tag={status}
                        title={
                            isAddressTitle ? (
                                // The header is the accordion trigger, so the address must not add a control of its
                                // own.
                                <AddressOutput
                                    address={title}
                                    chainId={
                                        networkDefinitions[
                                            row.transaction.network
                                        ].id
                                    }
                                    hasInteractiveAncestor={true}
                                />
                            ) : (
                                <>
                                    {title}
                                    {/* Inside the title, so a long account name truncates with it. */}
                                    {titleAccount != null && (
                                        <span className="text-surface-secondary">
                                            {' '}
                                            {titleAccount}
                                        </span>
                                    )}
                                </>
                            )
                        }
                        value={amount}
                    />
                </Accordion.ItemHeader>
                <Accordion.ItemContent>
                    {row.kind === 'transfer' && (
                        <AssetTransfer
                            assetAddress={row.transaction.token.address}
                            assetAmount={row.transaction.value}
                            assetFiatPrice={row.transaction.token.priceUsd}
                            assetIconSrc={row.transaction.token.logo}
                            assetName={row.transaction.token.name}
                            assetSymbol={row.transaction.token.symbol}
                            chainId={
                                networkDefinitions[row.transaction.network].id
                            }
                            recipient={{ address: row.transaction.toAddress }}
                            sender={{ address: row.transaction.fromAddress }}
                        />
                    )}
                    {row.kind === 'safe' && (
                        <div className="flex w-full flex-col gap-y-related--8-12">
                            {workspaceTransactionUtils.isPendingExecution(
                                row.transaction,
                            ) && (
                                <>
                                    <SafeTransactionVoting
                                        network={row.transaction.network}
                                        onRejectionSigned={() =>
                                            awaitSafeState('nonceRivals')
                                        }
                                        onSafeStateChange={() =>
                                            awaitSafeState('row')
                                        }
                                        safeAddress={
                                            row.transaction.account.address
                                        }
                                        safeTxHash={row.safeTxHash}
                                    />
                                    {/* A rejection performs no action, so it has nothing to simulate. */}
                                    {!isRejection && (
                                        <SafeTransactionSimulation
                                            actionCount={
                                                row.transaction.actionCount
                                            }
                                            network={row.transaction.network}
                                            safeAddress={
                                                row.transaction.account.address
                                            }
                                            safeTxHash={row.safeTxHash}
                                        />
                                    )}
                                </>
                            )}
                            <SafeExecutionDetails
                                isRejection={isRejection}
                                queuedTransaction={queuedTransaction}
                                safeAddress={row.transaction.account.address}
                                safeTxHash={row.safeTxHash}
                                transaction={row.transaction}
                            />
                        </div>
                    )}
                    {row.kind === 'daoExecution' && (
                        <div className="flex w-full flex-col gap-y-related--8-12">
                            <TransactionExecutionDetails
                                dao={row.dao}
                                transaction={row.transaction}
                            />
                        </div>
                    )}
                </Accordion.ItemContent>
            </AddressNetworkProvider>
        </Accordion.Item>
    );
};
