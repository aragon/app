'use client';

import {
    AddressNetworkProvider,
    AddressResolutionProvider,
    ChainEntityType,
    MemberAvatar,
} from '@aragon/gov-ui-kit';
import { useQueryClient } from '@tanstack/react-query';
import { useParams, useSearchParams } from 'next/navigation';
import { type ReactNode, useCallback, useEffect } from 'react';
import { wagmiConfig } from '@/modules/application/constants/wagmi';
import { permissionEntityUtils } from '@/modules/settings/utils/permissionEntityUtils';
import {
    workspaceServiceKeys,
    workspaceStorageKey,
} from '@/modules/workspace/api/workspaceService';
import { WorkspaceDialogId } from '@/modules/workspace/constants/workspaceDialogId';
import type { IWorkspaceAliasDialogParams } from '@/modules/workspace/dialogs/workspaceAliasDialog';
import { workspaceAliasUtils } from '@/modules/workspace/utils/workspaceAliasUtils';
import { scopeParam } from '@/modules/workspace/utils/workspaceUrlUtils';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { useFeatureFlags } from '@/shared/components/featureFlagsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { ipfsUtils } from '@/shared/utils/ipfsUtils';
import { networkUtils } from '@/shared/utils/networkUtils';
import { useAddressBookEntries } from '../../hooks/useAddressBookEntries';
import { addressBookUtils } from '../../utils/addressBookUtils';
import { createAddressResolver } from '../../utils/resolveAddress';

// One resolver for the app: the kit clears what it resolved when the function changes.
const resolve = createAddressResolver(wagmiConfig);

// The explorer page of an address on a network the app knows, as every explorer link of the app builds it.
const buildExplorerUrl = (address: string, chainId: number) => {
    const network = networkUtils.getNetworkByChainId(chainId);
    const explorerUrl =
        network == null
            ? undefined
            : networkDefinitions[network].blockExplorers?.default.url;

    return explorerUrl == null
        ? undefined
        : `${explorerUrl}/${ChainEntityType.ADDRESS}/${address}`;
};

// The zero address and the permission sentinels stand for no address or for any: never named.
const canEdit = (address: string) =>
    !permissionEntityUtils.isUnnameable(address);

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
    const { entries, workspace, pageWorkspaceId } = useAddressBookEntries();
    const { open } = useDialogContext();
    const { isEnabled } = useFeatureFlags();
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

    // The avatar left of a popover title: the one you saved for the address here, else its ENS avatar, else its blockie.
    const renderAvatar = useCallback(
        (address: string, avatarChainId?: number) => {
            const savedAvatar = workspaceAliasUtils.find(
                workspace?.aliases,
                address,
                avatarChainId == null
                    ? undefined
                    : networkUtils.getNetworkByChainId(avatarChainId),
            )?.avatar;

            return (
                <MemberAvatar
                    address={address}
                    avatarSrc={ipfsUtils.cidToSrc(savedAvatar)}
                    className="shrink-0"
                    size="md"
                />
            );
        },
        [workspace],
    );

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
                {children}
            </AddressNetworkProvider>
        </AddressResolutionProvider>
    );
};
