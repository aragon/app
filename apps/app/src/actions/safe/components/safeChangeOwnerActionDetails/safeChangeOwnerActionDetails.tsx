'use client';

import {
    ChainEntityType,
    DefinitionList,
    type IProposalAction,
    type IProposalActionComponentProps,
    MemberDataListItem,
} from '@aragon/gov-ui-kit';
import type { IProposalActionData } from '@/modules/governance/components/createProposalForm';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useDaoChain } from '@/shared/hooks/useDaoChain';
import type { ISafeActionAddOwner } from '../../types/safeActionAddOwner';
import type { ISafeActionRemoveOwner } from '../../types/safeActionRemoveOwner';
import { safeOwnerActionUtils } from '../../utils/safeOwnerActionUtils';

export interface ISafeChangeOwnerActionDetailsProps
    extends IProposalActionComponentProps<
        IProposalActionData<IProposalAction>
    > {}

/**
 * Owner added to or removed from a Safe, and the threshold the Safe has after it.
 */
export const SafeChangeOwnerActionDetails: React.FC<
    ISafeChangeOwnerActionDetailsProps
> = (props) => {
    const { action, chainId } = props;

    const { t } = useTranslations();
    const { buildEntityUrl } = useDaoChain({ chainId });

    const typedAction = action as unknown as
        | ISafeActionAddOwner
        | ISafeActionRemoveOwner;
    const { owner, threshold } =
        safeOwnerActionUtils.getActionParameters(typedAction);

    return (
        <div className="flex w-full flex-col gap-y-section">
            {owner != null && (
                <MemberDataListItem.Structure
                    address={owner}
                    href={buildEntityUrl({
                        type: ChainEntityType.ADDRESS,
                        id: owner,
                    })}
                    target="_blank"
                />
            )}
            {threshold != null && (
                <DefinitionList.Container>
                    <DefinitionList.Item
                        term={t(
                            'app.actions.safe.safeChangeOwnerActionDetails.threshold',
                        )}
                    >
                        <p className="text-surface-secondary">
                            {threshold.toString()}
                        </p>
                    </DefinitionList.Item>
                </DefinitionList.Container>
            )}
        </div>
    );
};
