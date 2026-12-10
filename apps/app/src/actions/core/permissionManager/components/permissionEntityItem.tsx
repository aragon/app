'use client';

import {
    AddressOutput,
    addressUtils,
    DefinitionList,
    type IAddressName,
    useFallbackName,
} from '@aragon/gov-ui-kit';
import { useSmartContractAbi } from '@/modules/governance/api/smartContractService';
import type { Network } from '@/shared/api/daoService';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';

export interface IPermissionEntityItemProps {
    /**
     * Term shown next to the entity, e.g. "Who" or "Where".
     */
    term: string;
    /**
     * Address the permission entry points at.
     */
    address: string;
    /**
     * Resolved name of the address, e.g. the DAO name, a plugin name or a sentinel, with where it comes from.
     * Left out when the address resolves to nothing but itself.
     */
    label?: IAddressName;
    /**
     * Block-explorer link for the address.
     */
    href?: string;
    /**
     * Network the address lives on, used to look up its contract name.
     */
    network?: Network;
}

/**
 * Renders one address of a permission action through the address widget. The entity's own name (the
 * resolved name, or the contract name when nothing else names the address) is its `name`; a DAO or plugin
 * name the address book knows shows as that name, with its mark. The address stays the copied value so it
 * can be checked as it will execute.
 */
export const PermissionEntityItem: React.FC<IPermissionEntityItemProps> = (
    props,
) => {
    const { term, address, label, href, network } = props;

    const truncatedAddress = addressUtils.truncateAddress(address);
    const resolvedLabel =
        label != null && label.label !== truncatedAddress ? label : undefined;
    const chainId =
        network == null ? undefined : networkDefinitions[network].id;

    const { data: contractAbi } = useSmartContractAbi(
        { urlParams: { network: network as Network, address } },
        { enabled: resolvedLabel == null && network != null, retry: false },
    );
    const contractName = useFallbackName(address, chainId, contractAbi?.name);

    return (
        <DefinitionList.Item term={term}>
            <AddressOutput
                address={address}
                chainId={chainId}
                href={href}
                name={
                    resolvedLabel ??
                    (contractName == null
                        ? undefined
                        : { label: contractName, source: 'contract' })
                }
            />
        </DefinitionList.Item>
    );
};
