import * as blockies from 'blockies-ts';
import type React from 'react';
import type { Address } from 'viem';
import { mainnet } from 'viem/chains';
import { normalize } from 'viem/ens';
import { useEnsAddress, useEnsAvatar, useEnsName } from 'wagmi';
import { Avatar, addressUtils, checkLabel, type IAvatarProps, ssrUtils } from '../../../../core';
import { warnDroppedOverride } from '../../../../core/components/addressResolution/addressLabelUtils';
import type { IWeb3ComponentProps } from '../../../types';
import { ensUtils } from '../../../utils';

export interface IMemberAvatarProps extends Omit<IAvatarProps, 'fallback'>, IWeb3ComponentProps {
    /**
     * Optional override: an ENS name to look the avatar up from, for a name not yet set as the address's primary name.
     * Leave it unset normally: the avatar is looked up from the address. A name that fails the checks of a saved name
     * (safe to show, not looking like an address) is ignored.
     */
    ensName?: string;
    /**
     * 0x address of the user to look up ENS name and avatar src.
     */
    address?: string;
    /**
     * Direct URL src of the user avatar image to be rendered.
     */
    avatarSrc?: string;
}

// A reverse record is chosen by the owner of the address and can hold any string: `normalize` throws on a name that ENS
// disallows, which must not break the render. Such a name counts as no name.
const normalizeEnsName = (name?: string | null) => {
    try {
        return name ? normalize(name) : undefined;
    } catch {
        return undefined;
    }
};

/**
 * Usage notes:
 *
 * - Render it inside `GukModulesProvider`: its three wagmi ENS hooks are always mounted and need the provider's
 *   wagmi and React Query context. Passing `avatarSrc` disables every ENS query but does not remove that
 *   requirement. An empty string counts too: no lookup, and the blockies identicon shows.
 * - If the image is unavailable after lookup, its fallback is a deterministic blockies identicon seeded from the
 *   resolved address, generated only client-side (not during SSR).
 */
export const MemberAvatar: React.FC<IMemberAvatarProps> = (props) => {
    const { ensName: ensNameProp, address, avatarSrc, chainId = mainnet.id, wagmiConfig, ...otherProps } = props;
    const isEnsNameSafe = ensNameProp == null || checkLabel({ label: ensNameProp }).ok;
    const ensName = isEnsNameSafe ? ensNameProp : undefined;

    if (!isEnsNameSafe) {
        warnDroppedOverride('MemberAvatar', 'ensName', ensNameProp);
    }

    const isValidAddress = addressUtils.isAddress(address);
    const isValidENSName = ensUtils.isEnsName(ensName);

    const { data: ensAddressData, isLoading: addressLoading } = useEnsAddress({
        name: ensName,
        query: { enabled: isValidENSName && !isValidAddress && avatarSrc == null },
        chainId,
        config: wagmiConfig,
    });
    const resolvedAddress = isValidAddress ? address : ensAddressData;

    const { data: ensNameData, isLoading: nameLoading } = useEnsName({
        address: resolvedAddress as Address,
        query: { enabled: resolvedAddress != null && avatarSrc == null },
        chainId,
        config: wagmiConfig,
    });
    const resolvedName = normalizeEnsName(isValidENSName ? ensName : ensNameData);

    const { data: ensAvatarData, isLoading: avatarLoading } = useEnsAvatar({
        name: resolvedName,
        assetGatewayUrls: ensUtils.avatarGatewayUrls,
        query: { enabled: resolvedName != null && avatarSrc == null },
        chainId,
        config: wagmiConfig,
    });
    // Only once the avatar lookup is done: the metadata service caches by name, so it can serve the previous image.
    const ensMetadataAvatarSrc =
        resolvedName == null || avatarLoading
            ? undefined
            : `https://metadata.ens.domains/mainnet/avatar/${resolvedName}`;
    const resolvedAvatarSrc = avatarSrc ?? ensAvatarData ?? ensMetadataAvatarSrc;
    // Match Ethereum Blockies' lowercase seed convention so security icons stay comparable across apps.
    const blockiesSrc =
        resolvedAddress && !ssrUtils.isServer()
            ? blockies.create({ seed: resolvedAddress.toLowerCase(), scale: 4, size: 8 }).toDataURL()
            : undefined;

    const isLoading = avatarLoading || nameLoading || addressLoading;

    return (
        <Avatar
            fallback={
                blockiesSrc && !isLoading ? (
                    <img alt="Blockies avatar" className="size-full" height={32} src={blockiesSrc} width={32} />
                ) : undefined
            }
            src={resolvedAvatarSrc}
            {...otherProps}
        />
    );
};
