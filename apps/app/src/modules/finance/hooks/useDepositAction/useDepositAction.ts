'use client';

import { IconType, type IDataListContainerState } from '@aragon/gov-ui-kit';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { useTranslations } from '@/shared/components/translationsProvider';
import { FinanceDialogId } from '../../constants/financeDialogId';
import type { IDepositDialogParams } from '../../dialogs/depositDialog';

export interface IUseDepositActionResult {
    /**
     * Button props of the "deposit" action, which opens the Deposit dialog of the account.
     */
    action: { label: string; iconLeft: IconType; onClick: () => void };
    /**
     * Empty state of the asset list of the account, offering the action as its secondary button.
     */
    emptyState: IDataListContainerState;
}

/**
 * The "deposit" action of an account's assets, as the dashboards show it: next to the heading of the asset list once
 * it has assets, in its empty state otherwise. The copy names no account type, so a DAO and a Safe read the same.
 * @param params - Account to deposit to, as the Deposit dialog takes it.
 */
export const useDepositAction = (
    params: IDepositDialogParams,
): IUseDepositActionResult => {
    const { t } = useTranslations();
    const { open } = useDialogContext();

    const action = {
        label: t('app.finance.useDepositAction.label'),
        iconLeft: IconType.DEPOSIT,
        onClick: () => open(FinanceDialogId.DEPOSIT, { params }),
    };

    const emptyState: IDataListContainerState = {
        heading: t('app.finance.useDepositAction.emptyState.heading'),
        description: t('app.finance.useDepositAction.emptyState.description'),
        objectIllustration: { object: 'WALLET' },
        isStacked: false,
        secondaryButton: action,
    };

    return { action, emptyState };
};
