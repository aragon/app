'use client';

import {
    AddressOutput,
    Button,
    Icon,
    IconType,
    type IWalletUser,
    MemberAvatar,
} from '@aragon/gov-ui-kit';
import classNames from 'classnames';
import { navigationMenuTriggerClassNames } from '@/shared/components/navigation';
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
    user?: IWalletUser;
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
                size="lg"
                variant="primary"
            >
                {t('app.application.navigationSidebarAccount.connect')}
            </Button>
        );
    }

    return (
        <NavigationUserMenu todos={todos}>
            <button
                className={classNames(
                    navigationMenuTriggerClassNames,
                    // Fixed at the large control height: the 32px avatar and two 20px lines centre inside it.
                    'h-control-lg text-left',
                )}
                type="button"
            >
                <span className="relative flex shrink-0">
                    <MemberAvatar address={user.address} size="md" />
                    {todos != null && (
                        <NavigationTodoCount count={todos.count} />
                    )}
                </span>
                <span className="flex min-w-0 grow flex-col">
                    <span className="truncate type-control text-surface-primary">
                        {user.name ?? (
                            <AddressOutput
                                address={user.address}
                                hasInteractiveAncestor={true}
                                popover={false}
                            />
                        )}
                    </span>
                    {user.name != null && (
                        <span className="truncate type-caption text-surface-secondary">
                            <AddressOutput
                                address={user.address}
                                hasInteractiveAncestor={true}
                                mode="address"
                                popover={false}
                            />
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
