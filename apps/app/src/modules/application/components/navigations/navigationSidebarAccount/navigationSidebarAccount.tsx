'use client';

import {
    addressUtils,
    Button,
    type ICompositeAddress,
    Icon,
    IconType,
    MemberAvatar,
} from '@aragon/gov-ui-kit';
import { useTranslations } from '@/shared/components/translationsProvider';
import { NavigationTodoCount } from '../navigationTodoCount';
import {
    type INavigationUserMenuTodos,
    NavigationUserMenu,
} from '../navigationUserMenu';

export interface INavigationSidebarAccountProps {
    /**
     * Connected user, undefined while no wallet is connected.
     */
    user?: ICompositeAddress;
    /**
     * Opens the connect-wallet flow while no wallet is connected.
     */
    onConnect: () => void;
    /**
     * To do item of the user menu and count on the avatar, on the workspace pages only.
     */
    todos?: INavigationUserMenuTodos;
}

/**
 * Wallet entry of the side navigation: a full-width account card opening the user menu once connected, a full-width
 * connect button before. The navigation bar keeps the gov-ui-kit `Wallet` pill, which is sized for a horizontal bar.
 */
export const NavigationSidebarAccount: React.FC<
    INavigationSidebarAccountProps
> = (props) => {
    const { user, onConnect, todos } = props;

    const { t } = useTranslations();

    if (user == null) {
        return (
            <Button
                className="w-full"
                onClick={onConnect}
                size="md"
                variant="primary"
            >
                {t('app.application.navigationSidebarAccount.connect')}
            </Button>
        );
    }

    const truncatedAddress = addressUtils.truncateAddress(user.address);

    return (
        <NavigationUserMenu todos={todos}>
            <button
                // biome-ignore lint/plugin/noPrimitiveSpacing: frame of the account avatar button
                className="flex w-full cursor-pointer items-center gap-nav-related--fixed-12 rounded-xl border border-surface-default bg-surface-default p-2 text-left text-surface-default ring-accent-focus focus-ring transition-all hover:border-surface-hover active:bg-surface-active-control active:text-surface-active"
                type="button"
            >
                <span className="relative flex shrink-0">
                    <MemberAvatar
                        address={user.address}
                        ensName={user.name}
                        size="md"
                    />
                    {todos != null && (
                        <NavigationTodoCount count={todos.count} />
                    )}
                </span>
                <span className="flex min-w-0 grow flex-col">
                    <span className="truncate type-control--tall-line text-surface-primary">
                        {user.name ?? truncatedAddress}
                    </span>
                    {user.name != null && (
                        <span className="truncate type-supporting--compact-detail text-surface-secondary">
                            {truncatedAddress}
                        </span>
                    )}
                </span>
                <Icon
                    aria-hidden={true}
                    className="transition-transform group-data-[state=open]:rotate-180"
                    icon={IconType.CHEVRON_DOWN}
                    size="md"
                />
            </button>
        </NavigationUserMenu>
    );
};
