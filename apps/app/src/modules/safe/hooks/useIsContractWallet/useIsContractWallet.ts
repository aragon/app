import type { Hex } from 'viem';
import { useBytecode } from 'wagmi';
import type { Network } from '@/shared/api/daoService';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';

export interface IUseIsContractWalletParams {
    /**
     * Address of the wallet, undefined when none is connected.
     */
    address?: string;
    /**
     * Network to read the code of the wallet from.
     */
    network: Network;
}

// Code of an ordinary account that delegates to a contract (EIP-7702), followed by the address of the contract.
const delegationPrefix = '0xef0100';

/**
 * Whether a wallet is a contract, which cannot sign like an ordinary account. An account that delegates to a contract
 * (EIP-7702) has code but still signs with its own key, so it is not one.
 *
 * Returns false until the code is read, and when it cannot be read: most wallets are ordinary accounts.
 */
export const useIsContractWallet = (
    params: IUseIsContractWalletParams,
): boolean => {
    const { address, network } = params;

    const { data: code } = useBytecode({
        address: address as Hex | undefined,
        chainId: networkDefinitions[network].id,
        query: { enabled: address != null },
    });

    return code != null && !code.toLowerCase().startsWith(delegationPrefix);
};
