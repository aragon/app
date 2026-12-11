'use client';

import {
    AddressPair,
    type IProposalAction,
    type IProposalActionComponentProps,
} from '@aragon/gov-ui-kit';
import type { IProposalActionData } from '@/modules/governance/components/createProposalForm';
import { useTranslations } from '@/shared/components/translationsProvider';
import type { ISafeActionSwapOwner } from '../../types/safeActionSwapOwner';
import { safeOwnerActionUtils } from '../../utils/safeOwnerActionUtils';

export interface ISafeSwapOwnerActionDetailsProps
    extends IProposalActionComponentProps<
        IProposalActionData<IProposalAction>
    > {}

/**
 * Owner of a Safe replaced by a new one.
 */
export const SafeSwapOwnerActionDetails: React.FC<
    ISafeSwapOwnerActionDetailsProps
> = (props) => {
    const { action, chainId } = props;

    const { t } = useTranslations();

    const typedAction = action as unknown as ISafeActionSwapOwner;
    const { oldOwner, newOwner } =
        safeOwnerActionUtils.getActionParameters(typedAction);

    if (oldOwner == null || newOwner == null) {
        return null;
    }

    return (
        <AddressPair
            chainId={chainId}
            className="w-full"
            from={{ address: oldOwner }}
            fromLabel={t('app.actions.safe.safeSwapOwnerActionDetails.removed')}
            to={{ address: newOwner }}
            toLabel={t('app.actions.safe.safeSwapOwnerActionDetails.added')}
        />
    );
};
