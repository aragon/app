import { useQuery } from '@tanstack/react-query';
import type { Hex } from 'viem';
import { getBytecode } from 'wagmi/actions';
import { wagmiConfig } from '@/modules/application/constants/wagmi';

export type AddressKind = 'pending' | 'wallet' | 'contract' | 'failed';

export interface IUseAddressKindParams {
    /**
     * Address to check.
     */
    address: string;
    /**
     * Network to check it on.
     */
    chainId?: number;
    /**
     * Runs the check only when set.
     */
    enabled: boolean;
}

const checkTimeout = 10_000;
const timedOut = new Error('Timed out');
// A read that fails fast is retried twice, a second apart, before the dialog asks the user to choose the network. A
// read that hung until the timeout is not: it rarely answers a second later.
const checkRetries = 2;
const checkRetryDelay = 1000;

const readKind = async (address: string, chainId: number) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(timedOut), checkTimeout);
    });
    const code = await Promise.race([
        getBytecode(wagmiConfig, { address: address as Hex, chainId }),
        timeout,
    ]).finally(() => clearTimeout(timer));

    // No code is a wallet. An undeployed contract reads the same, and a wallet with delegated code reads as a contract.
    return code == null || code === '0x' ? 'wallet' : 'contract';
};

/**
 * Whether an address is a wallet or a contract on a network: one read of its code, cached per address and network,
 * retried on its own before it counts as failed.
 */
export const useAddressKind = (params: IUseAddressKindParams): AddressKind => {
    const { address, chainId, enabled } = params;

    const { data, isError } = useQuery({
        queryKey: ['addressKind', chainId, address.toLowerCase()],
        queryFn: () => readKind(address, chainId!),
        enabled: enabled && chainId != null,
        retry: (failureCount, error) =>
            error !== timedOut && failureCount < checkRetries,
        retryDelay: checkRetryDelay,
        staleTime: Number.POSITIVE_INFINITY,
    });

    if (isError) {
        return 'failed';
    }

    return data ?? 'pending';
};
