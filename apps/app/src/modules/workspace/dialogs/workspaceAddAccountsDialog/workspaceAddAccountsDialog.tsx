'use client';

import {
    AlertCard,
    addressUtils,
    Dialog,
    invariant,
    revealUnsafeCharacters,
} from '@aragon/gov-ui-kit';
import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useWalletAccount } from '@/modules/application/hooks/useWalletAccount';
import {
    type IDialogComponentProps,
    useDialogContext,
} from '@/shared/components/dialogProvider';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import {
    type IWorkspaceAccount,
    type IWorkspaceAccountDetails,
    useAddWorkspaceAccount,
    useWorkspace,
    workspaceServiceKeys,
} from '../../api/workspaceService';
import {
    WorkspaceAccountSelect,
    WorkspaceAccountSelectStatusAlert,
} from '../../components/workspaceAccountSelect';
import { useWorkspaceCreateAccountDialog } from '../../hooks/useWorkspaceCreateAccountDialog';
import { useWorkspaceNameSafes } from '../../hooks/useWorkspaceNameSafes';
import { workspaceAnalyticsUtils } from '../../utils/workspaceAnalyticsUtils';
import { workspaceUtils } from '../../utils/workspaceUtils';

export interface IWorkspaceAddAccountsDialogParams {
    /**
     * ID of the workspace to add the accounts to.
     */
    workspaceId: string;
}

export interface IWorkspaceAddAccountsDialogProps
    extends IDialogComponentProps<IWorkspaceAddAccountsDialogParams> {}

export const WorkspaceAddAccountsDialog: React.FC<
    IWorkspaceAddAccountsDialogProps
