import {
    addressUtils,
    canBeTitle,
    useResolveAddress,
    useResolveAddressTexts,
} from '@aragon/gov-ui-kit';
import type { IDao } from '@/shared/api/daoService';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import type { IWorkspaceAccountInfo } from '../../api/workspaceQueryService';
import type { IWorkspaceAccount } from '../../api/workspaceService';
import { workspaceUtils } from '../../utils/workspaceUtils';

type IAccountRef = Pick<IWorkspaceAccount, 'address' | 'network'>;

/**
 * The names of accounts as plain text, undefined for one with none: your name for it, else the given `name` (the DAO's
 * own), else what the address book knows, as `AddressOutput` shows it. For text built from a name, such as initials or
 * a search, where a short address would not do.
 */
export const useWorkspaceAccountNames = (
    accounts: readonly (IAccountRef & { name?: string })[],
): (string | undefined)[] =>
    useResolveAddressTexts(
        accounts.map(({ address, network, name }) => ({
            address,
            chainId: networkDefinitions[network].id,
            name,
        })),
    );

/**
 * `useWorkspaceAccountNames` for one account.
 */
export const useWorkspaceAccountName = (
    account?: IAccountRef,
    name?: string,
): string | undefined =>
    useWorkspaceAccountNames(account == null ? [] : [{ ...account, name }])[0];

/**
 * The text of an account for places that cannot draw a component (titles, translated sentences): its name, else its
 * short address.
 */
export const useWorkspaceAccountText = (
    account: IAccountRef,
    name?: string,
): string =>
    useWorkspaceAccountName(account, name) ??
    addressUtils.truncateAddress(account.address);

/**
 * The name of an account row: the DAO's own name given to the address widget (`entityName`), whether the account has
 * a name it can show (`isNamed`; a name from another workspace is not one), and the name as the row shows it, in plain text (`nameText`).
 */
export const useWorkspaceAccountRowName = (
    account: IAccountRef,
    accountInfo?: IWorkspaceAccountInfo,
    dao?: Pick<IDao, 'name'>,
) => {
    const entityName = workspaceUtils.getDaoName(accountInfo, dao);
    const { names } = useResolveAddress(
        account.address,
        networkDefinitions[account.network].id,
    );

    return {
        entityName,
        isNamed: entityName != null || names.some(canBeTitle),
        nameText: useWorkspaceAccountName(account, entityName),
    };
};
