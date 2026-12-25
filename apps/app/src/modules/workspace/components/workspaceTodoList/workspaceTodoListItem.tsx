'use client';

import {
    AddressOutput,
    DataList,
    DateFormat,
    formatterUtils,
    useGukModulesContext,
} from '@aragon/gov-ui-kit';
import { useCurrentWorkspace } from '@/modules/addressBook/hooks/useCurrentWorkspace';
import { proposalUtils } from '@/modules/governance/utils/proposalUtils';
import { safeTransactionUtils } from '@/modules/safe/utils/safeTransactionUtils';
import {
    type IListItemSummaryProps,
    ListItemSummary,
} from '@/shared/components/listItemSummary';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { WorkspaceAccountType } from '../../api/workspaceService';
import { useWorkspaceAccountName } from '../../hooks/useWorkspaceAccountText';
import {
    type IWorkspaceTodoItem,
    type IWorkspaceTodoProposalItem,
    type IWorkspaceTodoTransactionItem,
    WorkspaceTodoType,
} from '../../hooks/useWorkspaceTodoData';
import { useWorkspaceUrlParams } from '../../hooks/useWorkspaceUrlParams';
import { workspaceAliasUtils } from '../../utils/workspaceAliasUtils';
import { workspaceAnalyticsUtils } from '../../utils/workspaceAnalyticsUtils';
import { workspaceTodoUtils } from '../../utils/workspaceTodoUtils';
import { workspaceTransactionUtils } from '../../utils/workspaceTransactionUtils';
import type { IWorkspaceUrlParams } from '../../utils/workspaceUrlUtils';
import { WorkspaceAccountAvatar } from '../workspaceAccountAvatar';

export interface IWorkspaceTodoListItemProps {
    /**
     * To-do to render: a proposal to vote on or a Safe transaction to sign.
     */
    todo: IWorkspaceTodoItem;
}

type TranslationFunction = ReturnType<typeof useTranslations>['t'];

interface IWorkspaceTodoDisplay extends IListItemSummaryProps {
    /**
     * Page the to-do is acted on.
     */
    href: string;
}

const buildProposalDisplay = (
    todo: IWorkspaceTodoProposalItem,
    params: IWorkspaceUrlParams,
    t: TranslationFunction,
    timeLeftLabel: string,
): IWorkspaceTodoDisplay => {
    const { proposal, dao } = todo;

    const slug = proposalUtils.getProposalSlug(proposal, dao);
    const title = proposalUtils.getDisplayTitle(proposal, slug);

    // Guarded rather than trusted: formatting an invalid instant throws, and a missing end must not take the whole
    // list down with it.
    const timeLeft = Number.isFinite(proposal.voteEndDate)
        ? formatterUtils.formatDate(proposal.voteEndDate * 1000, {
              format: DateFormat.DURATION,
          })
        : null;

    return {
        avatar: (
            <WorkspaceAccountAvatar
                avatar={dao.avatar}
                name={dao.name ?? undefined}
                type={WorkspaceAccountType.DAO}
            />
        ),
        title,
        // An untitled proposal is titled by its slug already.
        identifier: title === slug ? undefined : slug,
        // Worded as the proposal rows word their deadline.
        description: timeLeft == null ? null : `${timeLeft} ${timeLeftLabel}`,
        tag: {
            label: t('app.workspace.workspaceTodoList.item.proposal.action'),
            variant: 'primary',
        },
        href: workspaceTodoUtils.getProposalUrl(todo, params, slug),
    };
};

const buildTransactionDisplay = (
    todo: IWorkspaceTodoTransactionItem,
    params: IWorkspaceUrlParams,
    t: TranslationFunction,
    accountName?: string,
    accountAvatar?: string,
): IWorkspaceTodoDisplay => {
    const { account, transaction, hasNonceRival } = todo;

    return {
        avatar: (
            <WorkspaceAccountAvatar
                avatar={accountAvatar}
                name={accountName}
                type={account.type}
            />
        ),
        // Titled as on the transactions page the row links to, so the transaction is recognised there. The row is a
        // link, so the address adds no control of its own.
        title: (
            <AddressOutput
                address={account.address}
                chainId={networkDefinitions[account.network].id}
                hasInteractiveAncestor={true}
            />
        ),
        identifier: safeTransactionUtils.getIdentifier(
            transaction.nonce,
            accountName,
        ),
        description: t(
            `app.workspace.workspaceTodoList.item.transaction.${hasNonceRival ? 'signaturesNonceRival' : 'signatures'}`,
            {
                count: transaction.confirmations.length,
                required: workspaceTodoUtils.getRequiredSignatures(todo),
            },
        ),
        tag: {
            label: t('app.workspace.workspaceTodoList.item.transaction.action'),
            variant: 'neutral',
        },
        href: workspaceTransactionUtils.getSafeTransactionUrl(
            transaction.safeTxHash,
            params,
        ),
    };
};

/**
 * A to-do of the connected wallet as a data-list item: the avatar of its account, what is waiting, how long is left
 * or how far along it is, and the action it calls for. The row takes no action itself; it links to where the to-do
 * is acted on: the proposal page of its account for a vote, and for a signature the transactions of the scope, with
 * the transaction expanded.
 */
export const WorkspaceTodoListItem: React.FC<IWorkspaceTodoListItemProps> = (
    props,
) => {
    const { todo } = props;

    const { t } = useTranslations();
    // The to-do links keep the workspace selection of the list.
    const { ws, scope } = useWorkspaceUrlParams();
    const params = { ws, scope };

    const transactionAccount =
        todo.type === WorkspaceTodoType.PROPOSAL ? undefined : todo.account;
    const accountName = useWorkspaceAccountName(transactionAccount);
    const accountAvatar = workspaceAliasUtils.find(
        useCurrentWorkspace()?.aliases,
        transactionAccount?.address,
        transactionAccount?.network,
    )?.avatar;
    const { copy } = useGukModulesContext();

    const { href, ...summary } =
        todo.type === WorkspaceTodoType.PROPOSAL
            ? buildProposalDisplay(
                  todo,
                  params,
                  t,
                  copy.proposalDataListItemStatus.left,
              )
            : buildTransactionDisplay(
                  todo,
                  params,
                  t,
                  accountName,
                  accountAvatar,
              );

    return (
        <DataList.Item
            className="flex items-center py-inset-item"
            href={href}
            onClick={() => workspaceAnalyticsUtils.trackTodoClick(todo, 'list')}
        >
            <ListItemSummary {...summary} />
        </DataList.Item>
    );
};
