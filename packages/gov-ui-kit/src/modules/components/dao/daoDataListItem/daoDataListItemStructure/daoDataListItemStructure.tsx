import type React from 'react';
import {
    AddressOutput,
    AvatarIcon,
    addressName,
    addressUtils,
    DataList,
    Heading,
    Icon,
    IconType,
    type IDataListItemProps,
} from '../../../../../core';
import { DaoAvatar } from '../../daoAvatar';

export type IDaoDataListItemStructureProps = IDataListItemProps & {
    /**
     * The name of the DAO.
     */
    name?: string;
    /**
     * The source of the logo for the DAO.
     */
    logoSrc?: string;
    /**
     * The description of the DAO.
     */
    description?: string;
    /**
     * The address of the DAO.
     */
    address?: string;
    /**
     * The ENS (Ethereum Name Service) address of the DAO.
     */
    ens?: string;
    /**
     * Whether the address opens its popover, as `popover` on `AddressOutput`. Turn it off for an address that does not
     * exist yet, such as one predicted before its deployment.
     * @default true
     */
    addressPopover?: boolean;
    /**
     * The network on which the DAO operates.
     */
    network?: string;
    /**
     * Displays an external link icon and updates the information shown when set to true.
     */
    isExternal?: boolean;
};

export const DaoDataListItemStructure: React.FC<IDaoDataListItemStructureProps> = (props) => {
    const {
        name,
        logoSrc,
        description,
        network,
        address,
        ens,
        addressPopover = true,
        isExternal,
        ...otherProps
    } = props;

    const truncatedAddress = addressUtils.truncateAddress(address);
    const addressLine = ens ?? truncatedAddress;

    return (
        <DataList.Item className="grid gap-y-related--12-16 py-inset-item--16-24" {...otherProps}>
            <div className="flex w-full justify-between gap-related--fixed-8">
                <div className="grid shrink items-center gap-y-tight--fixed-6 text-surface-primary">
                    <Heading as="h2" className="truncate" typeClassName="type-title-item--entity-list">
                        {name}
                    </Heading>
                    {!!addressLine && (
                        <Heading as="h3" className="truncate" typeClassName="type-supporting">
                            {address == null ? (
                                addressLine
                            ) : (
                                <AddressOutput
                                    address={address}
                                    className="truncate"
                                    name={addressName(ens, 'ens')}
                                    popover={addressPopover}
                                />
                            )}
                        </Heading>
                    )}
                </div>
                <DaoAvatar name={name} responsiveSize={{ md: 'lg' }} size="md" src={logoSrc} />
            </div>
            <p className="line-clamp-2 type-body text-surface-secondary">{description}</p>
            <div className="flex flex-row justify-between">
                <div className="flex items-center gap-x-tight--4-8 text-surface-tertiary max-md:mt-tight">
                    <span className="type-supporting capitalize">{network}</span>
                    <Icon icon={IconType.BLOCKCHAIN_BLOCKCHAIN} responsiveSize={{ md: 'md' }} size="sm" />
                </div>
                {isExternal && <AvatarIcon icon={IconType.LINK_EXTERNAL} size="sm" variant="primary" />}
            </div>
        </DataList.Item>
    );
};
