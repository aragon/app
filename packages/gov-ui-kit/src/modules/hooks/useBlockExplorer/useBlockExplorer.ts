import { useCallback } from 'react';
import { useChains } from 'wagmi';
import type { IBuildEntityUrlParams, IUseBlockExplorerParams, IUseBlockExplorerReturn } from './useBlockExplorer.api';

export const useBlockExplorer = (params?: IUseBlockExplorerParams): IUseBlockExplorerReturn => {
    const { chains, chainId: hookChainId } = params ?? {};

    const globalChains = useChains();

    const getBlockExplorer = useCallback(
        (chainId?: number) => {
            const processedChains = chains ?? globalChains;
            const processedChainId = chainId ?? hookChainId;

            const chainDefinitions = processedChainId
                ? processedChains.find((chain) => chain.id === processedChainId)
                : processedChains[0];

            return chainDefinitions?.blockExplorers?.default;
        },
        [chains, globalChains, hookChainId],
    );

    const buildEntityUrl = useCallback(
        ({ type, chainId, id }: IBuildEntityUrlParams) => {
            const processedChainId = chainId ?? hookChainId;

            // Chain id 0 stands for all networks (a name saved for every network): there is no one explorer to link.
            if (processedChainId === 0) {
                return undefined;
            }

            const blockExplorer = getBlockExplorer(processedChainId);
            const baseUrl = blockExplorer?.url;

            return baseUrl != null && id != null ? `${baseUrl}/${type}/${id}` : undefined;
        },
        [getBlockExplorer, hookChainId],
    );

    const blockExplorer = getBlockExplorer(hookChainId);

    return { blockExplorer, getBlockExplorer, buildEntityUrl };
};
