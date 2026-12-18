import { RadioGroup } from '@radix-ui/react-radio-group';
import classNames from 'classnames';
import { type ComponentProps, type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { useRandomId } from '../../../../hooks';
import { type IInputContainerBaseProps, InputContainer } from '../../inputContainer';

export interface ISegmentedControlRootBaseProps
    extends Pick<IInputContainerBaseProps, 'alert' | 'helpText' | 'isOptional'>,
        Omit<
            ComponentProps<'div'>,
            'onChange' | 'defaultValue' | 'ref' | 'dir' | 'children' | 'aria-label' | 'aria-labelledby'
        > {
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
     * The `SegmentedControl.Item` components, from 2 to 5 of them.
     */
    children: ReactNode;
}

/**
 * The control needs a name: a `label` shown above it, a visible label elsewhere that `aria-labelledby` points to, or
 * an `aria-label`.
 */
export type ISegmentedControlRootProps = ISegmentedControlRootBaseProps &
    (
        | { label: string; 'aria-label'?: never; 'aria-labelledby'?: never }
        | { label?: never; 'aria-label': string; 'aria-labelledby'?: never }
        | { label?: never; 'aria-label'?: never; 'aria-labelledby': string }
    );

interface IKnobPosition {
    /**
     * Index of the selected item, -1 when no item has the current value.
     */
    index: number;
    /**
     * Number of items.
     */
    count: number;
}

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

export const SegmentedControlRoot: React.FC<ISegmentedControlRootProps> = (props) => {
    const {
        value,
        defaultValue,
        onChange,
        disabled = false,
        name,
        label,
        helpText,
        isOptional,
        alert,
        id,
        className,
        children,
        ...otherProps
    } = props;

    const randomId = useRandomId(id);

    const itemsRef = useRef<HTMLDivElement>(null);
    const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue);
    const [knobPosition, setKnobPosition] = useState<IKnobPosition>();

    const currentValue = value ?? uncontrolledValue;

    // The items are read from the rendered radios, not from `children`, so they may be wrapped in other components.
    // Runs after every render and only updates the state when the position changes.
    useLayoutEffect(() => {
        const radios = Array.from(itemsRef.current?.querySelectorAll<HTMLButtonElement>('[role="radio"]') ?? []);

        if (currentValue == null && radios.length > 0) {
            setUncontrolledValue(radios[0].value);
            return;
        }

        const index = radios.findIndex((radio) => radio.value === currentValue);
        const count = radios.length;
        setKnobPosition((previous) =>
            previous?.index === index && previous.count === count ? previous : { index, count },
        );

        if (count < minItems || count > maxItems) {
            warnOnce(
                `SegmentedControl: it has ${count} items but works with ${minItems} to ${maxItems}. Use a Dropdown or a RadioGroup for more options, and a Switch for an on/off setting.`,
            );
        }

        const iconCount = radios.filter((radio) => radio.dataset.icon != null).length;

        if (iconCount > 0 && iconCount < count) {
            warnOnce('SegmentedControl: it mixes icon items with text items. Make every item an icon, or none.');
        }
    });

    const handleValueChange = (newValue: string) => {
        setUncontrolledValue(newValue);
        onChange?.(newValue);
    };

    // The track, padding and knob match the Switch.
    const trackClassNames = classNames(
        'inline-flex self-start rounded-round border border-surface-default-switch p-inset-tight--fixed-4 shadow-raised',
        { 'bg-surface-default': !disabled },
        { 'bg-surface-disabled': disabled },
    );

    // The knob carries the selected label, so it takes the fill the primary button pairs with `accent-inverse` text.
    const knobClassNames = classNames(
        'pointer-events-none absolute inset-y-0 left-0 rounded-round transition-motion will-change-transform',
        { 'bg-accent-default': !disabled },
        { 'bg-(--guk-icon-surface-secondary)': disabled },
    );

    return (
        <InputContainer
            alert={alert}
            className={className}
            helpText={helpText}
            id={randomId}
            isOptional={isOptional}
            label={label}
            useCustomWrapper={true}
        >
            <RadioGroup
                aria-label={label}
                className={trackClassNames}
                disabled={disabled}
                id={randomId}
                loop={true}
                name={name}
                onValueChange={handleValueChange}
                orientation="horizontal"
                value={currentValue}
                {...otherProps}
            >
                <div className="relative grid auto-cols-fr grid-flow-col" ref={itemsRef}>
                    {knobPosition != null && knobPosition.index >= 0 && (
                        <span
                            aria-hidden={true}
                            className={knobClassNames}
                            style={{
                                width: `${100 / knobPosition.count}%`,
                                transform: `translateX(${knobPosition.index * 100}%)`,
                            }}
                        />
                    )}
                    {children}
                </div>
            </RadioGroup>
        </InputContainer>
    );
};
