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
import type { ISafeActionAddOwner } from '../../types/safeActionAddOwner';
import {
    SafeNewOwnerField,
    SafeOwnersStatus,
    SafeThresholdField,
} from '../safeOwnerActionFields';

export interface ISafeAddOwnerActionCreateProps
    extends IProposalActionComponentProps<
        IProposalActionData<IProposalAction, unknown>
    > {}

// Fields checked against the owners the action starts from.
const addOwnerFieldNames = ['owner', 'threshold'] as const;

const translationKey = 'app.actions.safe.safeAddOwnerActionCreate';

export const SafeAddOwnerActionCreate: React.FC<
    ISafeAddOwnerActionCreateProps
> = (props) => {
    const { action, index, chainId } = props;

    invariant(
        chainId != null,
        'SafeAddOwnerActionCreate: chainId must be set.',
    );

    const { t } = useTranslations();

    const fieldPrefix = `actions.[${index.toString()}]`;
    // A Safe only changes its owners from a call to itself: the action targets the Safe it is composed for.
    const safeAddress = action.to;

    const { stateBefore, invalidActionIndex, isError, getStateBefore } =
        useSafeOwnersAtAction({
            index,
            fieldPrefix,
            fieldNames: addOwnerFieldNames,
            safeAddress,
            chainId,
        });

    const owner = useWatch<Record<string, ISafeActionAddOwner['owner']>>({
        name: `${fieldPrefix}.owner`,
    });
    const threshold = useWatch<
        Record<string, ISafeActionAddOwner['threshold']>
    >({
        name: `${fieldPrefix}.threshold`,
    });

    useSafeOwnerActionInputData({
        fieldPrefix,
        actionType: SafeActionType.ADD_OWNER,
        ownersBefore: stateBefore?.owners,
        owner: owner?.address,
        threshold,
    });
    useSafeOwnerActionPrepare({
        actionType: SafeActionType.ADD_OWNER,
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
            <SafeNewOwnerField
                chainId={chainId}
                fieldPrefix={fieldPrefix}
                getStateBefore={getStateBefore}
                helpText={t(`${translationKey}.ownerHelpText`)}
                label={t(`${translationKey}.owner`)}
                name="owner"
                safeAddress={safeAddress}
            />
            <SafeThresholdField
                fieldPrefix={fieldPrefix}
                suggestedValue={stateBefore.threshold}
                total={stateBefore.owners.length + 1}
            />
        </div>
    );
};
