'use client';

import { AlertInline, DefinitionList, Heading } from '@aragon/gov-ui-kit';
import { useTranslations } from '@/shared/components/translationsProvider';
import type { PermissionEntityRenderer } from '../hooks/usePermissionEntityRenderer';
import {
    type IPermissionChange,
    isKnownPermissionOperation,
    permissionOperationLabelKeys,
} from '../permissionActionUtils';
import { PermissionIdItem } from './permissionIdItem';

export interface IPermissionChangeCardProps {
    /**
     * One permission change, in the order it appears in the calldata.
     */
    change: IPermissionChange;
    /**
     * Renders the target of the change. Left out when the action hoists a single
     * target above the list, so it is not repeated on every card.
     */
    showWhere: boolean;
    /**
     * Renders an address as a resolved entity.
     */
    renderEntity: PermissionEntityRenderer;
}

/**
 * One row of a bulk permission action. Rows are rendered in calldata order and never
 * merged: a revoke followed by a re-grant is two real operations even when they look
 * like they cancel out.
 */
export const PermissionChangeCard: React.FC<IPermissionChangeCardProps> = (
    props,
) => {
    const { change, showWhere, renderEntity } = props;

    const { t } = useTranslations();

    const { operation } = change;
    const isKnownOperation = isKnownPermissionOperation(operation);

    return (
        <li className="flex flex-col gap-related rounded-surface border border-surface-secondary px-inset-surface pt-inset-surface pb-inset-tight--4-8">
            <Heading as="h4" typeClassName="type-title-item">
                {isKnownOperation
                    ? t(
                          `app.actions.core.permissionManager.operation.${permissionOperationLabelKeys[operation]}`,
                      )
                    : t(
                          'app.actions.core.permissionChangesDetails.unknownOperation',
                          { operation },
                      )}
            </Heading>
            {!isKnownOperation && (
                <AlertInline
                    message={t(
                        'app.actions.core.permissionChangesDetails.unknownOperationWarning',
                    )}
                    variant="warning"
                />
            )}
            <DefinitionList.Container>
                {renderEntity(
                    t('app.actions.core.permissionManager.whoTerm'),
                    change.who,
                    'who',
                )}
                {showWhere &&
                    renderEntity(
                        t('app.actions.core.permissionManager.whereTerm'),
                        change.where,
                        'where',
                    )}
                <PermissionIdItem permissionId={change.permissionId} />
                {change.condition != null &&
                    renderEntity(
                        t('app.actions.core.permissionManager.conditionTerm'),
                        change.condition,
                        'condition',
                    )}
            </DefinitionList.Container>
        </li>
    );
};
