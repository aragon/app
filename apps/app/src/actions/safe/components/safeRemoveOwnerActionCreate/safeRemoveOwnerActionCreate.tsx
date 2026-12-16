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
import type { ISafeActionRemoveOwner } from '../../types/safeActionRemoveOwner';
import {
    SafeOwnerSelectField,
    SafeOwnersStatus,
    SafeThresholdField,
} from '../safeOwnerActionFields';

export interface ISafeRemoveOwnerActionCreateProps
    extends IProposalActionComponentProps<
        IProposalActionData<IProposalAction, unknown>
    > {}

// Fields checked against the owners the action starts from.
const removeOwnerFieldNames = ['owner', 'threshold'] as const;

const translationKey = 'app.actions.safe.safeRemoveOwnerActionCreate';

export const SafeRemoveOwnerActionCreate: React.FC<
    ISafeRemoveOwnerActionCreateProps
> = (props) => {
    const { action, index, chainId } = props;

    invariant(
        chainId != null,
        'SafeRemoveOwnerActionCreate: chainId must be set.',
    );

    const { t } = useTranslations();

    const fieldPrefix = `actions.[${index.toString()}]`;
    // A Safe only changes its owners from a call to itself: the action targets the Safe it is composed for.
    const safeAddress = action.to;

    const { stateBefore, invalidActionIndex, isError, getStateBefore } =
        useSafeOwnersAtAction({
            index,
            fieldPrefix,
            fieldNames: removeOwnerFieldNames,
            safeAddress,
            chainId,
        });

    const owner = useWatch<Record<string, ISafeActionRemoveOwner['owner']>>({
        name: `${fieldPrefix}.owner`,
    });
    const threshold = useWatch<
        Record<string, ISafeActionRemoveOwner['threshold']>
    >({
        name: `${fieldPrefix}.threshold`,
    });

    useSafeOwnerActionInputData({
        fieldPrefix,
        actionType: SafeActionType.REMOVE_OWNER,
        ownersBefore: stateBefore?.owners,
        owner,
        threshold,
    });
    useSafeOwnerActionPrepare({
        actionType: SafeActionType.REMOVE_OWNER,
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

    const { owners, threshold: thresholdBefore } = stateBefore;
    const ownersAfter = owners.length - 1;

    return (
        <div className="flex w-full flex-col gap-section">
            <SafeOwnerSelectField
                chainId={chainId}
                dialogTitle={t(`${translationKey}.dialogTitle`)}
                fieldPrefix={fieldPrefix}
                getStateBefore={getStateBefore}
                helpText={t(`${translationKey}.ownerHelpText`)}
                isRemoved={true}
                label={t(`${translationKey}.owner`)}
                name="owner"
                owners={owners}
            />
            {ownersAfter > 0 && (
                <SafeThresholdField
                    fieldPrefix={fieldPrefix}
                    suggestedValue={Math.min(thresholdBefore, ownersAfter)}
                    total={ownersAfter}
                />
            )}
        </div>
    );
};
