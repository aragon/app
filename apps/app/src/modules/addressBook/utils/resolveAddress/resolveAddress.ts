import type { AddressResolver } from '@aragon/gov-ui-kit';
import { getAddress, isAddressEqual } from 'viem';
import { mainnet } from 'viem/chains';
import { normalize } from 'viem/ens';
import type { Config } from 'wagmi';
import { getEnsAddress, getEnsName } from 'wagmi/actions';
import { logEnsError } from '@/modules/ens/utils/logEnsError';
import { stripAragonRegistrySuffix } from '@/modules/ens/utils/stripAragonRegistrySuffix';

const isNormalized = (name: string) => {
    try {
        return normalize(name) === name;
    } catch {
        return false;
    }
};

// A failing RPC fails every address of a page at once: report it once in this window, not once per address.
const errorLogWindowMs = 30_000;

/**
 * Builds the resolver the kit calls for an address with no saved name, or whose full list of names is shown: the
 * primary ENS name, on mainnet only, as a list of at most one. A reverse name is only the claim of the address owner,
 * so it is used only when it is in normalized form and its forward record points back to the same address. The calls of
 * a page start together; when the wagmi client has `batch.multicall` (see `modules/application/constants/wagmi.ts`),
 * viem groups them into a few multicalls. An address with no name costs a single lookup. The checks run on the full
 * name; only an Aragon registry name is shown without its suffix inline, as `useEnsName` does, and in full in the popover. A failing RPC rejects, so the
 * kit asks again sooner instead of keeping "no name"; it is logged at most once every 30 seconds.
 */
export const createAddressResolver = (config: Config): AddressResolver => {
    let lastErrorLoggedAt = Number.NEGATIVE_INFINITY;

    return async (address) => {
        const checksum = getAddress(address);

        try {
            const name = await getEnsName(config, {
                address: checksum,
                chainId: mainnet.id,
            });

            if (name == null || !isNormalized(name)) {
                return [];
            }

            const forward = await getEnsAddress(config, {
                name,
                chainId: mainnet.id,
            });

            if (forward == null || !isAddressEqual(forward, checksum)) {
                return [];
            }

            const label = stripAragonRegistrySuffix(name);

            return [
                {
                    label,
                    ...(label !== name && { fullLabel: name }),
                    source: 'ens',
                },
            ];
        } catch (error) {
            const now = Date.now();

            if (now - lastErrorLoggedAt >= errorLogWindowMs) {
                lastErrorLoggedAt = now;
                logEnsError(error, {
                    hook: 'resolveAddress',
                    address: checksum,
                    chainId: mainnet.id,
                });
            }

            throw error;
        }
    };
};
