import {
    Dropdown,
    Icon,
    type IconType,
    type IDropdownItemProps,
} from '@aragon/gov-ui-kit';
import classNames from 'classnames';
import type { ReactNode } from 'react';

export interface IWorkspaceMenuItemProps
    extends Omit<IDropdownItemProps, 'icon' | 'iconPosition' | 'children'> {
    /**
     * Label of the item: phrasing content, as a menu item renders its children inside a paragraph.
     */
    label: ReactNode;
    /**
     * Second line of a choice, phrasing content too.
     */
    description?: ReactNode;
    /**
     * Avatar of a choice (a workspace, an account, All accounts).
     */
    avatar?: ReactNode;
    /**
     * Icon of an action (e.g. Add account), whose label takes the grey of the item instead of the primary text colour.
     */
    icon?: IconType;
    /**
     * Content after the label.
     */
    trailing?: ReactNode;
}

/**
 * Item of the workspace and account selector menus: its avatar or icon in a slot lined up with the avatar of the
 * selector above, then its label.
 */
export const WorkspaceMenuItem: React.FC<IWorkspaceMenuItemProps> = (props) => {
    const { label, description, avatar, icon, trailing, ...otherProps } = props;

    return (
        <Dropdown.Item {...otherProps}>
            <span className="flex min-w-0 items-center gap-related">
                <span className="flex w-11 shrink-0 items-center">
                    {icon == null ? (
                        avatar
                    ) : (
                        <Icon
                            aria-hidden={true}
                            className="icon-surface-default"
                            icon={icon}
                            size="md"
                        />
                    )}
                </span>
                <span className="flex min-w-0 grow flex-col">
                    <span
                        className={classNames(
                            'truncate type-control--tall-line',
                            { 'text-surface-primary': icon == null },
                        )}
                    >
                        {label}
                    </span>
                    {description != null && (
                        <span className="truncate type-supporting--compact-detail text-surface-secondary">
                            {description}
                        </span>
                    )}
                </span>
                {trailing}
            </span>
        </Dropdown.Item>
    );
};
