'use client';

import { AlertCard, CardEmptyState, IconType } from '@aragon/gov-ui-kit';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { Page } from '@/shared/components/page';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import {
    type IWorkspace,
    type IWorkspaceAccount,
    useRemoveWorkspaceAccount,
    workspaceServiceKeys,
} from '../../api/workspaceService';
import { WorkspaceAccountItem } from '../../components/workspaceAccountItem';
import { WorkspaceDialogId } from '../../constants/workspaceDialogId';
import type { IWorkspaceAliasDialogParams } from '../../dialogs/workspaceAliasDialog';
import { useWorkspaceAddAccountsDialog } from '../../hooks/useWorkspaceAddAccountsDialog';
import { useWorkspaceDaos } from '../../hooks/useWorkspaceDaos';

export interface IWorkspaceAdminAccountsProps {
    /**
     * Workspace to display the accounts of.
     */
    workspace: IWorkspace;
}

export const WorkspaceAdminAccounts: React.FC<IWorkspaceAdminAccountsProps> = (
    props,
) => {
    const { workspace } = props;
    const { id, accounts } = workspace;

    const { t } = useTranslations();
    const queryClient = useQueryClient();
    const { open } = useDialogContext();

    const { daos } = useWorkspaceDaos(accounts);
    const { mutateAsync: removeWorkspaceAccount } = useRemoveWorkspaceAccount();
    const [hasRemoveError, setHasRemoveError] = useState(false);

    const handleRemove = async (account: IWorkspaceAccount) => {
        setHasRemoveError(false);

        try {
            await removeWorkspaceAccount({
                urlParams: { id },
                body: { accountId: account.id },
            });
            await Promise.all([
                queryClient.invalidateQueries({
                    queryKey: workspaceServiceKeys.workspace({
                        urlParams: { id },
                    }),
                }),
                queryClient.invalidateQueries({
                    queryKey: workspaceServiceKeys.workspaceList(),
                }),
            ]);
        } catch {
            setHasRemoveError(true);
        }
    };

    // The name dialog of the address book, for the account's address on its network.
    const handleEditName = (account: IWorkspaceAccount) => {
        const params: IWorkspaceAliasDialogParams = {
            workspaceId: id,
            address: account.address,
            chainId: networkDefinitions[account.network].id,
        };
        open(WorkspaceDialogId.ALIAS, { params });
    };

    const handleAddAccounts = useWorkspaceAddAccountsDialog(id);

    return (
        <Page.MainSection
            action={{
                label: t('app.workspace.workspaceAdminPage.accounts.add'),
                iconLeft: IconType.PLUS,
                variant: 'secondary',
                onClick: handleAddAccounts,
            }}
            className="gap-group--fixed-12"
            inset={false}
            title={t('app.workspace.workspaceAdminPage.accounts.title')}
        >
            {hasRemoveError && (
                <AlertCard
                    message={t(
                        'app.workspace.workspaceAdminPage.accounts.removeError',
                    )}
                    variant="critical"
                />
            )}
            {accounts.length === 0 ? (
                <CardEmptyState
                    description={t(
                        'app.workspace.workspaceAdminPage.accounts.empty.description',
                    )}
                    heading={t(
                        'app.workspace.workspaceAdminPage.accounts.empty.heading',
                    )}
                    isStacked={false}
                    objectIllustration={{ object: 'WALLET' }}
                />
            ) : (
                <div className="flex flex-col gap-group--fixed-12">
                    {accounts.map((account) => (
                        <WorkspaceAccountItem
                            account={account}
                            dao={daos[account.id]}
                            key={account.id}
                            onEditName={() => handleEditName(account)}
                            onRemove={() => handleRemove(account)}
                        />
                    ))}
                </div>
            )}
        </Page.MainSection>
    );
};
