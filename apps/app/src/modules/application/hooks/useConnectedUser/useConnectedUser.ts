import { ChainEntityType, useBlockExplorer } from '@aragon/gov-ui-kit';
import { useDisconnect } from '@reown/appkit/react';
import { useRouter } from 'next/navigation';
import { useEnsAvatar, useEnsName } from '@/modules/ens';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { useFeatureFlags } from '@/shared/components/featureFlagsProvider';
import { ApplicationDialogId } from '../../constants/applicationDialogId';
import { useWalletAccount } from '../useWalletAccount';

export type ConnectedUserProfileMode = 'create' | 'edit';

/**
 * Connected wallet as the user dialog and the user menu show it, with the actions both offer.
 */
export const useConnectedUser = () => {
    const { open } = useDialogContext();
    const { isEnabled } = useFeatureFlags();
    const { address, chainId } = useWalletAccount();
    const { disconnect: disconnectWallet } = useDisconnect();
    const router = useRouter();

    const { data: ensName } = useEnsName(address);
    const { data: displayName } = useEnsName(address, {
        stripAragonRegistrySuffix: true,
    });
    const { data: ensAvatar } = useEnsAvatar(ensName);

    const { buildEntityUrl } = useBlockExplorer();
    const addressLink = buildEntityUrl({
        type: ChainEntityType.ADDRESS,
        id: address,
        chainId,
    });

    // A wallet with an ENS name edits its Aragon profile, one without creates it. Undefined while profiles are off.
    const walletProfileMode: ConnectedUserProfileMode =
        ensName != null ? 'edit' : 'create';
    const profileMode = isEnabled('aragonProfiles')
        ? walletProfileMode
        : undefined;

    const openProfile = (mode: ConnectedUserProfileMode) =>
        open(ApplicationDialogId.ARAGON_PROFILE_INTRO, {
            stack: true,
            disableOutsideClick: true,
            params: { mode },
        });

    // With workspaces on, the home route is the sign-in landing, which is where a disconnected user belongs. With
    // the flag off that route is the Explore list instead, so the user stays where they are.
    const disconnect = async () => {
        await disconnectWallet();

        if (isEnabled('workspaces')) {
            router.replace('/');
        }
    };

    return {
        address,
        ensName: ensName ?? undefined,
        displayName: displayName ?? undefined,
        avatarSrc: ensAvatar ?? undefined,
        addressLink,
        profileMode,
        openProfile,
        disconnect,
    };
};
