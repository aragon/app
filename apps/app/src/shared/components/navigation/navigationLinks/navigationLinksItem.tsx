'use client';

import { Icon, type IconType } from '@aragon/gov-ui-kit';
import classNames from 'classnames';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { type ILinkProps, Link } from '@/shared/components/link';
import type { NavigationLinksVariant } from './navigationLinks.api';

export interface INavigationLinksItemProps extends ILinkProps {
    /**
     * Children of the component.
     */
    children?: ReactNode;
    /**
     * Icon of the navigation link.
     */
    icon: IconType;
    /**
     * Variant of the component.
     */
    variant: NavigationLinksVariant;
}

export const NavigationLinksItem: React.FC<INavigationLinksItemProps> = (
    props,
) => {
    const { href, variant, icon, children, className, ...otherProps } = props;

    const pathname = usePathname();
    // Compared on the path alone: the workspace links carry the workspace selection on the query.
    const hrefPath = href?.split(/[?#]/)[0];
    const isActive =
        hrefPath != null &&
        hrefPath !== '' &&
        hrefPath !== '/' &&
        pathname.includes(hrefPath);

    const linkClassNames = classNames(
        'truncate type-control text-link-secondary-default hover:text-link-secondary-hover-nav active:text-link-secondary-active',
        'group flex items-center gap-nav-related py-inset-nav-item ring-accent-focus focus-ring',
        {
            'rounded-xl px-inset-nav-item hover:bg-surface-hover':
                variant === 'column',
        },
        { 'bg-surface-selected': isActive && variant === 'column' },
        { 'text-surface-selected-label': isActive },
        className,
    );

    const iconClassNames = classNames(
        isActive ? 'icon-accent-selected' : 'icon-surface-default',
        'group-active:icon-surface-active',
    );

    return (
        <Link
            aria-current={isActive ? 'page' : undefined}
            className={linkClassNames}
            href={href}
            {...otherProps}
        >
            <Icon className={iconClassNames} icon={icon} />
            {children}
        </Link>
    );
};
