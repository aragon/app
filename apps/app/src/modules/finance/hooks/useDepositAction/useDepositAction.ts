'use client';

import { IconType, type IDataListContainerState } from '@aragon/gov-ui-kit';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { useTranslations } from '@/shared/components/translationsProvider';
import { FinanceDialogId } from '../../constants/financeDialogId';
import type { IDepositDialogParams } from '../../dialogs/depositDialog';

export interface IUseDepositActionOptions {
    /**
     * Lays the empty state out in the large stacked layout of a full page instead of the small side-by-side one of a
     * dashboard section.
     * @default false
     */
    isStacked?: boolean;
}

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
 * @param params - Account to deposit to, as the Deposit dialog takes it. Without one, e.g. while it is unknown or on a
 * view summing several accounts, the hook returns nothing.
 * @param options - Layout of the empty state.
 */
export function useDepositAction(
    params: IDepositDialogParams,
    options?: IUseDepositActionOptions,
): IUseDepositActionResult;
export function useDepositAction(
    params: IDepositDialogParams | undefined,
    options?: IUseDepositActionOptions,
): IUseDepositActionResult | undefined;
export function useDepositAction(
    params: IDepositDialogParams | undefined,
    options?: IUseDepositActionOptions,
): IUseDepositActionResult | undefined {
    const { isStacked = false } = options ?? {};

    const { t } = useTranslations();
    const { open } = useDialogContext();

    if (params == null) {
        return;
    }

    const action = {
        label: t('app.finance.useDepositAction.label'),
        iconLeft: IconType.DEPOSIT,
        onClick: () => open(FinanceDialogId.DEPOSIT, { params }),
    };

    const emptyState: IDataListContainerState = {
        heading: t('app.finance.useDepositAction.emptyState.heading'),
        description: t('app.finance.useDepositAction.emptyState.description'),
        objectIllustration: { object: 'WALLET' },
        isStacked,
        secondaryButton: action,
    };

    return { action, emptyState };
}
