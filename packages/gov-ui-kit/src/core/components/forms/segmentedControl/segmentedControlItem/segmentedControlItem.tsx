import { RadioGroupItem } from '@radix-ui/react-radio-group';
import classNames from 'classnames';
import { type ComponentProps, forwardRef } from 'react';
import { Icon, type IconType } from '../../../icon';
import { Tooltip } from '../../../tooltip';

export interface ISegmentedControlItemProps extends Omit<ComponentProps<'button'>, 'ref' | 'value' | 'children'> {
    /**
     * Value of the item, passed to the `onChange` callback of `SegmentedControl.Root` when the item is selected.
     */
    value: string;
    /**
     * Label of the item: the visible text of a text item, or the tooltip and accessible name of an icon item.
     */
    label: string;
    /**
     * Shows the icon in place of the label, which moves into a tooltip. An item is either an icon or a text, never both.
     */
    icon?: IconType;
}

/**
 * One option of a segmented control.
 *
 * **NOTE**: The component must be used inside a `SegmentedControl.Root` component.
 */
export const SegmentedControlItem = forwardRef<HTMLButtonElement, ISegmentedControlItemProps>((props, ref) => {
    const { value, label, icon, className, ...otherProps } = props;

    const textClassNames = classNames(
        'px-inset-tight--fixed-8 type-caption text-surface-secondary', // Default
        'aria-[checked=false]:hover:enabled:text-surface-primary', // Hover
        'aria-checked:text-accent-inverse', // Selected
        'disabled:aria-[checked=false]:text-surface-disabled', // Disabled
    );

    const iconClassNames = classNames(
        'icon-surface-secondary', // Default
        'aria-[checked=false]:hover:enabled:icon-surface-primary', // Hover
        'aria-checked:icon-accent-inverse', // Selected
        'disabled:aria-[checked=false]:icon-surface-disabled', // Disabled
    );

    // The states read `aria-checked`, not `data-state`: the tooltip of an icon item writes its own `data-state` on the
    // same button.
    const itemClassNames = classNames(
        'relative z-10 flex h-4 min-w-4 cursor-pointer items-center justify-center rounded-round outline-hidden',
        'ring-accent-focus focus-ring transition-state disabled:cursor-default',
        icon == null ? textClassNames : iconClassNames,
        className,
    );

    const item = (
        <RadioGroupItem
            aria-label={icon != null ? label : undefined}
            className={itemClassNames}
            data-icon={icon != null ? '' : undefined}
            ref={ref}
            value={value}
            {...otherProps}
        >
            {icon != null ? <Icon icon={icon} size="sm" /> : <span className="whitespace-nowrap">{label}</span>}
        </RadioGroupItem>
    );

    if (icon == null) {
        return item;
    }

    return (
        <Tooltip content={label} triggerAsChild={true}>
            {item}
        </Tooltip>
    );
});

SegmentedControlItem.displayName = 'SegmentedControl.Item';
