'use client';

import {
    AlertInline,
    invariant,
    ProposalDataListItem,
} from '@aragon/gov-ui-kit';
import { useRouter } from 'next/navigation';
import { useCallback, useState } from 'react';
import { useIndexedProposalStatus } from '@/modules/governance/hooks/useIndexedProposalStatus';
import { proposalUrlUtils } from '@/modules/governance/utils/proposalUrlUtils';
import { proposalUtils } from '@/modules/governance/utils/proposalUtils';
import { PluginInterfaceType, useDao } from '@/shared/api/daoService';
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
import type { ISppProposal } from '../../types';
import { sppProposalUtils } from '../../utils/sppProposalUtils';
import { sppStageUtils } from '../../utils/sppStageUtils';
import { sppAdvanceStageDialogUtils } from './sppAdvanceStageDialogUtils';

export interface ISppAdvanceStageDialogParams {
    /**
     * Proposal to be advanced to the next step.
     */
    proposal: ISppProposal;
    /**
     * ID of the DAO related to the proposal
     */
    daoId: string;
}

export interface ISppAdvanceStageDialogProps
    extends IDialogComponentProps<ISppAdvanceStageDialogParams> {}

export const SppAdvanceStageDialog: React.FC<ISppAdvanceStageDialogProps> = (
    props,
) => {
    const { location } = props;
    invariant(
        location.params != null,
        'AdvanceStageDialog: required parameters must be set.',
    );

    const { proposal, daoId } = location.params;

    const { t } = useTranslations();
    // The route the dialog was opened on, which its links keep.
    const route = useDaoRoute();
    const router = useRouter();
    const { data: dao } = useDao({ urlParams: { id: daoId } });

    const initialActiveStep = TransactionDialogStep.PREPARE;
    const stepper = useStepper<
        ITransactionDialogStepMeta,
        TransactionDialogStep
    >({ initialActiveStep });

    const handlePrepareTransaction = () =>
        sppAdvanceStageDialogUtils.buildTransaction(proposal);

    const onSuccessClick = () => router.refresh();

    const slug = proposalUtils.getProposalSlug(proposal, dao);
    const currentProposalStatus = sppProposalUtils.getProposalStatus(proposal);
    const [isIndexed, setIsIndexed] = useState(false);
    const proposalCardStatus = useIndexedProposalStatus({
        daoId,
        fallbackStatus: currentProposalStatus,
        isIndexed,
        slug,
    });

    const handleIndexed = useCallback(() => {
        setIsIndexed(true);
    }, []);

    /**
     * Advancement is permissionless, so this is disclosure rather than a lock: blocking the action
     * would assure Safe owners while an off-app actor advances anyway. A queued report for this
     * stage loses its effect the moment progression leaves the stage, and advancing does not stop
     * the Safe transaction from executing later and writing to history.
     *
     * Shown whenever the stage being left carries a Safe body, phrased conditionally, rather than
     * reading that Safe's queue: the warning is about what an advance forfeits, and a queue read
     * here would go stale before the transaction mines while adding a network dependency to a
     * dialog that needs none.
     */
    const hasSafeBody = proposal.settings.stages
        .find(({ stageIndex }) => stageIndex === proposal.stageIndex)
        ?.plugins.some(
            (plugin) =>
                sppStageUtils.getBodyPluginId(plugin) ===
                PluginInterfaceType.SAFE,
        );

    return (
        <TransactionDialog
            description={t('app.plugins.spp.advanceStageDialog.description')}
            indexingFallbackUrl={proposalUrlUtils.getProposalUrl(
                route,
                proposal,
                dao,
                slug,
            )}
            network={proposal.network}
            onIndexed={handleIndexed}
            prepareTransaction={handlePrepareTransaction}
            stepper={stepper}
            submitLabel={t('app.plugins.spp.advanceStageDialog.button.submit')}
            successLink={{
                label: t('app.plugins.spp.advanceStageDialog.button.success'),
                onClick: onSuccessClick,
            }}
            title={t('app.plugins.spp.advanceStageDialog.title')}
            transactionType={TransactionType.PROPOSAL_ADVANCE_STAGE}
        >
            {hasSafeBody === true && (
                <AlertInline
                    message={t(
                        'app.plugins.spp.advanceStageDialog.queuedReportWarning',
                    )}
                    variant="warning"
                />
            )}
            <ProposalDataListItem.Structure
                id={slug}
                publisher={{ address: proposal.creator.address }}
                status={proposalCardStatus}
                summary={proposal.summary}
                title={proposal.title}
                type="approvalThreshold"
            />
        </TransactionDialog>
    );
};
