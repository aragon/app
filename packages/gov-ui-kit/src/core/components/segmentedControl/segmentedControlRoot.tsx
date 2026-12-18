import { RadioGroup } from '@radix-ui/react-radio-group';
import classNames from 'classnames';
import { Children, isValidElement, type ReactNode, useState } from 'react';
import type { ISegmentedControlItemProps } from './segmentedControlItem';

interface ISegmentedControlRootBaseProps {
    /**
     * Value of the selected item. Use with `onChange` to control the component.
     */
    value?: string;
    /**
     * Value of the item selected on the first render, when the component is not controlled.
     * @default the value of the first item
     */
    defaultValue?: string;
    /**
     * Called with the value of the newly selected item. Selecting the item that is already selected does not call it,
     * so it is never called without a value.
     */
    onChange?: (value: string) => void;
    /**
     * Disables every item. The selected item stays visible.
     * @default false
     */
    disabled?: boolean;
    /**
     * Name of the field, when the control is part of a form.
     */
    name?: string;
    /**
     * Additional classes for the track.
     */
    className?: string;
    /**
     * The `SegmentedControl.Item` components, from 2 to 5 of them, as direct children.
     */
    children: ReactNode;
}

/**
 * The control needs a name for assistive technology: a visible label it points to with `aria-labelledby`, or an
 * `aria-label`.
 */
export type ISegmentedControlRootProps = ISegmentedControlRootBaseProps &
    ({ 'aria-label': string; 'aria-labelledby'?: never } | { 'aria-label'?: never; 'aria-labelledby': string });

const minItems = 2;
const maxItems = 5;

const warnedMessages = new Set<string>();

// Warns the developer once per message, never in production.
const warnOnce = (message: string) => {
    // Bundlers write the mode in place of `process.env.NODE_ENV`; without one, `process` may not exist.
    const isProduction = typeof process !== 'undefined' && process.env.NODE_ENV === 'production';

    if (isProduction || warnedMessages.has(message)) {
        return;
    }

    warnedMessages.add(message);
    // biome-ignore lint/suspicious/noConsole: a warning for developers, never shown in production.
    console.warn(message);
};

const getItems = (children: ReactNode) =>
    Children.toArray(children)
        .filter((child) => isValidElement<ISegmentedControlItemProps>(child))
        .map((child) => child.props);

export const SegmentedControlRoot: React.FC<ISegmentedControlRootProps> = (props) => {
    const { value, defaultValue, onChange, disabled = false, name, className, children, ...otherProps } = props;

    const items = getItems(children);
    const values = items.map((item) => item.value);

    const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue ?? values[0]);
    const currentValue = value ?? uncontrolledValue;
    const selectedIndex = values.indexOf(currentValue ?? '');

    if (items.length < minItems || items.length > maxItems) {
        warnOnce(
            `SegmentedControl: it has ${items.length} items but works with ${minItems} to ${maxItems}. Use a Dropdown or a RadioGroup for more options, and a Switch for an on/off setting.`,
        );
    }

    const iconOnlyCount = items.filter((item) => item.iconOnly && item.icon != null).length;

    if (iconOnlyCount > 0 && iconOnlyCount < items.length) {
        warnOnce('SegmentedControl: it mixes icon-only items with text items. Make every item icon-only, or none.');
    }

    const handleValueChange = (newValue: string) => {
        setUncontrolledValue(newValue);
        onChange?.(newValue);
    };

    const trackClassNames = classNames(
        // biome-ignore lint/plugin/noPrimitiveSpacing: the track around its knob, matching the height of the Switch
        'inline-flex rounded-round border border-surface-default-switch bg-surface-default p-0.75 shadow-raised',
        { 'bg-surface-disabled': disabled },
        className,
    );

    const knobClassNames = classNames(
        'pointer-events-none absolute inset-y-0 left-0 rounded-round transition-motion will-change-transform',
        { 'bg-(--guk-icon-accent-primary)': !disabled },
        { 'bg-(--guk-icon-surface-secondary)': disabled },
    );

    return (
        <RadioGroup
            className={trackClassNames}
            disabled={disabled}
            loop={true}
            name={name}
            onValueChange={handleValueChange}
            orientation="horizontal"
            value={currentValue}
            {...otherProps}
        >
            <div className="relative grid auto-cols-fr grid-flow-col">
                {selectedIndex >= 0 && (
                    <span
                        aria-hidden={true}
                        className={knobClassNames}
                        data-testid="segmented-control-knob"
                        style={{
                            width: `${100 / items.length}%`,
                            transform: `translateX(${selectedIndex * 100}%)`,
                        }}
                    />
                )}
                {children}
            </div>
        </RadioGroup>
    );
};
