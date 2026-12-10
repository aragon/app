import classNames from 'classnames';
import { useContext, useId } from 'react';
import { mainnet } from 'viem/chains';
import { useEnsName } from 'wagmi';
import { AddressOutput, addressName, addressUtils, InteractiveAncestorContext, StateSkeletonBar } from '../../../core';
import { AddressResolutionContext } from '../../../core/components/addressResolution/addressResolutionProvider';
import type { ICompositeAddress, IWeb3ComponentProps } from '../../types';
import { useGukModulesContext } from '../gukModulesProvider';
import { MemberAvatar } from '../member';

export interface IWalletUser extends ICompositeAddress {
    /**
     * Optional override of the name, e.g. a profile name. Leave it unset normally: the address is named by the nearest
     * `AddressResolutionProvider`. An override wins only if it passes the checks of a saved name; otherwise the resolved
     * name shows.
     */
    name?: string;
}

export interface IWalletProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, IWeb3ComponentProps {
    /**
     * The connected user details.
     */
    user?: IWalletUser;
}

/**
 * Our Wallet button implementation is intentionally minimal for full flexibility.
 * As a controlled component you can pass the user details and connectivity actions to the component.
 * This includes a global connected state, likely from your WAGMI provider.
 *
 * Usage notes:
 *
 * - The connected handle is hidden below the `md` breakpoint, leaving only the avatar in a circular button. The
 *   disconnected Connect button remains pill-shaped below `md`; both states use rounded rectangular buttons from `md`
 *   upward.
 * - Without a `user.name`, the address is named by the nearest `AddressResolutionProvider` (an address book or ENS
 *   name). With no provider, the Wallet looks up the ENS name itself. Without a name the address shows short.
 * - Render it inside `GukModulesProvider`, even when no user is connected: its wagmi ENS-name hook is always mounted
 *   and only disabled, so it needs the provider's wagmi and React Query context.
 */
export const Wallet: React.FC<IWalletProps> = (props) => {
    const { user, className, chainId = mainnet.id, wagmiConfig, ...otherProps } = props;

    const { copy } = useGukModulesContext();

    // Without a provider nothing resolves, so the Wallet keeps ENS names by looking them up itself.
    const hasResolution = useContext(AddressResolutionContext) != null;
    const { data: ensName, isLoading: isEnsLoading } = useEnsName({
        address: user == null ? undefined : addressUtils.getChecksum(user.address),
        query: { enabled: user != null && user.name == null && !hasResolution },
        chainId,
        config: wagmiConfig,
    });

    const contentId = useId();

    const buttonClassName = classNames(
        'flex max-w-48 cursor-pointer items-center gap-related rounded-full border border-surface-default bg-surface-default text-surface-default transition-all md:rounded-xl',
        'ring-accent-focus focus-ring hover:border-surface-hover active:bg-surface-active-control active:text-surface-active disabled:cursor-default',
        { 'px-control-lg py-control-lg--fixed-10': user == null },
        // biome-ignore lint/plugin/noPrimitiveSpacing: frame of the avatar-only wallet button
        { 'p-1 md:pl-control-lg': user != null },
        className,
    );

    return (
        <div className={classNames(buttonClassName, 'relative')}>
            <button
                {...otherProps}
                aria-labelledby={contentId}
                className="absolute inset-0 z-0 cursor-pointer rounded-full border-0 bg-transparent p-0 ring-accent-focus focus-ring disabled:cursor-default md:rounded-xl"
            />
            <InteractiveAncestorContext.Provider value={true}>
                <div
                    className="pointer-events-none relative z-10 flex w-full items-center gap-related [&_[role=button]]:pointer-events-auto [&_a]:pointer-events-auto [&_button]:pointer-events-auto"
                    id={contentId}
                >
                    {!user && copy.wallet.connect}
                    {user && isEnsLoading && <StateSkeletonBar className="block max-md:hidden" size="lg" width={56} />}
                    {user && !isEnsLoading && (
                        <AddressOutput
                            address={user.address}
                            className="truncate max-md:hidden"
                            name={addressName(user.name, 'profile') ?? addressName(ensName, 'ens')}
                            // The connected wallet is yours: its name is given, so there is nothing to reveal or name.
                            popover={false}
                        />
                    )}
                    {user && (
                        <MemberAvatar
                            address={user.address}
                            avatarSrc={user.avatarSrc}
                            chainId={chainId}
                            ensName={user.name}
                            size="lg"
                            wagmiConfig={wagmiConfig}
                        />
                    )}
                </div>
            </InteractiveAncestorContext.Provider>
        </div>
    );
};
