import * as RadixDropdown from '@radix-ui/react-dropdown-menu';
import classNames from 'classnames';
import React, { type ComponentProps } from 'react';
import { Icon, IconType } from '../../icon';
import { LinkBase } from '../../link';

export interface IDropdownItemProps extends Omit<ComponentProps<'div'>, 'onSelect'> {
    /**
     * Renders the dropdown item as selected when set to true.
     */
    selected?: boolean;
    /**
     * Icon displayed beside the item label. Defaults to LinkExternal when the item is a link opening in a new tab
     * (`target="_blank"`), otherwise to Checkmark when the selected property is set to true. The checkmark of a
     * selected item takes the accent colour.
     */
    icon?: IconType;
    /**
     * Position of the icon.
     * @default right
     */
    iconPosition?: 'right' | 'left';
    /**
     * Link of the dropdown item.
     */
    href?: string;
    /**
     * Target of the dropdown link.
     */
    target?: string;
    /**
     * Rel attribute of the dropdown link.
     */
    rel?: string;
    /**
     * Form id to associate the dropdown item with a form. In this case, the dropdown item will behave as a submit button.
     */
    formId?: string;
    /**
     * Disables the dropdown item when set to true.
     */
    disabled?: boolean;
    /**
     * Callback when the dropdown item is selected.
     */
    onSelect?: (event: Event) => void;
}

export const DropdownItem: React.FC<IDropdownItemProps> = (props) => {
    const {
        className,
        icon,
        selected,
        iconPosition = 'right',
        children,
        disabled,
        href,
        target,
        rel,
        formId,
        ...otherProps
    } = props;

    const renderSubmitButton = formId != null;
    const renderLink = href != null && href.length > 0;

    let ItemWrapper: React.ElementType = React.Fragment;
    let itemWrapperProps:
        | React.AnchorHTMLAttributes<HTMLAnchorElement>
        | React.ButtonHTMLAttributes<HTMLButtonElement>
        | object = {};

    if (renderLink) {
        ItemWrapper = LinkBase as React.ElementType;
        itemWrapperProps = {
            href,
            target,
            rel: target === '_blank' ? `noopener noreferrer ${rel ?? ''}` : rel,
        };
    } else if (renderSubmitButton) {
        ItemWrapper = 'button';
        itemWrapperProps = {
            type: 'submit' as const,
            form: formId,
        };
    }

    const handleSelect = (event: Event) => {
        // For submit buttons, we need to prevent the dropdown from closing immediately to allow the form submission to complete properly
        if (renderSubmitButton) {
            event.preventDefault();
        }

        props.onSelect?.(event);
    };

    const opensNewTab = renderLink && target === '_blank';
    const defaultIcon = opensNewTab ? IconType.LINK_EXTERNAL : selected ? IconType.CHECKMARK : undefined;
    const processedIcon = icon ?? defaultIcon;
    const iconClassName =
        selected && processedIcon === IconType.CHECKMARK ? 'icon-accent-selected' : 'icon-surface-default';

    return (
        <RadixDropdown.Item
            asChild={renderLink || renderSubmitButton}
            className={classNames(
                'flex items-center gap-related px-inset-item-flat py-control-item-flat', // Layout
                'cursor-pointer rounded-nested-sm type-control focus-visible:outline-hidden', // Style
                'data-disabled:pointer-events-none data-disabled:cursor-default data-disabled:bg-surface-default data-disabled:text-surface-disabled', // Disabled
                { 'bg-surface-default text-surface-default': !selected && !disabled }, // Not selected
                { 'bg-surface-selected text-surface-active': selected && !disabled }, // Selected
                // The selected item keeps its colours on hover, like the navigation link of the current page.
                { 'hover:bg-surface-hover hover:text-surface-hover-label': !selected && !disabled }, // Hover
                {
                    'data-highlighted:bg-surface-hover data-highlighted:text-surface-hover-label':
                        !selected && !disabled,
                }, // Highlighted
                // With no highlight colour of its own, the selected item shows keyboard focus with a ring inside its edge.
                // Radix also focuses the item under the pointer, which Chromium counts as focus-visible, so the ring
                // stays off while the pointer is over the item.
                {
                    'ring-accent-focus ring-inset focus-visible:ring-2 hover:focus-visible:ring-0':
                        selected && !disabled,
                },
                { 'flex-row justify-between': iconPosition === 'right' },
                { 'flex-row-reverse justify-end': iconPosition === 'left' && icon != null },
                className,
            )}
            disabled={disabled}
            onSelect={handleSelect}
            {...otherProps}
        >
            <ItemWrapper {...itemWrapperProps}>
                <div className="grow truncate">{children}</div>
                {processedIcon != null && <Icon className={iconClassName} icon={processedIcon} size="md" />}
            </ItemWrapper>
        </RadixDropdown.Item>
    );
};
