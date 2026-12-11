'use client';

import {
    type IProposalActionComponentProps,
    invariant,
} from '@aragon/gov-ui-kit';
import { useWatch } from 'react-hook-form';
import type { IProposalAction } from '@/modules/governance/api/governanceService';
import type { IProposalActionData } from '@/modules/governance/components/createProposalForm';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useSafeOwnerActionInputData } from '../../hooks/useSafeOwnerActionInputData';
import { useSafeOwnerActionPrepare } from '../../hooks/useSafeOwnerActionPrepare';
import { useSafeOwnersAtAction } from '../../hooks/useSafeOwnersAtAction';
import { SafeActionType } from '../../types/enum/safeActionType';
import type { ISafeActionSwapOwner } from '../../types/safeActionSwapOwner';
import {
    SafeNewOwnerField,
    SafeOwnerSelectField,
    SafeOwnersStatus,
} from '../safeOwnerActionFields';

export interface ISafeSwapOwnerActionCreateProps
    extends IProposalActionComponentProps<
        IProposalActionData<IProposalAction, unknown>
    > {}

// Fields checked against the owners the action starts from.
const swapOwnerFieldNames = ['oldOwner', 'newOwner'] as const;

const translationKey = 'app.actions.safe.safeSwapOwnerActionCreate';

export const SafeSwapOwnerActionCreate: React.FC<
    ISafeSwapOwnerActionCreateProps
> = (props) => {
    const { action, index, chainId } = props;

    invariant(
        chainId != null,
        'SafeSwapOwnerActionCreate: chainId must be set.',
    );

    const { t } = useTranslations();

    const fieldPrefix = `actions.[${index.toString()}]`;
    // A Safe only changes its owners from a call to itself: the action targets the Safe it is composed for.
    const safeAddress = action.to;

    const { stateBefore, invalidActionIndex, isError, getStateBefore } =
        useSafeOwnersAtAction({
            index,
            fieldPrefix,
            fieldNames: swapOwnerFieldNames,
            safeAddress,
            chainId,
        });

    const oldOwner = useWatch<Record<string, ISafeActionSwapOwner['oldOwner']>>(
        {
            name: `${fieldPrefix}.oldOwner`,
        },
    );
    const newOwner = useWatch<Record<string, ISafeActionSwapOwner['newOwner']>>(
        {
            name: `${fieldPrefix}.newOwner`,
        },
    );

    useSafeOwnerActionInputData({
        fieldPrefix,
        actionType: SafeActionType.SWAP_OWNER,
        ownersBefore: stateBefore?.owners,
        oldOwner,
        newOwner: newOwner?.address,
    });
    useSafeOwnerActionPrepare({
        actionType: SafeActionType.SWAP_OWNER,
        chainId,
    });

    if (stateBefore == null) {
        return (
            <SafeOwnersStatus
                invalidActionIndex={invalidActionIndex}
                isError={isError}
            />
        );
    }

    return (
        <div className="flex w-full flex-col gap-section">
            <SafeOwnerSelectField
                chainId={chainId}
                dialogTitle={t(`${translationKey}.dialogTitle`)}
                fieldPrefix={fieldPrefix}
                getStateBefore={getStateBefore}
                helpText={t(`${translationKey}.oldOwnerHelpText`)}
                label={t(`${translationKey}.oldOwner`)}
                name="oldOwner"
                owners={stateBefore.owners}
            />
            <SafeNewOwnerField
                chainId={chainId}
                fieldPrefix={fieldPrefix}
                getStateBefore={getStateBefore}
                helpText={t(`${translationKey}.newOwnerHelpText`)}
                label={t(`${translationKey}.newOwner`)}
                name="newOwner"
                safeAddress={safeAddress}
            />
        </div>
    );
};
