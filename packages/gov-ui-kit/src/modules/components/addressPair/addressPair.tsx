import classNames from 'classnames';
import { mainnet } from 'viem/chains';
import { AvatarIcon, IconType } from '../../../core';
import { ChainEntityType, useBlockExplorer } from '../../hooks';
import type { ICompositeAddress, IWeb3ComponentProps } from '../../types';
import { useGukModulesContext } from '../gukModulesProvider';
import { AddressPairItem } from './addressPairItem';

export interface IAddressPairProps extends IWeb3ComponentProps {
    /**
     * First address of the pair, e.g. the sender of a transfer.
     */
    from: ICompositeAddress;
    /**
     * Second address of the pair, e.g. the recipient of a transfer.
     */
    to: ICompositeAddress;
    /**
     * Caption of the first address.
     * @default "From"
     */
    fromLabel?: string;
    /**
     * Caption of the second address.
     * @default "To"
     */
    toLabel?: string;
    /**
     * Classes of the container.
     */
    className?: string;
}

/**
 * Usage notes:
 *
 * - Two addresses joined by an arrow, from the first to the second: stacked on mobile, side by side from `md`. Each
 *   shows its avatar, its caption and its name through `AddressOutput`, and links to the block explorer.
 * - Captions default to "From" and "To" (`copy.addressPair`). Set `fromLabel` and `toLabel` for any other pair of
 *   addresses, e.g. an owner removed and the one added in its place.
 * - `AssetTransfer` renders the pair of a transfer above its asset row: use it for a transfer.
 */
export const AddressPair: React.FC<IAddressPairProps> = (props) => {
    const { from, to, fromLabel, toLabel, className, chainId = mainnet.id, wagmiConfig } = props;

    const { copy } = useGukModulesContext();
    const { buildEntityUrl } = useBlockExplorer({ chains: wagmiConfig?.chains, chainId });

    const fromUrl = buildEntityUrl({ type: ChainEntityType.ADDRESS, id: from.address });
    const toUrl = buildEntityUrl({ type: ChainEntityType.ADDRESS, id: to.address });

    return (
        <div className={classNames('relative flex flex-col rounded-surface bg-surface-primary md:flex-row', className)}>
            <AddressPairItem
                addressUrl={fromUrl}
                label={fromLabel ?? copy.addressPair.from}
                participant={from}
                position="first"
            />
            <div className="border-t border-surface-primary md:border-l" />
            <AvatarIcon
                className={classNames(
                    'absolute top-1/2 left-4 -translate-y-1/2 bg-surface-secondary icon-surface-secondary', //base
                    'md:left-1/2 md:-translate-x-1/2 md:-rotate-90', //responsive
                )}
                icon={IconType.CHEVRON_DOWN}
                size="sm"
            />
            <AddressPairItem
                addressUrl={toUrl}
                label={toLabel ?? copy.addressPair.to}
                participant={to}
                position="second"
            />
        </div>
    );
};
