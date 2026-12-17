import { useCallback } from 'react';
import { useFormContext } from 'react-hook-form';
import type { IProposalAction } from '@/modules/governance/api/governanceService';
import { useRunIfValid } from '@/shared/hooks/useRunIfValid';
import type {
    ICreateProposalFormData,
    IProposalActionData,
} from '../../components/createProposalForm';
import { proposalActionsImportExportUtils } from '../../utils/proposalActionsImportExportUtils';
import type { PrepareProposalActions } from '../usePrepareProposalActions';

export interface IUseDownloadProposalActionsParams {
    /**
     * Prepares the actions, from `usePrepareProposalActions`: it reports a failure itself.
     */
    prepare: PrepareProposalActions;
    /**
     * ID of the DAO the actions are composed for, which names the downloaded file. Omit outside a DAO context.
     */
    daoId?: string;
}

/**
 * Downloads the actions of the surrounding form as a JSON file, prepared first so that actions needing async work
 * (e.g. IPFS pinning) export their final calldata. Only the actions are checked first: with any error nothing
 * downloads and the user is taken to the first one. Must be called within a form context holding an `actions` array.
 */
export const useDownloadProposalActions = (
    params: IUseDownloadProposalActionsParams,
) => {
    const { prepare, daoId } = params;

    const { getValues } =
        useFormContext<Pick<ICreateProposalFormData, 'actions'>>();
    const runIfValid =
        useRunIfValid<Pick<ICreateProposalFormData, 'actions'>>();

    const download = useCallback(async () => {
        const actions: IProposalActionData[] = getValues('actions') ?? [];
        const preparedActions = await prepare(actions);

        if (preparedActions == null) {
            return;
        }

        const fileName =
            daoId != null ? `dao-${daoId}-actions.json` : 'actions.json';
        proposalActionsImportExportUtils.downloadActionsAsJSON(
            preparedActions as unknown as IProposalAction[],
            fileName,
        );
    }, [daoId, getValues, prepare]);

    // Downloading is not submitting: an incomplete action would export a file that does something else than shown,
    // but a missing title must not block it.
    const handleDownloadActions = useCallback(
        () => runIfValid({ fields: ['actions'], onValid: download }),
        [runIfValid, download],
    );

    return {
        /**
         * Prepares and downloads the current actions as a JSON file.
         */
        handleDownloadActions,
    };
};
