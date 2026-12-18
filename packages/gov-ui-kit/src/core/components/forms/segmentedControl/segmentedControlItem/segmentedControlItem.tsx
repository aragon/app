import { RadioGroupItem } from '@radix-ui/react-radio-group';
import classNames from 'classnames';
import { type ComponentProps, forwardRef } from 'react';
import { Icon, type IconType } from '../../../icon';
import { Tooltip } from '../../../tooltip';

export interface ISegmentedControlItemProps extends Omit<ComponentProps<'button'>, 'value' | 'children'> {
    /**
     * The name of the option, always required. Without an `icon` it is the text the item shows. With an `icon` the
     * icon shows instead, and the label becomes the tooltip on hover and the name read by screen readers.
     */
    label: string;
    /**
     * The value of the item.
     */
    value: string;
    /**
     * Icon shown in place of the label text. Give every item of a segmented control an icon, or none of them.
     */
    icon?: IconType;
    /**
     * Indicates if the item is disabled.
     */
    disabled?: boolean;
}

/**
 * One option of the `SegmentedControl`: a text, or an icon with its label in a tooltip.
 *
 * **NOTE**: The component must be used inside a `<SegmentedControl.Root />` component in order to work properly.
 */
export const SegmentedControlItem = forwardRef<HTMLButtonElement, ISegmentedControlItemProps>((props, ref) => {
    const { label, value, icon, disabled, className, ...otherProps } = props;

    const hasIcon = icon != null;

    // States read `aria-checked`, not `data-state`: the tooltip of an icon item sets its own `data-state` on the button.
    const itemClassNames = classNames(
        'group relative z-10 flex cursor-pointer items-center justify-center rounded-round ring-accent-focus outline-hidden focus-ring transition-state disabled:cursor-default', // Default
        // An icon item is the size of the Switch thumb; a text item is a Tag, the kit's pill of caption text.
        { 'h-4 min-w-4': hasIcon },
        { 'h-tag px-tag type-caption': !hasIcon },
        'text-surface-secondary aria-[checked=false]:hover:enabled:text-surface-primary', // Default and hover
        'aria-checked:text-accent-inverse', // Selected
        'disabled:aria-[checked=false]:text-surface-disabled', // Disabled
        className,
    );

    const iconClassNames = classNames(
        'icon-surface-secondary group-aria-[checked=false]:group-hover:group-enabled:icon-surface-primary', // Default and hover
        'group-aria-checked:icon-accent-inverse', // Selected
        'group-disabled:group-aria-[checked=false]:icon-surface-disabled', // Disabled
    );

    const item = (
        <RadioGroupItem
            aria-label={hasIcon ? label : undefined}
            className={itemClassNames}
            disabled={disabled}
            ref={ref}
            value={value}
            {...otherProps}
        >
            {hasIcon ? (
                <Icon className={iconClassNames} icon={icon} size="sm" />
            ) : (
                <span className="whitespace-nowrap">{label}</span>
            )}
        </RadioGroupItem>
    );

    if (!hasIcon) {
        return item;
    }

    return (
        <Tooltip content={label} triggerAsChild={true}>
            {item}
        </Tooltip>
    );
});

SegmentedControlItem.displayName = 'SegmentedControlItem';
