'use client';

import { ChainEntityType, type IAddressName } from '@aragon/gov-ui-kit';
import {
    type PermissionEntityRole,
    permissionEntityUtils,
} from '@/modules/settings/utils/permissionEntityUtils';
import { useDaoChain } from '@/shared/hooks/useDaoChain';
import { networkUtils } from '@/shared/utils/networkUtils';
import { PermissionEntityItem } from '../components/permissionEntityItem';
import { usePermissionConditionResolver } from './usePermissionConditionResolver';
import { usePermissionEntityResolver } from './usePermissionEntityResolver';

export interface IUsePermissionEntityRendererParams {
    /**
     * ID of the DAO the action belongs to. Left out outside a DAO context (e.g. actions
     * forwarded to another chain); addresses then render as themselves.
     */
    daoId?: string;
    /**
     * Chain the explorer links point at.
     */
    chainId?: number;
    /**
     * Whether the action renders a condition, which needs the DAO permissions to resolve.
     */
    hasCondition?: boolean;
}

export type PermissionEntityRenderer = (
    term: string,
    address: string,
    role: PermissionEntityRole,
) => React.ReactNode;

/**
 * Renders one address of a permission action as a resolved entity item, with the
 * DAO / plugin lookups and explorer link set up once per action rather than per item.
 */
export const usePermissionEntityRenderer = (
    params: IUsePermissionEntityRendererParams,
): PermissionEntityRenderer => {
    const { daoId, chainId, hasCondition = false } = params;

    const { buildEntityUrl } = useDaoChain({ chainId });
    const resolveEntity = usePermissionEntityResolver({ daoId });
    const resolveCondition = usePermissionConditionResolver({
        daoId,
        enabled: hasCondition,
    });
    const network =
        chainId != null ? networkUtils.getNetworkByChainId(chainId) : undefined;

    // A condition's name is the app's; an entity's name comes with where it comes from.
    const getLabel = (
        address: string,
        role: Parameters<PermissionEntityRenderer>[2],
    ): IAddressName | undefined => {
        const conditionLabel =
            role === 'condition' ? resolveCondition(address) : undefined;

        if (conditionLabel != null) {
            return { label: conditionLabel };
        }

        const { label, source } = resolveEntity(address, role);

        return label == null ? undefined : { label, source };
    };

    return (term, address, role) => (
        <PermissionEntityItem
            address={address}
            // A sentinel is no contract: it has no explorer page.
            href={
                permissionEntityUtils.getSentinel(address) == null
                    ? buildEntityUrl({
                          type: ChainEntityType.ADDRESS,
                          id: address,
                      })
                    : undefined
            }
            label={getLabel(address, role)}
            network={network}
            term={term}
        />
    );
};
