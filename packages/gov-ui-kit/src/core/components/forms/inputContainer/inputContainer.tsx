import classNames from 'classnames';
import React, { forwardRef } from 'react';
import { AlertInline } from '../../alerts';
import { useGukCoreContext } from '../../gukCoreProvider';
import { Tag } from '../../tag';
import type { IInputContainerProps, InputVariant } from './inputContainer.api';

const variantToClassNames: Record<InputVariant | 'disabled', string[]> = {
    default: [
        'border-surface-default bg-surface-default shadow-raised', // Default state
        'hover:border-surface-hover hover:shadow-raised-strong', // Hover state
        'focus-within:border-accent-active focus-within:shadow-raised-accent-strong', // Focus state
        'focus-within:hover:border-accent-active focus-within:hover:shadow-raised-accent-strong', // Focus + Hover state
    ],
    warning: [
        'border-warning-default-input bg-surface-default shadow-raised-warning', // Default state
        'hover:border-warning-hover-input hover:shadow-raised-warning-strong', // Hover state
        'focus-within:border-warning-active focus-within:shadow-raised-warning-strong', // Focus state
        'focus-within:hover:border-warning-active-control focus-within:hover:shadow-raised-warning-strong', // Focus + Hover state
    ],
    critical: [
        'border-critical-default-input bg-surface-default shadow-raised-critical', // Default state
        'hover:border-critical-hover-input hover:shadow-raised-critical-strong', // Hover state
        'focus-within:border-critical-active focus-within:shadow-raised-critical-strong', // Focus state
        'focus-within:hover:border-critical-active-control focus-within:hover:shadow-raised-critical-strong', // Focus + Hover state
    ],
    // Gray text: a value that cannot be edited.
    disabled: ['border-surface-disabled bg-surface-disabled text-surface-secondary'],
};

/**
 * The InputContainer component provides a consistent and shared styling foundation for various input components, such
 * as `InputText`, `InputNumber` and others. It also manages properties that are shared across all input components,
 * including `label`, `helpText` and more.
 */
export const InputContainer = forwardRef<HTMLDivElement, IInputContainerProps>((props, ref) => {
    const { copy } = useGukCoreContext();
    const {
        label,
        variant = 'default',
        helpText,
        isOptional,
        maxLength,
        inputLength = 0,
        alert,
        disabled,
        children,
        className,
        wrapperClassName,
        id,
        useCustomWrapper,
        ...otherProps
    } = props;

    const processedVariant = disabled ? 'disabled' : variant;
    const containerClasses = classNames(
        'flex min-h-control-lg w-full flex-row items-center', // Layout
        'rounded-control border text-surface-primary transition-state', // Styling: a value reads at full strength
        'type-control', // Typography
        variantToClassNames[processedVariant],
        wrapperClassName,
    );

    const counterClasses = classNames('type-caption text-surface-secondary', {
        'animate-shake': inputLength === maxLength,
    });

    const InputWrapper = useCustomWrapper ? React.Fragment : 'div';
    const containerProps = useCustomWrapper ? {} : { className: containerClasses };

    return (
        <div className={classNames('flex grow flex-col gap-related--8-12', className)} ref={ref} {...otherProps}>
            {(label != null || helpText != null) && (
                <label className="flex flex-col gap-tight--2-4" htmlFor={id}>
                    {label && (
                        <div className="flex flex-row items-center gap-related">
                            <p className="type-label text-surface-primary">{label}</p>
                            {isOptional && <Tag label={copy.inputContainer.optionalLabel} variant="neutral" />}
                        </div>
                    )}
                    {helpText && <p className="type-caption text-surface-secondary">{helpText}</p>}
                </label>
            )}
            <InputWrapper {...containerProps}>{children}</InputWrapper>
            {maxLength != null && !alert && (
                <p className={counterClasses}>
                    {inputLength}/{maxLength}
                </p>
            )}
            {alert && <AlertInline message={alert.message} variant={alert.variant} />}
        </div>
    );
});

InputContainer.displayName = 'InputContainer';
