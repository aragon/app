import { addressUtils } from '@aragon/gov-ui-kit';
import { useMemo } from 'react';
import { useTranslations } from '@/shared/components/translationsProvider';
import { daoUtils } from '@/shared/utils/daoUtils';
import { useWorkspaceAccounts } from '../../api/workspaceQueryService';
import {
    type IWorkspaceAccount,
    useWorkspace,
} from '../../api/workspaceService';
import type { WorkspaceAccountState } from '../../constants/workspaceAccountState';
import { workspaceUrlUtils } from '../../utils/workspaceUrlUtils';
import { workspaceUtils } from '../../utils/workspaceUtils';
import { useWorkspaceAccountInfos } from '../useWorkspaceAccountInfos';
import { useWorkspaceAccountNames } from '../useWorkspaceAccountText';
import { useWorkspaceDaos } from '../useWorkspaceDaos';
import { useWorkspaceUrlParams } from '../useWorkspaceUrlParams';

/**
 * ID of the option aggregating every account of the workspace. It cannot collide with an account ID, which is always
 * `{network}-{address}`.
 */
export const allAccountsOptionId = 'all';

export interface IWorkspaceAccountOption {
    /**
     * ID of the option, which is the account ID, or `allAccountsOptionId` for the aggregated one. It is
     * also the account segment of the URL the option leads to.
     */
    id: string;
    /**
     * Label of the option, as plain text, as the account rows name the account: your name, else the DAO's own, else
     * what the address book knows, else its short address.
     */
    label: string;
    /**
     * Whether the label is a name rather than the short address.
     */
    hasName?: boolean;
    /**
     * Account of the option, undefined for the aggregated one.
     */
    account?: IWorkspaceAccount;
    /**
     * Whether this is the option aggregating every account of the workspace.
     */
    isAllAccounts: boolean;
    /**
     * Whether the account is named by the URL only, i.e. not held by the workspace. Its `account` is synthesized
     * from the accounts API and stays undefined until the API resolves the address to a DAO or a Safe.
     */
    isExternal: boolean;
    /**
     * What the accounts API says an external account is (`workspaceUtils.resolveAccountState`), undefined while the
     * lookup is pending, when it placed nothing, and for every other option.
     */
    accountState?: WorkspaceAccountState;
}

export interface IUseWorkspaceAccountOptionsResult {
    /**
     * Accounts the reader can switch to, the aggregated one first.
     */
    options: IWorkspaceAccountOption[];
    /**
     * Scope of the current URL as it spells it, undefined on "All accounts".
     */
    scope?: string;
    /**
     * Option the URL names: the aggregated one, an account of the workspace, or an external option for an account
     * the workspace does not hold. Undefined while the workspace loads and for a segment that is not an account ID.
     */
    activeOption?: IWorkspaceAccountOption;
    /**
     * Whether the URL aggregates every account of the workspace.
     */
    isAllAccounts: boolean;
    /**
     * Accounts the page is scoped to: every account of the workspace on the aggregated scope, otherwise the account
     * of `activeOption`. Empty when that account is not known (yet), never widened to the whole workspace.
     */
    scopedAccounts: IWorkspaceAccount[];
    /**
     * Whether the scope is still being resolved: the workspace is loading, or the accounts API is resolving the
     * external account.
     */
    isPending: boolean;
}

/**
 * Accounts of the workspace the reader can switch to, plus the account the URL is scoped to.
 *
 * The account is read from the `scope` query parameter rather than from state, so there is nothing to keep in sync:
 * the URL is the selection. On an account page it is the selector's scope, not the page account. That is a hook and
 * not a context because both reads below go through React Query, whose cache already shares them across every
 * component on the page.
 *
 * Every account of the workspace becomes an option, DAO and Safe alike, so a Safe can be scoped to like a DAO.
 *
 * The URL can name an account the workspace does not hold, e.g. after opening a shared link in another workspace.
 * That account becomes an **external** option rather than an undefined `activeOption`, which every page would read as
 * the aggregated scope: its type and name come from the accounts API (the same single-account query
 * `WorkspaceExternalAccountBanner` reads, so it is usually cached), and its `account` is only set once the type is known,
 * as every consumer branches on it. Pages read `scopedAccounts` instead of re-deriving the selection, so an external
 * account that is pending or unresolvable narrows the page to nothing rather than widening it to every account.
 *
 * `scope` and `activeOption` are not interchangeable. `scope` is the raw query parameter, read only to build
 * links (`NavigationWorkspace`). `activeOption` is the resolved account, handed to the selector and the aside cards,
 * while pages narrow their requests by `scopedAccounts`. No page resolves the scope again: two resolvers drift.
 *
 * The scope is resolved through `workspaceUtils.findAccountById` rather than by comparing ID strings: stored IDs are
 * checksummed by `buildAccountId` while a URL may carry any casing.
 */
