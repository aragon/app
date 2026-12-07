'use client';

import { TransactionDetailSummary } from '@aragon/gov-ui-kit';
import { useNormalizedProposalActions } from '@/modules/governance/hooks/useNormalizedProposalActions';
import {
    type IWorkspaceUrlParams,
    workspaceUrlUtils,
} from '@/modules/workspace/utils/workspaceUrlUtils';
import type { IDao } from '@/shared/api/daoService';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { daoUtils } from '@/shared/utils/daoUtils';
import {
    type ITransactionExecution,
    useTransactionActions,
} from '../../api/financeService';
import { transactionExecutionUtils } from '../../utils/transactionExecutionUtils';
import { TransactionExecutionActions } from '../transactionExecutionActions';

export interface ITransactionExecutionDetailsProps {
    /**
     * DAO that owns the transaction.
     */
    dao: IDao;
    /**
     * Execution transaction to display.
     */
    transaction: ITransactionExecution;
    /**
     * Workspace selection of the page, set when the details are rendered inside a workspace: the proposal link then
     * leads to the proposal page of the workspace account instead of the DAO page.
     */
    workspaceParams?: IWorkspaceUrlParams;
}

/**
 * Summary and decoded actions of a DAO execution transaction. It renders no layout of its own, so the transaction
 * detail dialog and the transaction list accordion can each lay it out in their own shell.
 */
export const TransactionExecutionDetails: React.FC<
    ITransactionExecutionDetailsProps
> = (props) => {
    const { dao, transaction, workspaceParams } = props;

    const { t } = useTranslations();

    const {
        data: actionData,
        isLoading,
        isError,
    } = useTransactionActions(
        {
            urlParams: {
                id: transaction.id,
                network: transaction.network,
            },
        },
        {
            refetchInterval:
                transactionExecutionUtils.getActionsRefetchInterval,
        },
    );

    const actions = transactionExecutionUtils.resolveActions(
        actionData,
        transaction.fromAddress,
    );
    const normalizedActions = useNormalizedProposalActions({
        actions,
        daoId: dao.id,
    });

    const chainId = networkDefinitions[transaction.network].id;
    const actionCount =
        actionData?.rawActions?.length ??
        actionData?.actionCount ??
        transaction.actionCount;
    const proposalSlug = actionData?.proposalSlug;
    const getProposalHref = (slug: string) =>
        workspaceParams == null
            ? daoUtils.getDaoUrl(dao, `proposals/${slug}`)
            : workspaceUrlUtils.getProposalUrl(
                  { network: dao.network, daoAddress: dao.address },
                  slug,
                  workspaceParams,
              );
    const proposalHref =
        proposalSlug != null ? getProposalHref(proposalSlug) : undefined;
    const executedByAddress = actionData?.executedBy ?? transaction.fromAddress;
    const executedBySource = actionData?.source ?? transaction.source;
    const sourcePlugin = transactionExecutionUtils.getSourcePlugin(
        executedBySource,
        dao,
    );
    const sourcePluginName =
        sourcePlugin != null ? daoUtils.getPluginName(sourcePlugin) : undefined;
    // Always show the executor as the (truncated, linked) address with the resolved
    // plugin name and version below it. gov-ui-kit truncates and links the address
    // itself when no `label` is set.
    const executedByHelptext =
        sourcePlugin?.release && sourcePlugin?.build
            ? t('app.shared.daoPluginInfo.pluginVersionInfo', {
                  name: daoUtils.getPluginContractName(sourcePlugin),
                  release: sourcePlugin.release,
                  build: sourcePlugin.build,
              })
            : sourcePluginName;

    return (
        <>
            <TransactionDetailSummary
                chainId={chainId}
                date={
                    (actionData?.blockTimestamp ?? transaction.blockTimestamp) *
                    1000
                }
                executedBy={{
                    address: executedByAddress,
                    helptext: executedByHelptext,
                }}
                proposalHref={proposalHref}
                proposalId={proposalSlug?.toUpperCase()}
                totalActions={actionCount}
                transactionHash={
                    actionData?.transactionHash ?? transaction.transactionHash
                }
            />
            <TransactionExecutionActions
                actionCount={actionCount}
                actions={actions}
                chainId={chainId}
                daoId={dao.id}
                // A failed poll keeps the actions already read, so only a read that never succeeded is reported.
                isError={actionData == null && isError}
                isLoading={
                    isLoading ||
                    (actionData?.decoding === true &&
                        actionData.rawActions == null)
                }
                normalizedActions={normalizedActions}
                transactionId={transaction.id}
            />
        </>
    );
};
