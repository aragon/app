'use client';

import { Button, Dropdown, IconType } from '@aragon/gov-ui-kit';
import { useQueryClient } from '@tanstack/react-query';
import {
    useParams,
    usePathname,
    useRouter,
    useSearchParams,
} from 'next/navigation';
import { Banner } from '@/shared/components/banner';
import { useTranslations } from '@/shared/components/translationsProvider';
import type { IWorkspaceAccountPageParams } from '@/shared/types';
import {
    type IWorkspace,
    useAddWorkspaceAccount,
    useWorkspace,
    useWorkspaceList,
    workspaceServiceKeys,
} from '../../api/workspaceService';
import { useWorkspaceAccountOptions } from '../../hooks/useWorkspaceAccountOptions';
import { useWorkspaceNameSafes } from '../../hooks/useWorkspaceNameSafes';
import { workspaceUtils } from '../../utils/workspaceUtils';

export interface IWorkspaceExternalAccountBannerProps {}

/**
 * Banner of the account-scoped workspace pages when the route names an account the workspace does not hold (an
 * external option of `useWorkspaceAccountOptions`), offering to add it to this workspace or to another one.
 */
export const WorkspaceExternalAccountBanner: React.FC<
    IWorkspaceExternalAccountBannerProps
> = () => {
    const { t } = useTranslations();
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const queryClient = useQueryClient();

    const { workspaceId } =
        useParams<Pick<IWorkspaceAccountPageParams, 'workspaceId'>>();
    const { activeOption, accountId } = useWorkspaceAccountOptions();
    const activeOptionText = activeOption?.label ?? '';

    const { data: currentWorkspace } = useWorkspace({
        urlParams: { id: workspaceId },
    });
    const { data: workspaces = [] } = useWorkspaceList();

    const {
        mutate: addWorkspaceAccount,
        isPending: isUpdating,
        isError,
    } = useAddWorkspaceAccount();
    const nameSafes = useWorkspaceNameSafes();

    const account = activeOption?.account;

    // Until the API resolves the address as a DAO or a Safe there is nothing to add: the lookup is pending, the
    // address is not found or unavailable (both said by the page), or the lookup resolved nothing.
    if (!activeOption?.isExternal || account == null) {
        return null;
    }

    const otherWorkspaces = workspaces.filter(
        (workspace) =>
            workspace.id !== workspaceId &&
            workspaceUtils.findAccountById(workspace.accounts, accountId) ==
                null,
    );

    const handleAdded = async (target: IWorkspace) => {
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
            router.push(
                workspaceUtils.getWorkspaceSwapUrl(
                    pathname,
                    target.id,
                    searchParams.toString(),
                ),
            );
        }
    };

    const addToWorkspace = (targetId: string) =>
        addWorkspaceAccount(
            { urlParams: { id: targetId }, body: { account } },
            { onSuccess: handleAdded },
        );

    const handleAddToCurrent = () => addToWorkspace(workspaceId);

    const translationNamespace = 'app.workspace.workspaceExternalAccountBanner';

    const message = isError
        ? t(`${translationNamespace}.error`)
        : t(`${translationNamespace}.message`, {
              account: activeOptionText,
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
