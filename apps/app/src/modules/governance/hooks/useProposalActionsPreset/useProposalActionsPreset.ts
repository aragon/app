'use client';

import { useSearchParams } from 'next/navigation';
import type { IProposalAction } from '../../api/governanceService';
import { actionComposerUtils } from '../../components/actionComposer';
import type { IProposalActionData } from '../../components/createProposalForm';
import {
    type ProposalActionsPreset,
    proposalActionsPresetParam,
} from '../../constants/proposalActionsPreset';

/**
 * Actions of each preset a URL can name, built as the action composer builds its items, for the account the actions
 * are executed from: none in DAO context, where the DAO of the action sends it. Any other value names no preset.
 */
const presetActions: Record<
    ProposalActionsPreset,
    (accountAddress?: string) => IProposalAction[]
> = {
    // The "Transfer" item of the composer, asset not picked.
    transfer: (accountAddress) => [
        actionComposerUtils.buildDefaultActionTransfer(
            undefined,
            accountAddress,
        ),
    ],
};

export interface IUseProposalActionsPresetParams {
    /**
     * ID of the DAO the actions are composed for, in DAO context.
     */
    daoId?: string;
    /**
     * Account the actions are executed from, outside DAO context, e.g. a Safe.
     */
    accountAddress?: string;
}

const isPreset = (value: string | null): value is ProposalActionsPreset =>
    value != null && Object.hasOwn(presetActions, value);

/**
 * Actions a wizard opens with, from the preset the URL names (`proposalActionsPresetParam`), e.g. `?actions=transfer`.
 * Each action is the one the composer adds for the same item, with a `fieldId` derived from the preset, so it is the
 * same on every render and on the server, and never one the composer generates. In DAO context the DAO must be cached
 * when the wizard renders, as the transfer view reads it at mount; the wizard layouts prefetch it.
 * @returns The actions of the preset, empty when the URL names none.
 */
export const useProposalActionsPreset = (
    params: IUseProposalActionsPresetParams,
): IProposalActionData[] => {
    const { daoId, accountAddress } = params;

    // Null outside the App Router, e.g. in tests that do not mock the route.
    const value = useSearchParams()?.get(proposalActionsPresetParam) ?? null;

    if (!isPreset(value)) {
        return [];
    }

    return presetActions[value](accountAddress).map((action, index) => ({
        ...action,
        daoId,
        meta: undefined,
        fieldId: `${value}-${index.toString()}`,
    }));
};
