'use client';

import {
    AddressOutput,
    Dropdown,
    Icon,
    IconType,
    type IDropdownContainerProps,
    MemberAvatar,
    Tag,
} from '@aragon/gov-ui-kit';
import type { ReactElement, ReactNode } from 'react';
import { navigationMenuClassNames } from '@/shared/components/navigation';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useConnectedUser } from '../../../hooks/useConnectedUser';

export interface INavigationUserMenuTodos {
    /**
     * Number of to-dos waiting on the wallet, shown on the item when above zero.
     */
    count: number;
    /**
     * URL of the To do page of the current scope.
     */
    href: string;
    /**
     * Whether the To do page is the current page.
     */
    isActive: boolean;
}

export interface INavigationUserMenuProps {
    /**
     * Trigger opening the menu: the account card of the sidebar or the wallet button of the navigation bar.
     */
    children: ReactElement;
    /**
     * Alignment of the menu to its trigger.
     * @default start
     */
    align?: IDropdownContainerProps['align'];
    /**
     * To do item, on the workspace pages only.
     */
    todos?: INavigationUserMenuTodos;
}

// A 48px item: a 32px icon slot within 8px 12px, in place of the kit item's own padding.
const itemClassName =
    'px-inset-item-flat--fixed-12! py-inset-item-flat--fixed-8!';

/**
 * Menu of the connected wallet: its name and address, then the To do page, the Aragon profile and Disconnect. It
 * floats over the page from its trigger, so the sidebar never clips it, and Radix flips it upwards when there is no
 * room below the trigger, as at the bottom of the sidebar.
 */
export const NavigationUserMenu: React.FC<INavigationUserMenuProps> = (
    props,
) => {
    const { children, align = 'start', todos } = props;

    const { t } = useTranslations();
    const {
        address,
        displayName,
        ensName,
        avatarSrc,
        addressLink,
        profileMode,
        openProfile,
        disconnect,
    } = useConnectedUser();

    const renderItemContent = (
        icon: IconType,
        label: string,
        iconClassName = 'icon-surface-default',
        trailing?: ReactNode,
    ) => (
        <span className="flex items-center gap-related">
            <span className="flex size-8 shrink-0 items-center justify-center">
                <Icon className={iconClassName} icon={icon} size="md" />
            </span>
            <span className="grow truncate text-surface-primary">{label}</span>
            {trailing}
        </span>
    );

    return (
        <Dropdown.Container
            align={align}
            constrainContentWidth={false}
            contentClassNames={navigationMenuClassNames}
            customTrigger={children}
        >
            {address != null && (
                <div className="flex items-center gap-related px-inset-item-flat--fixed-12 py-inset-item-flat--fixed-8">
                    <MemberAvatar
                        address={address}
                        avatarSrc={avatarSrc}
                        ensName={ensName}
                        size="md"
                    />
                    {displayName == null ? (
                        <AddressOutput
                            address={address}
                            className="type-control text-surface-primary"
                            href={addressLink}
                            isExternal={true}
                        />
                    ) : (
                        <div className="flex min-w-0 flex-col gap-tight--fixed-2">
                            <p className="truncate type-control text-surface-primary">
                                {displayName}
                            </p>
                            <AddressOutput
                                address={address}
                                className="type-supporting--compact-detail text-surface-secondary"
                                href={addressLink}
                                isExternal={true}
                            />
                        </div>
                    )}
                </div>
            )}
            <hr className="border-t border-surface-secondary" />
            {todos != null && (
                <Dropdown.Item
                    aria-current={todos.isActive ? 'page' : undefined}
                    className={itemClassName}
                    href={todos.href}
                >
                    {renderItemContent(
                        IconType.CHECKMARK,
                        t('app.application.navigationUserMenu.todos'),
                        todos.isActive
                            ? 'icon-accent-selected'
                            : 'icon-surface-default',
                        todos.count > 0 && (
                            <Tag
                                className="shrink-0"
                                label={todos.count.toString()}
                                variant="critical"
                            />
                        ),
                    )}
                </Dropdown.Item>
            )}
            {profileMode != null && (
                <Dropdown.Item
                    className={itemClassName}
                    onSelect={() => openProfile(profileMode)}
                >
                    {renderItemContent(
                        profileMode === 'edit' ? IconType.PEN : IconType.PLUS,
                        t(
                            `app.application.navigationUserMenu.profile.${profileMode}`,
                        ),
                    )}
                </Dropdown.Item>
            )}
            <Dropdown.Item className={itemClassName} onSelect={disconnect}>
                {renderItemContent(
                    IconType.LOGOUT,
                    t('app.application.navigationUserMenu.disconnect'),
                )}
            </Dropdown.Item>
        </Dropdown.Container>
    );
};
