'use client';

import {
    AddressOutput,
    Button,
    type IWalletUser,
    MemberAvatar,
} from '@aragon/gov-ui-kit';
import { useTranslations } from '@/shared/components/translationsProvider';

export interface INavigationSidebarAccountProps {
    /**
     * Connected user, undefined while no wallet is connected.
     */
    user?: IWalletUser;
    /**
     * Opens the user dialog when connected, the connect-wallet dialog otherwise.
     */
    onClick: () => void;
}

/**
 * Wallet entry of the side navigation: a full-width account row once connected, a full-width connect button before.
 * The navigation bar keeps the gov-ui-kit `Wallet` pill, which is sized for a horizontal bar.
 */
export const NavigationSidebarAccount: React.FC<
    INavigationSidebarAccountProps
> = (props) => {
    const { user, onClick } = props;

    const { t } = useTranslations();

    if (user == null) {
        return (
            <Button
                className="w-full"
                onClick={onClick}
                size="md"
                variant="secondary"
            >
                {t('app.application.navigationSidebarAccount.connect')}
            </Button>
        );
    }

    // A user with a profile name shows it and the plain short address below: resolving that address would repeat the
    // name. Without one, the address alone, named by the address book. It is your own account, so it has no popover.
    return (
        <button
            // biome-ignore lint/plugin/noPrimitiveSpacing: frame of the account avatar button
            className="flex w-full cursor-pointer items-center gap-nav-related--fixed-12 rounded-xl border border-surface-default bg-surface-default p-2 text-left ring-accent-focus focus-ring transition-all hover:border-surface-hover active:bg-surface-active-control"
            onClick={onClick}
            type="button"
        >
            <MemberAvatar address={user.address} size="md" />
            <span className="flex min-w-0 grow flex-col">
                <span className="truncate type-control--tall-line text-surface-primary">
                    {user.name ?? (
                        <AddressOutput
                            address={user.address}
                            hasInteractiveAncestor={true}
                            popover={false}
                        />
                    )}
                </span>
                {user.name != null && (
                    <span className="truncate type-supporting--compact-detail text-surface-secondary">
                        <AddressOutput
                            address={user.address}
                            addressOnly={true}
                            hasInteractiveAncestor={true}
                            popover={false}
                        />
                    </span>
                )}
            </span>
        </button>
    );
};
