'use client';

import { addressUtils, MemberAvatar } from '@aragon/gov-ui-kit';
import { useCurrentWorkspace } from '@/modules/addressBook/hooks/useCurrentWorkspace';
import { WorkspaceAccountAvatar } from '@/modules/workspace/components/workspaceAccountAvatar';
import { useWorkspaceAccountName } from '@/modules/workspace/hooks/useWorkspaceAccountText';
import { useWorkspaceDaos } from '@/modules/workspace/hooks/useWorkspaceDaos';
import { workspaceAliasUtils } from '@/modules/workspace/utils/workspaceAliasUtils';
import { ipfsUtils } from '@/shared/utils/ipfsUtils';
import { networkUtils } from '@/shared/utils/networkUtils';

export interface IAddressPopoverAvatarProps {
    /**
     * Address the popover shows.
     */
    address: string;
    /**
     * Network of the address, when known.
     */
    chainId?: number;
}

/**
 * The avatar left of an address popover title. An account of your workspace shows the avatar of the workspace lists:
 * its own, else the initials of a DAO or the Safe logo. Any other address shows the avatar you saved for it, else its
 * ENS avatar, else its blockie.
 */
export const AddressPopoverAvatar: React.FC<IAddressPopoverAvatarProps> = (
    props,
) => {
    const { address, chainId } = props;

    const workspace = useCurrentWorkspace();
    const network =
        chainId == null ? undefined : networkUtils.getNetworkByChainId(chainId);
    // With no network known, the first account at the address.
    const account = workspace?.accounts.find(
        (item) =>
            addressUtils.isAddressEqual(item.address, address) &&
            (network == null || item.network === network),
    );
    const savedAvatar = workspaceAliasUtils.find(
        workspace?.aliases,
        address,
        account?.network ?? network,
    )?.avatar;

    // Only a DAO account is read, and the DAO query is shared with the account lists.
    const { daos } = useWorkspaceDaos(account == null ? [] : [account]);
    const dao = account == null ? undefined : daos[account.id];
    const name = useWorkspaceAccountName(account, dao?.name || undefined);

    if (account == null) {
        return (
            <MemberAvatar
                address={address}
                avatarSrc={ipfsUtils.cidToSrc(savedAvatar)}
                className="shrink-0"
                size="md"
            />
        );
    }

    return (
        <WorkspaceAccountAvatar
            avatar={dao?.avatar ?? savedAvatar}
            name={name}
            type={account.type}
        />
    );
};
