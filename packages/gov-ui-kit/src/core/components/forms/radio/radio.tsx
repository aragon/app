import { RadioGroupIndicator, RadioGroupItem } from '@radix-ui/react-radio-group';
import classNames from 'classnames';
import { type ComponentProps, forwardRef } from 'react';
import { useRandomId } from '../../../hooks';
import { Icon, IconType } from '../../icon';

export interface IRadioProps extends ComponentProps<'button'> {
    /**
     * Radio label
     */
    label: string;
    /**
     * Indicates the position of the label
     * @default right
     */
    labelPosition?: 'left' | 'right';
    /**
     * The value of the radio item.
     */
    value: string;
    /**
     * Indicates if the radio is disabled.
     */
    disabled?: boolean;
}

export const Radio = forwardRef<HTMLButtonElement, IRadioProps>((props, ref) => {
    const { label, labelPosition = 'right', id, value, disabled, className, ...otherProps } = props;

    const randomId = useRandomId(id);

    const itemClasses = classNames(
        'group peer cursor-pointer rounded-round ring-accent-focus outline-hidden focus-ring disabled:cursor-default',
        { 'order-2': labelPosition === 'left' },
    );

    const labelClasses = classNames(
        'cursor-pointer type-label-option--radio text-surface-default', // default
        'hover:text-surface-hover-label', // hover
        'peer-disabled:cursor-default peer-data-[state=unchecked]:peer-disabled:text-surface-disabled', // unchecked and disabled
        { 'pr-control-sm--8-12': labelPosition === 'left' },
        { 'pl-control-sm--8-12': labelPosition === 'right' },
    );

    return (
        <div className={classNames('flex items-center px-inset-tight', className)}>
            <RadioGroupItem
                className={itemClasses}
                disabled={disabled}
                id={randomId}
                ref={ref}
                value={value}
                {...otherProps}
            >
                <Icon
                    className="icon-surface-default group-hover:icon-accent-hover group-disabled:icon-surface-disabled group-data-[state=checked]:hidden"
                    icon={IconType.RADIO}
                />
                <RadioGroupIndicator className="icon-accent-selected group-disabled:icon-surface-disabled">
                    <Icon icon={IconType.RADIO_SELECTED} />
                </RadioGroupIndicator>
            </RadioGroupItem>
            <label className={labelClasses} htmlFor={randomId}>
                {label}
            </label>
        </div>
    );
});

Radio.displayName = 'Radio';
