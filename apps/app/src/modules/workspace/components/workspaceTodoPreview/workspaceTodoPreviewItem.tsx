'use client';

import {
    addressUtils,
    Button,
    DateFormat,
    formatterUtils,
    StateSkeletonBar,
    StateSkeletonCircular,
} from '@aragon/gov-ui-kit';
import type { ReactNode } from 'react';
import { useCurrentWorkspace } from '@/modules/addressBook/hooks/useCurrentWorkspace';
import { proposalUtils } from '@/modules/governance/utils/proposalUtils';
import { useTranslations } from '@/shared/components/translationsProvider';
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

export interface IWorkspaceTodoPreviewItemProps {
    /**
     * To-do to render: a proposal to vote on or a Safe transaction to sign.
     */
    todo: IWorkspaceTodoItem;
}

type TranslationFunction = ReturnType<typeof useTranslations>['t'];

interface IWorkspaceTodoPreviewAction {
    /**
     * Label of the action button.
     */
    label: string;
    /**
     * A primary action is a vote, a secondary one a signature.
     */
    variant: 'primary' | 'secondary';
    /**
     * Where the to-do is acted on.
     */
    href: string;
}

interface IWorkspaceTodoPreviewDisplay {
    /**
     * Avatar of the account the row belongs to.
     */
    avatar: ReactNode;
    /**
     * What is waiting: the proposal or the transaction.
     */
    title: string;
    /**
     * What to do about it and until when.
     */
    meta: string;
    /**
     * The action to take.
     */
    action: IWorkspaceTodoPreviewAction;
}

const rowClassName =
    'flex items-center gap-group border-t px-inset-item py-inset-item--12-16 first:border-t-0 border-surface-secondary';

const metaSeparator = ', ';

const buildProposalDisplay = (
    todo: IWorkspaceTodoProposalItem,
    params: IWorkspaceUrlParams,
    t: TranslationFunction,
): IWorkspaceTodoPreviewDisplay => {
    const { proposal, dao } = todo;

    const slug = proposalUtils.getProposalSlug(proposal, dao);
    const displayTitle = proposalUtils.getDisplayTitle(proposal, slug);
    const actionLabel = t('app.workspace.workspaceTodoPreview.proposal.action');

    // Guarded rather than trusted: a relative format of an invalid instant throws, and a missing end must not take
    // the whole overview down with it.
    const voteEndDate = Number.isFinite(proposal.voteEndDate)
        ? formatterUtils.formatDate(proposal.voteEndDate * 1000, {
              format: DateFormat.RELATIVE,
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
        // An untitled proposal is titled by its slug already.
        title:
            slug == null || displayTitle === slug
                ? displayTitle
                : t('app.workspace.workspaceTodoPreview.proposal.title', {
                      slug,
                      title: displayTitle,
                  }),
        meta:
            voteEndDate == null
                ? actionLabel
                : t('app.workspace.workspaceTodoPreview.proposal.meta', {
                      date: voteEndDate,
                  }),
        action: {
            label: actionLabel,
            variant: 'primary',
            href: workspaceTodoUtils.getProposalUrl(todo, params, slug),
        },
    };
};

const buildTransactionDisplay = (
    todo: IWorkspaceTodoTransactionItem,
    params: IWorkspaceUrlParams,
    t: TranslationFunction,
    accountName?: string,
    accountAvatar?: string,
): IWorkspaceTodoPreviewDisplay => {
    const { account, transaction, hasNonceRival } = todo;

    const meta = t('app.workspace.workspaceTodoPreview.transaction.meta', {
        account: accountName ?? addressUtils.truncateAddress(account.address),
        count: transaction.confirmations.length,
        required: workspaceTodoUtils.getRequiredSignatures(todo),
    });
    const nonceRival = hasNonceRival
        ? [t('app.workspace.workspaceTodoPreview.transaction.nonceRival')]
        : [];

    return {
        avatar: (
            <WorkspaceAccountAvatar
                avatar={accountAvatar}
                name={accountName}
                type={account.type}
            />
        ),
        title: t('app.workspace.workspaceTodoPreview.transaction.title', {
            nonce: transaction.nonce,
        }),
        meta: [meta, ...nonceRival].join(metaSeparator),
        action: {
            label: t('app.workspace.workspaceTodoPreview.transaction.action'),
            variant: 'secondary',
            href: workspaceTransactionUtils.getSafeTransactionUrl(
                transaction.safeTxHash,
                params,
            ),
        },
    };
};

/**
 * A to-do of the connected wallet as a compact row of the overview preview: the avatar of its account, what is
 * waiting, what to do about it and until when, and the button leading to where it is acted on: the proposal page
 * of its account for a vote, and for a signature the transactions of the scope, with the transaction expanded.
 */
export const WorkspaceTodoPreviewItem: React.FC<
    IWorkspaceTodoPreviewItemProps
> = (props) => {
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

    const { avatar, title, meta, action } =
        todo.type === WorkspaceTodoType.PROPOSAL
            ? buildProposalDisplay(todo, params, t)
            : buildTransactionDisplay(
                  todo,
                  params,
                  t,
                  accountName,
                  accountAvatar,
              );

    return (
        <div className={rowClassName}>
            {avatar}
            <div className="flex min-w-0 grow flex-col gap-tight">
                <p className="truncate type-title-item--compact-card text-surface-primary">
                    {title}
                </p>
                <p className="truncate type-supporting--compact-meta text-surface-secondary">
                    {meta}
                </p>
            </div>
            <Button
                className="shrink-0"
                href={action.href}
                onClick={() =>
                    workspaceAnalyticsUtils.trackTodoClick(todo, 'preview')
                }
                size="sm"
                variant={action.variant}
            >
                {action.label}
            </Button>
        </div>
    );
};

/**
 * Placeholder of a row while the preview loads.
 */
export const WorkspaceTodoPreviewItemSkeleton: React.FC = () => (
    <div className={rowClassName}>
        <StateSkeletonCircular size="md" />
        <div className="flex grow flex-col gap-related--fixed-8">
            <StateSkeletonBar size="lg" width="60%" />
            <StateSkeletonBar size="md" width="40%" />
        </div>
        <StateSkeletonBar size="xl" width={72} />
    </div>
);
