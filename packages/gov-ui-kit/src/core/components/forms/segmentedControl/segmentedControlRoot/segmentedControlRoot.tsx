import { RadioGroup as RadixRadioGroup } from '@radix-ui/react-radio-group';
import classNames from 'classnames';
import { Children, type ComponentProps, forwardRef, isValidElement, useState } from 'react';
import { useRandomId } from '../../../../hooks';
import { type IInputContainerBaseProps, InputContainer } from '../../inputContainer';
import type { ISegmentedControlItemProps } from '../segmentedControlItem';

export interface ISegmentedControlRootProps
    extends Pick<IInputContainerBaseProps, 'alert' | 'label' | 'helpText' | 'isOptional'>,
        Omit<ComponentProps<'div'>, 'defaultValue' | 'dir' | 'ref'> {
    /**
     * The value of the selected item.
     */
    value?: string;
    /**
     * The value of the item selected by default. Without it, the first item is selected.
     */
    defaultValue?: string;
    /**
     * Callback when the value changes.
     */
    onValueChange?: (value: string) => void;
    /**
     * The name of the segmented control.
     */
    name?: string;
    /**
     * Whether the segmented control is disabled.
     * @default false
     */
    disabled?: boolean;
}

/**
 * Usage notes:
 *
 * - Picks one of 2 to 5 short options that apply at once, such as a theme or the range of a chart, in the look of
 *   the `Switch`: icon items are the size of its thumb, text items the size of a `Tag`. Use a `RadioGroup` for
 *   options that need a description, `Tabs` to switch between views and a `Switch` for an on/off setting.
 * - Exactly one item is always selected: clicking the selected item keeps it, and without `value` or `defaultValue`
 *   the first item is selected.
 * - Use only icon items or only text items in one segmented control; items are equal width.
 * - Pass the `SegmentedControl.Item`s as direct children: the knob is placed from them, so an item wrapped in
 *   another component gets no knob.
 * - Name it with `label`, or with `aria-label` / `aria-labelledby` when its label sits elsewhere: icon items have no
 *   visible text.
 */
export const SegmentedControlRoot = forwardRef<HTMLDivElement, ISegmentedControlRootProps>((props, ref) => {
    const {
        value,
        defaultValue,
        onValueChange,
        name,
        disabled = false,
        alert,
        label,
        helpText,
        isOptional,
        className,
        children,
        'aria-label': ariaLabel,
        ...otherProps
    } = props;

    const randomId = useRandomId();
    const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue);

    const itemValues = Children.toArray(children)
        .filter((child) => isValidElement<ISegmentedControlItemProps>(child))
        .map((child) => child.props.value);

    const selectedValue = value ?? uncontrolledValue ?? itemValues[0];
    const selectedIndex = itemValues.indexOf(selectedValue);

    const handleValueChange = (newValue: string) => {
        setUncontrolledValue(newValue);
        onValueChange?.(newValue);
    };

    const trackClassNames = classNames(
        'flex self-start rounded-round border border-surface-default-switch p-inset-tight--fixed-4 shadow-raised', // Default
        { 'bg-surface-default': !disabled },
        { 'bg-surface-disabled': disabled }, // Disabled
        className,
    );

    const knobClassNames = classNames(
        'pointer-events-none absolute inset-y-0 left-0 rounded-round transition-motion will-change-transform', // Default
        { 'bg-accent-default': !disabled },
        { 'bg-(--guk-icon-surface-secondary)': disabled }, // Disabled
    );

    return (
        <InputContainer
            alert={alert}
            helpText={helpText}
            id={randomId}
            isOptional={isOptional}
            label={label}
            useCustomWrapper={true}
        >
            <RadixRadioGroup
                // The label of the input container is not tied to the radio group, so a text label also names it
                aria-label={ariaLabel ?? (typeof label === 'string' ? label : undefined)}
                className={trackClassNames}
                disabled={disabled}
                id={randomId}
                name={name}
                onValueChange={handleValueChange}
                orientation="horizontal"
                ref={ref}
                value={selectedValue}
                {...otherProps}
            >
                <div className="relative grid auto-cols-fr grid-flow-col items-center">
                    {selectedIndex >= 0 && (
                        <span
                            aria-hidden={true}
                            className={knobClassNames}
                            style={{
                                width: `${100 / itemValues.length}%`,
                                transform: `translateX(${selectedIndex * 100}%)`,
                            }}
                        />
                    )}
                    {children}
                </div>
            </RadixRadioGroup>
        </InputContainer>
    );
});

SegmentedControlRoot.displayName = 'SegmentedControlRoot';
