'use client';

import {
    type ICompositeAddress,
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
import {
    SafeNewOwnerField,
    SafeOwnersStatus,
    SafeThresholdField,
} from '../safeOwnerActionFields';

export interface ISafeAddOwnerActionCreateProps
    extends IProposalActionComponentProps<
        IProposalActionData<IProposalAction, unknown>
    > {}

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

    const { stateBefore, isError, getStateBefore } = useSafeOwnersAtAction({
        index,
        safeAddress,
        chainId,
    });

    const owner = useWatch<Record<string, ICompositeAddress | undefined>>({
        name: `${fieldPrefix}.owner`,
    });
    const threshold = useWatch<Record<string, number | undefined>>({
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
        return <SafeOwnersStatus isError={isError} />;
    }

    return (
        <div className="flex w-full flex-col gap-section">
            <SafeNewOwnerField
                chainId={chainId}
                fieldPrefix={fieldPrefix}
                getStateBefore={getStateBefore}
                label={t(`${translationKey}.owner`)}
                name="owner"
                safeAddress={safeAddress}
            />
            <SafeThresholdField
                defaultValue={stateBefore.threshold}
                fieldPrefix={fieldPrefix}
                total={stateBefore.owners.length + 1}
            />
        </div>
    );
};
