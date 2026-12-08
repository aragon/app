'use client';

import { addressUtils, Button, Dropdown, IconType } from '@aragon/gov-ui-kit';
import { useQueryClient } from '@tanstack/react-query';
import {
    useParams,
    usePathname,
    useRouter,
    useSearchParams,
} from 'next/navigation';
import { useMemo } from 'react';
import { Banner } from '@/shared/components/banner';
import { useTranslations } from '@/shared/components/translationsProvider';
import type { IWorkspaceAccountPageParams } from '@/shared/types';
import { useWorkspaceAccounts } from '../../api/workspaceQueryService';
import {
    type IWorkspace,
    type IWorkspaceAccount,
    useAddWorkspaceAccount,
    useWorkspace,
    useWorkspaceList,
    workspaceServiceKeys,
} from '../../api/workspaceService';
import { useCurrentWorkspaceId } from '../../hooks/useCurrentWorkspaceId';
import { useWorkspaceAccountName } from '../../hooks/useWorkspaceAccountText';
import { useWorkspaceNameSafes } from '../../hooks/useWorkspaceNameSafes';
import { useWorkspaceUrlParams } from '../../hooks/useWorkspaceUrlParams';
import { workspaceAnalyticsUtils } from '../../utils/workspaceAnalyticsUtils';
import { workspaceUrlUtils } from '../../utils/workspaceUrlUtils';
import { workspaceUtils } from '../../utils/workspaceUtils';

export interface IWorkspaceExternalAccountBannerProps {}

/**
 * Banner of the workspace pages when the account being looked at is not held by the workspace, offering to add it to
 * this workspace or to another one. The account is the page account on an account page, the scope anywhere else.
 *
 * Rendered by the workspace shell under `WorkspaceGate`, so the workspace has loaded. It shows only once the accounts
 * API has placed the account as a DAO or a Safe: until then there is nothing to add, and a page that cannot serve
 * the account says so itself.
 */
export const WorkspaceExternalAccountBanner: React.FC<
    IWorkspaceExternalAccountBannerProps
> = () => {
    const { t } = useTranslations();
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const queryClient = useQueryClient();

    const workspaceId = useCurrentWorkspaceId();
    const { scope, isPathWorkspace } = useWorkspaceUrlParams();
    // Present on the account pages alone.
    const { network, address } =
        useParams<Partial<IWorkspaceAccountPageParams>>();

    const { data: currentWorkspace } = useWorkspace({
        urlParams: { id: workspaceId },
    });
    const { data: workspaces = [] } = useWorkspaceList();

    // Both shape-checked before any lookup. A path that names no account is a 404 already, whose banner falls back
    // to nothing rather than to the scope: the page account is what the page is about.
    const subject = useMemo(
        () =>
            network != null && address != null
                ? workspaceUrlUtils.parseScope(`${network}-${address}`)
                : workspaceUrlUtils.parseScope(scope),
        [network, address, scope],
    );
    const isHeld =
        subject != null &&
        currentWorkspace?.accounts.some((account) =>
            workspaceUtils.isSameNetworkAddress(account, subject),
        ) === true;
    const isLookedUp = subject != null && currentWorkspace != null && !isHeld;

    // The same single-account query `useWorkspaceAccountOptions` reads for an external scope, so usually cached.
    const { data: accountInfos } = useWorkspaceAccounts(
        { body: { accounts: isLookedUp ? [subject] : [] } },
        { enabled: isLookedUp },
    );

    const {
        mutate: addWorkspaceAccount,
        isPending: isUpdating,
        isError,
    } = useAddWorkspaceAccount();
    const nameSafes = useWorkspaceNameSafes();

    // The lookup names a single account, so its only entry is that account.
    const accountInfo = isLookedUp ? accountInfos?.[0] : undefined;
    const accountType = workspaceUtils.getAccountType(accountInfo);
    // Named as the account rows name it: your name, else its own, else what the address book knows.
    const accountName = useWorkspaceAccountName(
        accountInfo,
        accountInfo?.name ?? undefined,
    );

    if (accountInfo == null || accountType == null) {
        return null;
    }

    const account: IWorkspaceAccount = {
        id: workspaceUtils.buildAccountId(accountInfo),
        type: accountType,
        network: accountInfo.network,
        address: accountInfo.address,
    };
    const label =
        accountName ?? addressUtils.truncateAddress(accountInfo.address);

    const otherWorkspaces = workspaces.filter(
        (workspace) =>
            workspace.id !== workspaceId &&
            workspaceUtils.findAccountById(workspace.accounts, account.id) ==
                null,
    );

    // The same page in the other workspace. A page of a workspace itself names it on the path, any other page by `ws`.
    const getTargetUrl = (targetId: string) =>
        isPathWorkspace
            ? workspaceUrlUtils.getWorkspacePageUrl(targetId, 'settings', {
                  scope,
              })
            : workspaceUrlUtils.withWorkspaceParams(
                  `${pathname}?${searchParams.toString()}`,
                  { ws: targetId, scope },
              );

    const handleAdded = async (target: IWorkspace) => {
        workspaceAnalyticsUtils.trackAccountAdded(
            account,
            'external',
            target.id,
        );
        await Promise.all([
            queryClient.invalidateQueries({
                queryKey: workspaceServiceKeys.workspaceList(),
            }),
            queryClient.invalidateQueries({
                queryKey: workspaceServiceKeys.workspace({
                    urlParams: { id: target.id },
                }),
            }),
        ]);

        // A Safe has no name of its own: the user names it now, in the workspace it joined.
        nameSafes(target.id, [account]);

        if (target.id !== workspaceId) {
            router.push(getTargetUrl(target.id));
        }
    };

    const addToWorkspace = (targetId: string) => {
        workspaceAnalyticsUtils.trackAccountAddStart('external', 1);
        addWorkspaceAccount(
            { urlParams: { id: targetId }, body: { account } },
            { onSuccess: handleAdded },
        );
    };

    const handleAddToCurrent = () => addToWorkspace(workspaceId);

    const translationNamespace = 'app.workspace.workspaceExternalAccountBanner';

    const message = isError
        ? t(`${translationNamespace}.error`)
        : t(`${translationNamespace}.message`, {
              account: label,
              workspace: currentWorkspace?.name ?? '',
          });

    return (
        <Banner message={message}>
            <div className="flex flex-col gap-group--fixed-12 md:flex-row">
                <Button
                    disabled={isUpdating || currentWorkspace == null}
                    iconLeft={IconType.PLUS}
                    isLoading={isUpdating}
                    onClick={handleAddToCurrent}
                    size="sm"
                    variant="secondary"
                >
                    {t(`${translationNamespace}.addToCurrent`)}
                </Button>
                {otherWorkspaces.length > 0 && (
                    <Dropdown.Container
                        disabled={isUpdating}
                        label={t(`${translationNamespace}.addToOther`)}
                        size="sm"
                        variant="tertiary"
                    >
                        {otherWorkspaces.map((workspace) => (
                            <Dropdown.Item
                                key={workspace.id}
                                onSelect={() => addToWorkspace(workspace.id)}
                            >
                                {workspace.name}
                            </Dropdown.Item>
                        ))}
                    </Dropdown.Container>
                )}
            </div>
        </Banner>
    );
};
