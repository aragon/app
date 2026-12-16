import { Network } from '@/shared/api/daoService';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';

/**
 * Chain short names used by the Safe transaction service, keyed by app network. `null` marks a
 * network Safe does not serve — a first-class "unsupported" state, not a failure. This module
 * holds no secrets and is safe to import from client code.
 *
 * Every network must have an entry, so adding a network fails to compile until its Safe support
 * is decided. Check it against Safe's list:
 * https://docs.safe.global/core-api/transaction-service-supported-networks
 *
 * The value is the transaction service path segment (the last segment of its `txServiceUrl`).
 */
export const safeTxServiceShortNames: Record<Network, string | null> = {
    [Network.ETHEREUM_MAINNET]: 'eth',
    [Network.ETHEREUM_SEPOLIA]: 'sep',
    [Network.ETHEREUM_HOODI]: null,
    [Network.POLYGON_MAINNET]: 'pol',
    [Network.POLYGON_AMOY]: null,
    [Network.BASE_MAINNET]: 'base',
    [Network.BASE_SEPOLIA]: 'basesep',
    [Network.ARBITRUM_MAINNET]: 'arb1',
    [Network.OPTIMISM_MAINNET]: 'oeth',
    [Network.AVAX_MAINNET]: 'avax',
    [Network.ZKSYNC_MAINNET]: 'zksync',
    [Network.HEMI_MAINNET]: 'hemi',
    [Network.KATANA_MAINNET]: 'katana',
    [Network.MONAD_MAINNET]: 'monad',
    [Network.ROBINHOOD_MAINNET]: 'robinhood',
    [Network.BNB_MAINNET]: 'bnb',
    [Network.BNB_TESTNET]: null,
    [Network.CITREA_MAINNET]: null,
    [Network.CHILIZ_MAINNET]: null,
};

/**
 * Resolves the app network matching the given chain-id, or undefined when the chain-id is
 * unknown to the app. The chain-id is the only thing taken from the request — nothing the caller
 * claims about a Safe is trusted.
 */
export const safeNetworkFromChainId = (
    chainId: string,
): Network | undefined => {
    const parsedChainId = Number(chainId);

    if (!Number.isInteger(parsedChainId)) {
        return undefined;
    }

    return Object.values(Network).find(
        (network) => networkDefinitions[network].id === parsedChainId,
    );
};

/**
 * Resolves the Safe transaction service short name for a network, or undefined when the network
 * is not served.
 */
export const safeShortNameFromNetwork = (
    network: Network,
): string | undefined => safeTxServiceShortNames[network] ?? undefined;
