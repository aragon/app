import { RadioGroup } from '@radix-ui/react-radio-group';
import classNames from 'classnames';
import {
    type ComponentProps,
    type FocusEventHandler,
    forwardRef,
    type ReactNode,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';
import { useRandomId } from '../../../../hooks';
import { type IInputContainerBaseProps, InputContainer } from '../../inputContainer';

export interface ISegmentedControlRootProps
    extends Pick<IInputContainerBaseProps, 'alert' | 'label' | 'helpText' | 'isOptional'>,
        Omit<ComponentProps<'div'>, 'ref' | 'dir' | 'defaultValue' | 'onBlur'> {
    /**
     * The value of the selected item.
     */
    value?: string;
    /**
     * The value of the item selected by default. Without it, the first item is selected.
     */
    defaultValue?: string;
    /**
     * Callback when the value changes. Clicking the selected item does not call it.
     */
    onValueChange?: (value: string) => void;
    /**
     * The name of the segmented control, when it is part of a form.
     */
    name?: string;
    /**
     * Callback when the segmented control loses focus.
     */
    onBlur?: FocusEventHandler<HTMLDivElement>;
    /**
     * Whether the segmented control is disabled.
     */
    disabled?: boolean;
    /**
     * Additional classes for the component.
     */
    className?: string;
    /**
     * The `SegmentedControl.Item` components.
     */
    children?: ReactNode;
}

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

/**
 * Usage notes:
 *
 * - Picks one of 2 to 5 short options that apply at once, such as a theme or the range of a chart, in the look of
 *   the `Switch`: icon items are the size of its thumb, text items the size of a `Tag`. Use a `RadioGroup` for
 *   options that need a description, `Tabs` to switch between views and a `Switch` for an on/off setting.
 * - Exactly one item is always selected: clicking the selected item keeps it, and without `value` or `defaultValue`
 *   the first item is selected.
 * - Use only icon items or only text items in one segmented control; items are equal width.
 * - Name it with `label`, or with `aria-label` / `aria-labelledby` when its label sits elsewhere: icon items have no
 *   visible text.
 */
export const SegmentedControlRoot = forwardRef<HTMLDivElement, ISegmentedControlRootProps>((props, ref) => {
    const {
        value,
        defaultValue,
        onValueChange,
        name,
        onBlur,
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

    // The label of the input container is not tied to the radio group, so a text label also names it.
    const processedAriaLabel = ariaLabel ?? (typeof label === 'string' ? label : undefined);

    const itemsRef = useRef<HTMLDivElement>(null);
    const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue);
    const [knobPosition, setKnobPosition] = useState<IKnobPosition>();

    const currentValue = value ?? uncontrolledValue;

    // The knob is placed from the rendered radios, not from `children`, so the items may be wrapped in other
    // components. Runs after every render and only updates the state when the position changes.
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
    });

    const handleValueChange = (newValue: string) => {
        setUncontrolledValue(newValue);
        onValueChange?.(newValue);
    };

    // The track and its padding match the Switch; the knob takes the size of the selected item.
    const trackClassNames = classNames(
        'inline-flex self-start rounded-round border border-surface-default-switch p-inset-tight--fixed-4 shadow-raised', // Default
        { 'bg-surface-default': !disabled },
        { 'bg-surface-disabled': disabled }, // Disabled
        className,
    );

    // The knob carries the selected item, so it takes the fill the primary button pairs with `accent-inverse` content.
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
            <RadioGroup
                aria-label={processedAriaLabel}
                className={trackClassNames}
                disabled={disabled}
                id={randomId}
                loop={true}
                name={name}
                onBlur={onBlur}
                onValueChange={handleValueChange}
                orientation="horizontal"
                ref={ref}
                value={currentValue}
                {...otherProps}
            >
                <div className="relative grid auto-cols-fr grid-flow-col items-center" ref={itemsRef}>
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
});

SegmentedControlRoot.displayName = 'SegmentedControlRoot';