> = (props) => {
    const { location } = props;

    invariant(
        location.params != null,
        'WorkspaceAddAccountsDialog: required parameters must be set.',
    );

    const { workspaceId } = location.params;

    const { t } = useTranslations();
    const { close } = useDialogContext();
    const queryClient = useQueryClient();

    const { data: workspace } = useWorkspace({
        urlParams: { id: workspaceId },
    });
    const { mutateAsync: addWorkspaceAccount } = useAddWorkspaceAccount();

    const [selected, setSelected] = useState<IWorkspaceAccount[]>([]);
    // The name and details of the accounts created here, by account ID: saved as their aliases.
    const [createdDetails, setCreatedDetails] = useState<
        Record<string, IWorkspaceAccountDetails>
    >({});

    // The suggestions belong to the wallet, so another wallet starts from an empty selection.
    const { address } = useWalletAccount();
    const [selectionAddress, setSelectionAddress] = useState(address);
    if (selectionAddress !== address) {
        setSelectionAddress(address);
        setSelected([]);
    }
    const [isAdding, setIsAdding] = useState(false);
    const [hasError, setHasError] = useState(false);

    const nameSafes = useWorkspaceNameSafes();
    // Every account added here, over all attempts: once the dialog closes by its own buttons (✕ or a successful add),
    // the Safes among them that were not created here are named, even those added before a later one failed. Escape
    // and a click outside only close it.
    const addedRef = useRef<IWorkspaceAccount[]>([]);
    const handleClose = () => {
        close(location.id);
        nameSafes(
            workspaceId,
            addedRef.current.filter(
                (account) => createdDetails[account.id] == null,
            ),
        );
    };

    // The IDs of the accounts created here, whose adding started in the create dialog.
    const createdIdsRef = useRef(new Set<string>());

    const openCreateAccount = useWorkspaceCreateAccountDialog();
    const handleCreateAccount = () =>
        openCreateAccount(
            {
                onCreated: (account, details) => {
                    createdIdsRef.current.add(account.id);
                    if (details != null) {
                        setCreatedDetails((current) => ({
                            ...current,
                            [account.id]: details,
                        }));
                    }
                    setSelected((current) =>
                        current.some((selected) =>
                            workspaceUtils.isSameNetworkAddress(
                                selected,
                                account,
                            ),
                        )
                            ? current
                            : [...current, account],
                    );
                },
            },
            { stack: true },
        );

    const handleAdd = async () => {
        setIsAdding(true);
        setHasError(false);
        let isAdded = false;
        workspaceAnalyticsUtils.trackSelectionAddStart(
            selected,
            createdIdsRef.current,
        );

        try {
            // One at a time: each write reads the stored workspace, so the accounts add up.
            for (const account of selected) {
                await addWorkspaceAccount({
                    urlParams: { id: workspaceId },
                    body: { account, details: createdDetails[account.id] },
                });
                addedRef.current.push(account);
                workspaceAnalyticsUtils.trackSelectionAdded(
                    [account],
                    createdIdsRef.current,
                    workspaceId,
                );
                // Leaves the selection once held, so a retry after a failure counts and adds only the rest.
                setSelected((current) =>
                    current.filter(
                        (selected) =>
                            !workspaceUtils.isSameNetworkAddress(
                                selected,
                                account,
                            ),
                    ),
                );
            }

            isAdded = true;
        } catch {
            setHasError(true);
        } finally {
            // Also after a partial failure, so the accounts already added show as held.
            await Promise.all([
                queryClient.invalidateQueries({
                    queryKey: workspaceServiceKeys.workspace({
                        urlParams: { id: workspaceId },
                    }),
                }),
                queryClient.invalidateQueries({
                    queryKey: workspaceServiceKeys.workspaceList(),
                }),
            ]);
            setIsAdding(false);
        }

        if (isAdded) {
            handleClose();
        }
    };

    // A named account whose address already has your name for all networks gets a second name, for its network.
    const secondNames = selected.flatMap((account) => {
        const allNetworksName = workspace?.aliases?.find(
            (alias) =>
                alias.network == null &&
                addressUtils.isAddressEqual(alias.address, account.address),
        )?.name;
        const newName = createdDetails[account.id]?.name;

        return allNetworksName == null || newName == null
            ? []
            : [
                  {
                      id: account.id,
                      network: networkDefinitions[account.network].name,
                      newName,
                      // A stored name can fail the rules: its hidden characters show as codes.
                      oldName: revealUnsafeCharacters(allNetworksName),
                  },
              ];
    });

    const addLabel =
        selected.length === 0
            ? t('app.workspace.workspaceAddAccountsDialog.action.add')
            : selected.length === 1
              ? t('app.workspace.workspaceAddAccountsDialog.action.addOne')
              : t('app.workspace.workspaceAddAccountsDialog.action.addMany', {
                    count: selected.length,
                });

    return (
        <>
            <Dialog.Header
                description={t(
                    'app.workspace.workspaceAddAccountsDialog.description',
                )}
                onClose={handleClose}
                title={t('app.workspace.workspaceAddAccountsDialog.title')}
            />
            <Dialog.Content className="flex flex-col gap-group pb-group">
                <WorkspaceAccountSelectStatusAlert />
                {workspace != null && (
                    // Not keyed by address: accounts added by address belong to no wallet, so they stay.
                    <WorkspaceAccountSelect
                        onChange={setSelected}
                        value={selected}
                        workspaceAccounts={workspace.accounts}
                    />
                )}
                {secondNames.map(({ id, ...names }) => (
                    <AlertCard
                        key={id}
                        message={t(
                            'app.workspace.workspaceAddAccountsDialog.secondName',
                            names,
                        )}
                        variant="info"
                    />
                ))}
                {hasError && (
                    <AlertCard
                        message={t(
                            'app.workspace.workspaceAddAccountsDialog.error',
                        )}
                        variant="critical"
                    />
                )}
            </Dialog.Content>
            <Dialog.Footer
                primaryAction={{
                    label: addLabel,
                    onClick: handleAdd,
                    disabled: selected.length === 0 || isAdding,
                    isLoading: isAdding,
                }}
                secondaryAction={{
                    label: t(
                        'app.workspace.workspaceAddAccountsDialog.action.createAccount',
                    ),
                    onClick: handleCreateAccount,
                }}
            />
        </>
    );
};
