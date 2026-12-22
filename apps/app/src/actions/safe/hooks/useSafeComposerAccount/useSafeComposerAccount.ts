import { useMemo } from 'react';
import {
    actionComposerUtils,
    type IActionComposerAccount,
} from '@/modules/governance/components/actionComposer';
import { proposalActionsImportExportUtils } from '@/modules/governance/utils/proposalActionsImportExportUtils';
import type { Network } from '@/shared/api/daoService';
import { useTranslations } from '@/shared/components/translationsProvider';
import { safeActionComposerUtils } from '../../utils/safeActionComposerUtils';

export interface IUseSafeComposerAccountParams {
    /**
     * Network the Safe is deployed on.
     */
    network: Network;
    /**
     * Address of the Safe the actions are composed for.
     */
    safeAddress: string;
}

/**
 * Account of the action composer for a Safe, with no DAO involved: it offers the transfer from the Safe and the actions
 * changing its owners, and the transfers decoded from a file or a dApp are sent from the Safe.
 */
export const useSafeComposerAccount = (
    params: IUseSafeComposerAccountParams,
): IActionComposerAccount => {
    const { network, safeAddress } = params;

    const { t } = useTranslations();

    return useMemo(() => {
        const { items, groups, components } =
            safeActionComposerUtils.getActions({ safeAddress, t });

        return {
            network,
            address: safeAddress,
            actions: {
                items: [
                    actionComposerUtils.buildTransferItem(t, {
                        from: safeAddress,
                    }),
                    ...items,
                ],
                groups,
                components,
            },
            normalizeDecodedActions: (actions) =>
                proposalActionsImportExportUtils.normalizeDecodedActions(
                    actions,
                    undefined,
                    { network, address: safeAddress },
                ),
        };
    }, [network, safeAddress, t]);
};
