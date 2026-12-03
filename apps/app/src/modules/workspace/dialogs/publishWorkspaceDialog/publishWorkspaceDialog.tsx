'use client';

import {
    AlertCard,
    Avatar,
    addressUtils,
    Dialog,
    Heading,
    invariant,
} from '@aragon/gov-ui-kit';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useBlockNavigationContext } from '@/shared/components/blockNavigationContext';
import {
    type IDialogComponentProps,
    useDialogContext,
} from '@/shared/components/dialogProvider';
import { useTranslations } from '@/shared/components/translationsProvider';
import { workspaceAccountsOptions } from '../../api/workspaceQueryService';
import {
    useCreateWorkspace,
    workspaceServiceKeys,
} from '../../api/workspaceService';
import type {
    ICreateWorkspaceFormAccount,
    ICreateWorkspaceFormData,
} from '../../components/createWorkspaceForm';
import { useResolveWorkspaceAvatar } from '../../hooks/useResolveWorkspaceAvatar';
import { workspaceAliasUtils } from '../../utils/workspaceAliasUtils';
import {
    workspaceAllAccountsSegment,
    workspaceUtils,
} from '../../utils/workspaceUtils';
import { workspaceWelcomeUtils } from '../../utils/workspaceWelcomeUtils';
import { publishWorkspaceDialogUtils } from './publishWorkspaceDialogUtils';

export interface IPublishWorkspaceDialogParams {
    /**
     * Values of the create-workspace form.
     */
    values: ICreateWorkspaceFormData;
}

export interface IPublishWorkspaceDialogProps
    extends IDialogComponentProps<IPublishWorkspaceDialogParams> {}

type PublishWorkspaceStatus = 'idle' | 'pending' | 'error' | 'success';

