'use client';

import {
    AddressNetworkProvider,
    AddressPickerProvider,
    AddressResolutionProvider,
    ChainEntityType,
    type IAddressPickerAddValue,
    type IAddressPickerContext,
    useBlockExplorer,
} from '@aragon/gov-ui-kit';
import { useQueryClient } from '@tanstack/react-query';
import { useParams, useSearchParams } from 'next/navigation';
import { type ReactNode, useCallback, useEffect, useMemo } from 'react';
import { wagmiConfig } from '@/modules/application/constants/wagmi';
import { permissionEntityUtils } from '@/modules/settings/utils/permissionEntityUtils';
import {
    workspaceServiceKeys,
    workspaceStorageKey,
} from '@/modules/workspace/api/workspaceService';
import { WorkspaceDialogId } from '@/modules/workspace/constants/workspaceDialogId';
import type { IWorkspaceAliasDialogParams } from '@/modules/workspace/dialogs/workspaceAliasDialog';
import { scopeParam } from '@/modules/workspace/utils/workspaceUrlUtils';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { useFeatureFlags } from '@/shared/components/featureFlagsProvider';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useAddressBookEntries } from '../../hooks/useAddressBookEntries';
import { useRecentAddresses } from '../../hooks/useRecentAddresses';
import { addressBookUtils } from '../../utils/addressBookUtils';
import { recentAddressesUtils } from '../../utils/recentAddressesUtils';
import { createAddressResolver } from '../../utils/resolveAddress';
import { AddressPopoverAvatar } from '../addressPopoverAvatar';

// One resolver for the app: the kit clears what it resolved when the function changes.
const resolve = createAddressResolver(wagmiConfig);

// The zero address and the permission sentinels stand for no address or for any: never named.
const canEdit = (address: string) =>
    !permissionEntityUtils.isUnnameable(address);

// The avatar left of a popover title.
const renderAvatar = (address: string, chainId?: number) => (
    <AddressPopoverAvatar address={address} chainId={chainId} />
);

export interface IAddressBookProviderProps {
    children?: ReactNode;
}

/**
 * Feeds the kit with the names of the workspaces, so every widget that shows an address
 * shows its name. ENS names resolve on mainnet for the addresses with no saved name. With the `workspaces` flag on,
 * the pencil of every address popover opens the dialog that names or renames the address; with it off, the popovers
 * show the names but no pencil. Every popover shows the avatar of its address. The network of the page (a DAO, an account, or the
 * account the page is scoped to) is the default network of every address below, so its widgets and hooks need no chain id; a
 * screen that lists accounts of several networks passes one per account.
 */
export const AddressBookProvider: React.FC<IAddressBookProviderProps> = (
    props,
) => {
    const { children } = props;

    // A name is saved to the workspace of the page. Elsewhere, the dialog saves to the only workspace, or asks which
    // one when there are several.
    const { entries, workspace, pageWorkspaceId, pickerGroups } =
        useAddressBookEntries();
    const { open } = useDialogContext();
    const { isEnabled } = useFeatureFlags();
    const { t } = useTranslations();
    const isWorkspacesEnabled = isEnabled('workspaces');
    const recentAddresses = useRecentAddresses();
    // Both are null outside the App Router, e.g. in tests that do not mock the route.
    const network = useParams<{ network?: string }>()?.network;
    const scope = useSearchParams()?.get(scopeParam) ?? undefined;
    const chainId = addressBookUtils.getRouteChainId({ network, scope });
    const queryClient = useQueryClient();

    // The registry changed in another tab: reload the lists, the entries follow.
    useEffect(() => {
        const handleStorage = (event: StorageEvent) => {
            // A null key means the storage was cleared.
            if (event.key === workspaceStorageKey || event.key === null) {
                void queryClient.invalidateQueries({
                    queryKey: workspaceServiceKeys.workspaceList(),
                });
            }
        };

        window.addEventListener('storage', handleStorage);

        return () => window.removeEventListener('storage', handleStorage);
    }, [queryClient]);

    // The explorer page of an address, as every explorer link of the app builds it.
    const { buildEntityUrl } = useBlockExplorer();
    const buildExplorerUrl = useCallback(
        (address: string, explorerChainId: number) =>
            buildEntityUrl({
                type: ChainEntityType.ADDRESS,
                id: address,
                chainId: explorerChainId,
            }),
        [buildEntityUrl],
    );

    const handleEdit = useCallback(
        (address: string, editChainId?: number) => {
            const dialogParams: IWorkspaceAliasDialogParams = {
                workspaceId: pageWorkspaceId,
                address,
                chainId: editChainId,
            };
            open(WorkspaceDialogId.ALIAS, { params: dialogParams });
        },
        [open, pageWorkspaceId],
    );

    // "Add address" in an address field: the dialog that names an address, filled with what was typed; the field then
    // picks the saved address.
    const handleAdd = useCallback(
        (value: IAddressPickerAddValue) =>
            new Promise<string | undefined>((resolve) => {
                const dialogParams: IWorkspaceAliasDialogParams = {
                    workspaceId: pageWorkspaceId,
                    address: value.address,
                    name: value.name,
                    chainId: value.chainId,
                    onDone: resolve,
                };
                open(WorkspaceDialogId.ALIAS, {
                    params: dialogParams,
                    stack: true,
                });
            }),
        [open, pageWorkspaceId],
    );

    // What address fields offer to pick from: the addresses last used on this device, and the names of the workspaces
    // with the `workspaces` flag on. Recent addresses hold no workspace data, so they show with the flag off too.
    const picker = useMemo<IAddressPickerContext>(() => {
        const groups = isWorkspacesEnabled ? pickerGroups : [];

        return {
            recent: {
                rows: recentAddresses,
                onRecord: ({ address, chainId }) =>
                    recentAddressesUtils.record(address, chainId),
                onRemove: ({ address, chainId }) =>
                    recentAddressesUtils.remove(address, chainId),
            },
            groups: groups.map((group) => ({
                ...group,
                // Only the current workspace is tagged: another named like it is told apart.
                info: group.isCurrent
                    ? t(
                          'app.workspace.addressBook.addressPicker.currentWorkspace',
                      )
                    : undefined,
            })),
            onAdd:
                isWorkspacesEnabled && workspace != null
                    ? handleAdd
                    : undefined,
        };
    }, [
        recentAddresses,
        isWorkspacesEnabled,
        pickerGroups,
        workspace,
        handleAdd,
        t,
    ]);

    return (
        <AddressResolutionProvider
            buildExplorerUrl={buildExplorerUrl}
            canEdit={canEdit}
            entries={entries}
            // No workspaces, or none to save in: no edit button.
            onEdit={
                isEnabled('workspaces') && workspace != null
                    ? handleEdit
                    : undefined
            }
            renderAvatar={renderAvatar}
            resolve={resolve}
        >
            <AddressNetworkProvider chainId={chainId}>
                <AddressPickerProvider value={picker}>
                    {children}
                </AddressPickerProvider>
            </AddressNetworkProvider>
        </AddressResolutionProvider>
    );
};
