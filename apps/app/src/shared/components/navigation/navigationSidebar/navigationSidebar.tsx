import classNames from 'classnames';
import type { ComponentProps, ReactNode } from 'react';
import type { INavigationLink } from '../navigationLinks';
import { NavigationLinks } from '../navigationLinks';

export interface INavigationSidebarProps extends ComponentProps<'nav'> {
    /**
     * Links of the sidebar, rendered as a column.
     */
    links: INavigationLink[];
    /**
     * Content above the links (e.g. the DAO or workspace selector).
     */
    header?: ReactNode;
    /**
     * Content pinned to the bottom of the sidebar (e.g. the wallet).
     */
    footer?: ReactNode;
}

/**
 * Side navigation of the application from the `lg` breakpoint, hidden below it where the navigation bar and its
 * dialog take over. Render it beside the page content through `LayoutSidebar`.
 */
export const NavigationSidebar: React.FC<INavigationSidebarProps> = (props) => {
    const { links, header, footer, className, ...otherProps } = props;

    return (
        <nav
            className={classNames(
                'sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-nav-section self-start overflow-y-auto border-r border-surface-secondary bg-surface-primary px-inset-nav py-inset-nav shadow-[8px_0_24px_-16px_rgba(50,63,75,0.18)] lg:flex',
                className,
            )}
            {...otherProps}
        >
            {header != null && (
                <div className="flex flex-col gap-nav-related">{header}</div>
            )}
            <NavigationLinks links={links} variant="column" />
            {footer != null && (
                <div className="mt-auto flex flex-col gap-nav-group">
                    {footer}
                </div>
            )}
        </nav>
    );
};
