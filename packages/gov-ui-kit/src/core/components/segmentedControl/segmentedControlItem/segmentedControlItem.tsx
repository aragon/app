import { RadioGroupItem } from '@radix-ui/react-radio-group';
import classNames from 'classnames';
import { type ComponentProps, forwardRef } from 'react';
import { Icon, type IconType } from '../../icon';
import { Tooltip } from '../../tooltip';

export interface ISegmentedControlItemProps extends Omit<ComponentProps<'button'>, 'ref' | 'value' | 'children'> {
    /**
     * Value of the item, passed to the `onChange` callback of `SegmentedControl.Root` when the item is selected.
     */
    value: string;
    /**
     * Label of the item. It is the visible text, or the tooltip and accessible name of an `iconOnly` item.
     */
    label: string;
    /**
     * Icon shown before the label, or alone when `iconOnly` is set.
     */
    icon?: IconType;
    /**
     * Shows the icon alone and moves the label into a tooltip. Only takes effect with an `icon`.
     * @default false
     */
    iconOnly?: boolean;
}

/**
 * One option of a segmented control.
 *
 * **NOTE**: The component must be used inside a `SegmentedControl.Root` component.
 */
export const SegmentedControlItem = forwardRef<HTMLButtonElement, ISegmentedControlItemProps>((props, ref) => {
    const { value, label, icon, iconOnly = false, className, ...otherProps } = props;

    const isIconOnly = iconOnly && icon != null;

    // The states read `aria-checked`, not `data-state`: the tooltip of an icon-only item writes its own `data-state`
    // on the same button.
    const itemClassNames = classNames(
        // biome-ignore lint/plugin/noPrimitiveSpacing: the segment matches the knob that slides under it
        'group relative z-10 flex h-4.5 min-w-4.5 cursor-pointer items-center justify-center gap-1 rounded-round outline-hidden',
        'ring-accent-focus focus-ring transition-state disabled:cursor-default',
        // biome-ignore lint/plugin/noPrimitiveSpacing: a text segment keeps the knob a pill around its label
        { 'px-2': !isIconOnly },
        'type-caption text-surface-secondary', // Default
        'aria-[checked=false]:hover:enabled:text-surface-primary', // Hover
        'aria-checked:text-accent-inverse', // Selected
        'disabled:aria-[checked=false]:text-surface-disabled', // Disabled
        className,
    );

    const iconClassNames = classNames(
        'icon-surface-secondary', // Default
        'group-aria-[checked=false]:group-hover:group-enabled:icon-surface-primary', // Hover
        'group-aria-checked:icon-accent-inverse', // Selected
        'group-disabled:group-aria-[checked=false]:icon-surface-disabled', // Disabled
    );

    const item = (
        <RadioGroupItem
            aria-label={isIconOnly ? label : undefined}
            className={itemClassNames}
            data-icon-only={isIconOnly ? '' : undefined}
            ref={ref}
            value={value}
            {...otherProps}
        >
            {icon && <Icon className={iconClassNames} icon={icon} size="sm" />}
            {!isIconOnly && <span className="whitespace-nowrap">{label}</span>}
        </RadioGroupItem>
    );

    if (!isIconOnly) {
        return item;
    }

    return (
        <Tooltip content={label} triggerAsChild={true}>
            {item}
        </Tooltip>
    );
});

SegmentedControlItem.displayName = 'SegmentedControl.Item';
