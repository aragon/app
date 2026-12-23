import { useMemo } from 'react';
import {
    type IDao,
    type Network,
    useAllDaoPermissions,
    useDao,
} from '@/shared/api/daoService';
import { useTranslations } from '@/shared/components/translationsProvider';
import { daoUtils } from '@/shared/utils/daoUtils';
import type { IActionComposerAccount } from '../../components/actionComposer';
import { daoActionComposerUtils } from '../../utils/daoActionComposerUtils';

export interface IUseDaoComposerAccountParams {
    /**
     * ID of the DAO executing the actions. Nothing is loaded when omitted, such as for the actions of another chain.
     */
    daoId?: string;
    /**
     * DAO the actions are composed in, when it is not the one executing them: the parent of a linked account. The forms
     * of its plugins are available too.
     */
    hostDao?: IDao;
}

export interface IUseDaoComposerAccountResult {
    /**
     * Account of the DAO, undefined until the DAO is loaded. It does not wait for the permissions: the actions needing
     * one are added once these are loaded.
     */
    account?: IActionComposerAccount;
    /**
     * True when the DAO could not be loaded, so there is no account to compose actions for.
     */
    isError: boolean;
}

/**
 * Loads a DAO and its permissions and builds its account of the action composer.
 */
export const useDaoComposerAccount = (
    params: IUseDaoComposerAccountParams,
): IUseDaoComposerAccountResult => {
    const { daoId, hostDao } = params;

    const { t } = useTranslations();

    const enabled = daoId != null;
    const { data: dao, isError } = useDao(
        { urlParams: { id: daoId ?? '' } },
        { enabled },
    );

    const { network, address } = enabled
        ? daoUtils.parseDaoId(daoId)
        : { network: undefined, address: '' };
    const { data: permissions } = useAllDaoPermissions(
        { urlParams: { network: network as Network, daoAddress: address } },
        { enabled },
    );

    const account = useMemo(
        () =>
            daoId == null || dao == null
                ? undefined
                : daoActionComposerUtils.getAccount({
                      daoId,
                      dao,
                      hostDao,
                      permissions,
                      t,
                  }),
        [daoId, dao, hostDao, permissions, t],
    );

    // A failed refetch keeps the DAO loaded before.
    return { account, isError: isError && account == null };
};
