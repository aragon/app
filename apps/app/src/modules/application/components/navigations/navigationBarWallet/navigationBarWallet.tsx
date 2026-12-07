'use client';

import { type ICompositeAddress, Wallet } from '@aragon/gov-ui-kit';
import { NavigationTodoCount } from '../navigationTodoCount';
import {
    type INavigationUserMenuTodos,
    NavigationUserMenu,
} from '../navigationUserMenu';

export interface INavigationBarWalletProps {
    /**
     * Connected user, undefined while no wallet is connected.
     */
    user?: ICompositeAddress;
    /**
     * Opens the connect-wallet flow while no wallet is connected.
     */
    onConnect: () => void;
    /**
     * To do item of the user menu and count on the button, on the workspace pages only.
     */
    todos?: INavigationUserMenuTodos;
}

/**
 * Wallet entry of the navigation bar shown below the sidebar's breakpoint: the gov-ui-kit `Wallet` button, opening
 * the user menu once connected and the connect-wallet flow before.
 */
export const NavigationBarWallet: React.FC<INavigationBarWalletProps> = (
    props,
) => {
    const { user, onConnect, todos } = props;

    if (user == null) {
        return <Wallet onClick={onConnect} />;
    }

    return (
        <span className="relative flex shrink-0">
            <NavigationUserMenu align="end" todos={todos}>
                <Wallet user={user} />
            </NavigationUserMenu>
            {todos != null && <NavigationTodoCount count={todos.count} />}
        </span>
    );
};