export const PublishWorkspaceDialog: React.FC<IPublishWorkspaceDialogProps> = (
    props,
) => {
    const { location } = props;

    invariant(
        location.params != null,
        'PublishWorkspaceDialog: required parameters must be set.',
    );

    const { values } = location.params;
    const { name, description, avatar, accounts, targets } = values;

    const { t } = useTranslations();
    const { close } = useDialogContext();
    const { setIsBlocked } = useBlockNavigationContext();

    const [status, setStatus] = useState<PublishWorkspaceStatus>('idle');
    const [linkError, setLinkError] = useState<{
        key: 'tooManyLinks' | 'linkTooLong';
        name: string;
    }>();

    const resolveAvatarUri = useResolveWorkspaceAvatar();
    const { mutateAsync: createWorkspace, data: createdWorkspace } =
        useCreateWorkspace();

    const queryClient = useQueryClient();

    // Resolves the type of every account in one call, the authoritative read right before the workspace is stored.
    const resolveAccountInfos = async (
        formAccounts: ICreateWorkspaceFormAccount[],
    ) => {
        if (formAccounts.length === 0) {
            return [];
        }

        const accountRefs = formAccounts.map(({ network, address }) => ({
            network,
            address,
        }));

        return await queryClient.fetchQuery(
            workspaceAccountsOptions({ body: { accounts: accountRefs } }),
        );
    };

    const handlePublishWorkspace = async () => {
        // The store's limits on links, said before anything is pinned or saved, naming what goes over them.
        const overLimit = [
            { name, links: values.resources },
            ...accounts.map((account) => ({
                name:
                    account.metadata?.name ??
                    addressUtils.truncateAddress(account.address),
                links: account.metadata?.resources,
            })),
        ].find(({ links = [] }) =>
            // Checked as they are saved: with their protocol.
            workspaceAliasUtils.exceedsLinkLimits(
                links.map((link) => ({
                    ...link,
                    url: workspaceUtils.ensureUrlProtocol(link.url),
                })),
            ),
        );

        if (overLimit != null) {
            const isTooMany =
                (overLimit.links?.length ?? 0) > workspaceAliasUtils.maxLinks;
            setLinkError({
                key: isTooMany ? 'tooManyLinks' : 'linkTooLong',
                name: overLimit.name,
            });
            return;
        }

        setLinkError(undefined);
        setStatus('pending');

        try {
            const accountInfos = await resolveAccountInfos(accounts);

            const avatarUri = await resolveAvatarUri(avatar);
            const accountAvatars =
                publishWorkspaceDialogUtils.getAccountAvatars(accounts);
            const accountAvatarUris: (string | undefined)[] = [];

            for (const accountAvatar of accountAvatars) {
                accountAvatarUris.push(await resolveAvatarUri(accountAvatar));
            }

            const body = publishWorkspaceDialogUtils.buildWorkspace({
                values,
                avatarUri,
                accountAvatarUris,
                accountInfos,
            });
            const workspace = await createWorkspace({ body });

            await Promise.all([
                queryClient.invalidateQueries({
                    queryKey: workspaceServiceKeys.workspaceList(),
                }),
                queryClient.invalidateQueries({
                    queryKey: workspaceServiceKeys.workspace({
                        urlParams: { id: workspace.id },
                    }),
                }),
            ]);

            setStatus('success');
            // The user enters a workspace they just created: owe them the welcome dialog once (see
            // `workspaceWelcomeUtils`).
            workspaceWelcomeUtils.markPendingWelcome();
        } catch {
            setStatus('error');
        }
    };

    const isSuccess = status === 'success';

    // The workspace forms block navigation while dirty, which makes the shared Link wrapper ask the user to confirm
    // leaving the page. Once the workspace is stored, navigating away is the intended outcome, therefore navigation
    // is unblocked before the success link is rendered.
    useEffect(() => {
        if (isSuccess) {
            setIsBlocked(false);
        }
    }, [isSuccess, setIsBlocked]);

    const primaryAction = isSuccess
        ? {
              label: t('app.workspace.publishWorkspaceDialog.button.success'),
              href: workspaceUtils.getAccountScopeUrl(
                  createdWorkspace!.id,
                  workspaceAllAccountsSegment,
                  'overview',
              ),
              onClick: () => close(location.id),
          }
        : {
              label: t(
                  status === 'error'
                      ? 'app.workspace.publishWorkspaceDialog.button.retry'
                      : 'app.workspace.publishWorkspaceDialog.create.submit',
              ),
              isLoading: status === 'pending',
              onClick: () => void handlePublishWorkspace(),
          };

    return (
        <>
            <Dialog.Header
                title={t('app.workspace.publishWorkspaceDialog.create.title')}
            />
            <Dialog.Content className="flex flex-col gap-group px-inset-surface-wide pt-inset-surface-flat--fixed-16 pb-inset-surface-wide">
                <div className="flex items-center gap-related">
                    <Avatar alt={name} size="lg" src={avatar?.url} />
                    <div className="flex min-w-0 flex-col gap-tight">
                        <Heading as="h3" typeClassName="type-title-item">
                            {name}
                        </Heading>
                        <p className="type-body-compact--unstepped text-surface-secondary">
                            {t('app.workspace.publishWorkspaceDialog.summary', {
                                accounts: accounts.length,
                                targets: targets.length,
                            })}
                        </p>
                    </div>
                </div>
                {description !== '' && (
                    <p className="type-body--unstepped text-surface-secondary">
                        {description}
                    </p>
                )}
                {status === 'error' && (
                    <AlertCard
                        message={t(
                            'app.workspace.publishWorkspaceDialog.create.error.title',
                        )}
                        variant="critical"
                    >
                        {t(
                            'app.workspace.publishWorkspaceDialog.create.error.description',
                        )}
                    </AlertCard>
                )}
                {linkError != null && (
                    <AlertCard
                        message={t(
                            `app.workspace.publishWorkspaceDialog.create.${linkError.key}`,
                            {
                                name: linkError.name,
                                count: workspaceAliasUtils.maxLinks,
                                nameLength:
                                    workspaceAliasUtils.maxLinkNameLength,
                                urlLength: workspaceAliasUtils.maxLinkUrlLength,
                            },
                        )}
                        variant="critical"
                    />
                )}
                {isSuccess && (
                    <AlertCard
                        message={t(
                            'app.workspace.publishWorkspaceDialog.create.success',
                        )}
                        variant="success"
                    />
                )}
            </Dialog.Content>
            <Dialog.Footer
                hasError={status === 'error'}
                primaryAction={primaryAction}
            />
        </>
    );
};
