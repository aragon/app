import {
    invariant,
    type VoteIndicator,
    VoteProposalDataListItemStructure,
} from '@aragon/gov-ui-kit';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useWalletAccount } from '@/modules/application/hooks/useWalletAccount';
import { proposalUrlUtils } from '@/modules/governance/utils/proposalUrlUtils';
import { type IDaoPlugin, useDao } from '@/shared/api/daoService';
import { TransactionType } from '@/shared/api/transactionService';
import type { IDialogComponentProps } from '@/shared/components/dialogProvider';
import {
    type ITransactionDialogStepMeta,
    TransactionDialog,
    TransactionDialogStep,
} from '@/shared/components/transactionDialog';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useDaoRoute } from '@/shared/hooks/useDaoRoute';
import { useStepper } from '@/shared/hooks/useStepper';
import { plausibleAnalyticsUtils } from '@/shared/utils/plausibleAnalyticsUtils';
import {
    GovernanceServiceKey,
    type IProposal,
} from '../../api/governanceService';
import type { IBuildVoteDataOption } from '../../types';
import { proposalUtils } from '../../utils/proposalUtils';
import { voteDialogUtils } from './voteDialogUtils';

export interface IVoteDialogOption<TOptionValue = number>
    extends IBuildVoteDataOption<TOptionValue> {
    /**
     * Label of the vote option.
     */
    label: VoteIndicator;
    /**
     * Description of the vote option.
     */
    labelDescription?: string;
}

export interface IVoteDialogParams<
    TOptionValue = number,
    TOption extends
        IVoteDialogOption<TOptionValue> = IVoteDialogOption<TOptionValue>,
> {
    /**
     * ID of the DAO to create the proposal for.
     */
    daoId: string;
    /**
     * Vote option.
     */
    vote: TOption;
    /**
     * Proposal to submit the vote for.
     */
    proposal: IProposal;
    /**
     * Target of the transaction for the "to" field, defaults to the plugin address of the proposal.
     */
    target?: string;
    /**
     * Defines if the vote to approve or veto the proposal.
     */
    isVeto?: boolean;
    /**
     * Plugin where the proposal has been created.
     */
    plugin: IDaoPlugin;
    /**
     * Callback called when the vote transaction has been included in a block.
     */
    onSuccess?: () => void;
    /**
     * Callback called when the vote transaction has been indexed.
     */
    onIndexed?: () => void;
}

export interface IVoteDialogProps
    extends IDialogComponentProps<IVoteDialogParams> {}

export const VoteDialog: React.FC<IVoteDialogProps> = (props) => {
    const { location } = props;

    const { t } = useTranslations();
    // The route the dialog was opened on, which its links keep.
    const route = useDaoRoute();
    const router = useRouter();

    invariant(
        location.params != null,
        'VoteDialog: required parameters must be set.',
    );

    const { address } = useWalletAccount();
    invariant(address != null, 'VoteDialog: user must be connected.');

    const {
        vote,
        proposal,
        isVeto,
        daoId,
        plugin,
        target,
        onSuccess,
        onIndexed,
    } = location.params;

    const queryClient = useQueryClient();
    const { data: dao } = useDao({ urlParams: { id: daoId } });

    const stepper = useStepper<
        ITransactionDialogStepMeta,
        TransactionDialogStep
    >({
        initialActiveStep: TransactionDialogStep.PREPARE,
    });

    const handlePrepareTransaction = () =>
        voteDialogUtils.buildTransaction({ proposal, vote, target, daoId });

    // Refresh the vote lists as soon as the vote is indexed so that the submit-vote controls reflect the new vote
    // without waiting for a route refresh or window focus.
    const handleIndexed = () => {
        void queryClient.invalidateQueries({
            queryKey: [GovernanceServiceKey.VOTE_LIST],
        });
        onIndexed?.();
    };

    // Fallback to the parent plugin to display the slug of the parent proposal (if exists)
    const pluginAddress = plugin.parentPlugin ?? plugin.address;
    const slug = proposalUtils.getProposalSlug(
        { ...proposal, pluginAddress },
        dao,
    );

    return (
        <TransactionDialog
            analytics={{
                flow: 'proposal_vote',
                transactionTypeEvent: 'governance_proposal_vote',
                privateProps: plausibleAnalyticsUtils.getPrivateProps({
                    network: proposal.network,
                    address: proposal.daoAddress,
                }),
            }}
            description={t('app.governance.voteDialog.description')}
            indexingFallbackUrl={
                slug != null
                    ? proposalUrlUtils.getProposalUrl(
                          route,
                          proposal,
                          dao,
                          slug,
                      )
                    : undefined
            }
            network={proposal.network}
            onIndexed={handleIndexed}
            onSuccess={onSuccess}
            prepareTransaction={handlePrepareTransaction}
            stepper={stepper}
            submitLabel={t('app.governance.voteDialog.button.submit')}
            successLink={{
                label: t('app.governance.voteDialog.button.success'),
                onClick: () => router.refresh(),
            }}
            title={t('app.governance.voteDialog.title')}
            transactionType={TransactionType.PROPOSAL_VOTE}
        >
            <VoteProposalDataListItemStructure
                isVeto={isVeto}
                proposalId={slug ?? ''}
                proposalTitle={proposal.title}
                voteIndicator={vote.label}
                voteIndicatorDescription={vote.labelDescription}
            />
        </TransactionDialog>
    );
};
