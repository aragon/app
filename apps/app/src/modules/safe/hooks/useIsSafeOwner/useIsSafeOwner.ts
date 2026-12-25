import { addressUtils } from '@aragon/gov-ui-kit';
import { useWalletAccount } from '@/modules/application/hooks/useWalletAccount';
import type { Network } from '@/shared/api/daoService';
import { useSafeInfo } from '@/shared/api/safeService';

export interface IUseIsSafeOwnerParams {
    /**
     * Network the Safe is deployed on.
     */
    network: Network;
    /**
     * Address of the Safe.
     */
    safeAddress: string;
}

export interface IUseIsSafeOwnerReturn {
    /**
     * Whether the connected wallet is known to be an owner of the Safe.
     */
    isOwner: boolean;
    /**
     * Whether the wallet or the owners are still being read.
     */
    isLoading: boolean;
    /**
     * Whether the owners could not be read.
     */
    isUnknown: boolean;
}

/**
 * Whether the connected wallet is an owner of a Safe.
 */
export const useIsSafeOwner = (
    params: IUseIsSafeOwnerParams,
): IUseIsSafeOwnerReturn => {
    const { network, safeAddress } = params;

    const { address } = useWalletAccount();
    const { data: safeInfo, isError } = useSafeInfo({
        urlParams: { network, address: safeAddress },
    });

    return {
        isOwner:
            safeInfo?.owners.some((owner) =>
                addressUtils.isAddressEqual(owner, address),
            ) === true,
        isLoading: address == null || (safeInfo == null && !isError),
        isUnknown: safeInfo == null && isError,
    };
};
