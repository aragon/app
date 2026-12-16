import { memberRegistrySubdomainSuffix } from '../constants/contracts';

/**
 * Shows an Aragon member-registry subdomain (`alice.aragon.eth`) as the subdomain alone (`alice`). Any other name,
 * a nested one (`vitalik.eth.aragon.eth`) included, is returned as is. For display only: checks and lookups keep the
 * full name.
 */
export const stripAragonRegistrySuffix = <T extends string | null | undefined>(
    name: T,
): T | string => {
    if (!name?.endsWith(memberRegistrySubdomainSuffix)) {
        return name;
    }

    const label = name.slice(0, -memberRegistrySubdomainSuffix.length);

    return label === '' || label.includes('.') ? name : label;
};