export const useWorkspaceAccountOptions =
    (): IUseWorkspaceAccountOptionsResult => {
        const { t } = useTranslations();

        // A URL without a scope is on "All accounts".
        const { workspaceId, scope } = useWorkspaceUrlParams();

        const { data: workspace, isPending: isWorkspacePending } = useWorkspace(
            { urlParams: { id: workspaceId ?? '' } },
            { enabled: workspaceId != null },
        );

        const accounts = workspace?.accounts;
        const { data: accountInfos } = useWorkspaceAccountInfos(accounts, {
            enabled: accounts != null && accounts.length > 0,
        });

        const isAllAccounts = scope == null;

        const activeAccount =
            scope == null
                ? undefined
                : workspaceUtils.findAccountById(accounts ?? [], scope);

        // A valid account ID the loaded workspace does not hold.
        const externalScope =
            accounts != null &&
            activeAccount == null &&
            workspaceUrlUtils.parseScope(scope) != null
                ? scope
                : undefined;
        const isExternal = externalScope != null;

        const externalRef = useMemo(
            () =>
                externalScope != null
                    ? daoUtils.parseDaoId(externalScope)
                    : undefined,
            [externalScope],
        );
        const {
            data: externalInfos,
            error: externalInfosError,
            isPending: isExternalInfosPending,
        } = useWorkspaceAccounts(
            {
                body: {
                    accounts: externalRef != null ? [externalRef] : [],
                },
            },
            { enabled: externalRef != null },
        );
        // Shared with the selector's avatars, so usually cached already.
        const { daos } = useWorkspaceDaos(accounts);
        // Each account's text, by the rule of the account rows: your name, else the DAO's own, else what the address
        // book knows. The external account last.
        const accountNames = useWorkspaceAccountNames([
            ...(accounts ?? []).map((account) => ({
                ...account,
                name: workspaceUtils.getDaoName(
                    workspaceUtils.findAccountInfo(accountInfos, account),
                    daos[account.id],
                ),
            })),
            ...(externalRef == null
                ? []
                : [
                      {
                          ...externalRef,
                          name: workspaceUtils.getDaoName(externalInfos?.[0]),
                      },
                  ]),
        ]);

        const options = useMemo<IWorkspaceAccountOption[]>(() => {
            const accountOptions = (accounts ?? []).map((account, index) => {
                const name = accountNames[index];

                return {
                    id: account.id,
                    label:
                        name ?? addressUtils.truncateAddress(account.address),
                    hasName: name != null,
                    account,
                    isAllAccounts: false,
                    isExternal: false,
                };
            });

            const allAccountsOption = {
                id: allAccountsOptionId,
                label: t(
                    'app.workspace.useWorkspaceAccountOptions.allAccounts',
                ),
                isAllAccounts: true,
                isExternal: false,
            };

            if (externalRef == null || externalScope == null) {
                return [allAccountsOption, ...accountOptions];
            }

            // The lookup names a single account, so its only entry is that account.
            const externalInfo = externalInfos?.[0];

            // The rule `workspaceAccountInfoUtils.resolveAccount` applies on the server, so both agree.
            const accountState = workspaceUtils.resolveAccountState(
                externalInfo,
                externalInfosError,
            );
            const externalType = workspaceUtils.getAccountType(externalInfo);
            const externalAccount: IWorkspaceAccount | undefined =
                externalInfo != null && externalType != null
                    ? {
                          id: workspaceUtils.buildAccountId(externalInfo),
                          type: externalType,
                          network: externalInfo.network,
                          address: externalInfo.address,
                      }
                    : undefined;

            const externalName = accountNames.at(-1);
            const externalOption = {
                // The scope as is, so the option names the account being looked at.
                id: externalScope,
                label:
                    externalName ??
                    addressUtils.truncateAddress(externalRef.address),
                hasName: externalName != null,
                account: externalAccount,
                isAllAccounts: false,
                isExternal: true,
                accountState,
            };

            return [allAccountsOption, ...accountOptions, externalOption];
        }, [
            accounts,
            externalScope,
            externalRef,
            externalInfos,
            externalInfosError,
            accountNames,
            t,
        ]);

        const activeOptionId =
            activeAccount?.id ?? scope ?? allAccountsOptionId;
        const activeOption = options.find(
            (option) => option.id === activeOptionId,
        );

        const scopedAccounts = isAllAccounts
            ? (accounts ?? [])
            : activeOption?.account != null
              ? [activeOption.account]
              : [];

        const isPending =
            isWorkspacePending || (isExternal && isExternalInfosPending);

        return {
            options,
            scope,
            activeOption,
            isAllAccounts,
            scopedAccounts,
            isPending,
        };
    };
