import classNames from 'classnames';
import { useId } from 'react';
import { AddressOutput, Icon, IconType, LinkBase } from '../../../../core';
import type { ICompositeAddress } from '../../../types';
import { MemberAvatar } from '../../member';

export type AddressPairItemPosition = 'first' | 'second';

export interface IAddressPairItemProps {
    /**
     * Position of the address in the pair, which sets the corners and borders it draws.
     */
    position: AddressPairItemPosition;
    /**
     * Address to display the details for.
     */
    participant: ICompositeAddress;
    /**
     * Caption above the address.
     */
    label: string;
    /**
     * URL of the block explorer.
     */
    addressUrl?: string;
}

export const AddressPairItem: React.FC<IAddressPairItemProps> = (props) => {
    const { participant, addressUrl, position, label } = props;

    const contentId = useId();

    return (
        <div
            className={classNames(
                'group relative h-20 border-surface-default shadow-raised transition-state', // default, raised like a data list item
                'hover:border-surface-hover hover:shadow-raised-strong', // hover
                'active:border-surface-active-card active:shadow-none', // active
                'md:w-1/2', // responsive
                {
                    'rounded-t-surface md:rounded-l-surface md:rounded-r-none': position === 'first', // first base
                    'rounded-b-surface md:rounded-l-none md:rounded-r-surface': position === 'second', // second base
                },
                {
                    'border-x border-t md:border-y md:border-r-0 md:border-l': position === 'first', // first borders
                    'border-x border-b md:border-y md:border-r md:border-l-0': position === 'second', // second borders
                },
                {
                    'focus-visible:rounded-t-surface md:focus-visible:rounded-l-surface md:focus-visible:rounded-r-none':
                        position === 'first', // first focus
                    'focus-visible:rounded-b-surface md:focus-visible:rounded-l-none md:focus-visible:rounded-r-surface':
                        position === 'second', // second focus
                },
            )}
        >
            <LinkBase
                aria-labelledby={contentId}
                className="absolute inset-0 z-0 cursor-pointer"
                href={addressUrl}
                rel="noopener noreferrer"
                target="_blank"
            />
            <div
                className="pointer-events-none relative z-10 space-x-group flex h-full w-full items-center px-inset-surface py-inset-flush--0-24 [&_[role=button]]:pointer-events-auto [&_a]:pointer-events-auto [&_button]:pointer-events-auto"
                id={contentId}
            >
                <MemberAvatar
                    address={participant.address}
                    avatarSrc={participant.avatarSrc}
                    className="group-hover:shadow-overlay group-active:shadow-none"
                    responsiveSize={{ md: 'md' }}
                />
                <div className="flex min-w-0 flex-col">
                    <span className="type-caption text-surface-secondary">{label}</span>
                    <div className="space-x-tight flex items-center">
                        <AddressOutput
                            address={participant.address}
                            className="truncate type-title-item--compact-list text-surface-primary"
                        />
                        <Icon
                            className="float-right icon-surface-default group-hover:icon-surface-default-asset-transfer group-active:icon-accent-active"
                            icon={IconType.LINK_EXTERNAL}
                            size="sm"
                        />
                    </div>
                </div>
            </div>
        </div>
    );
};
