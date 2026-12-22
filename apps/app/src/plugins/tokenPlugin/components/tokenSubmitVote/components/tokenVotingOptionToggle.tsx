import { AvatarIcon, IconType } from '@aragon/gov-ui-kit';
import { ToggleGroupItem as RadixToggle } from '@radix-ui/react-toggle-group';
import classNames from 'classnames';
import type { ComponentProps } from 'react';

export type TokenVotingOptionToggleVariant = 'success' | 'neutral' | 'critical';

export interface ITokenVotingOptionToggleProps
    extends Omit<ComponentProps<'button'>, 'ref'> {
    /**
     * Value of the toggle.
     */
    value: string;
    /**
     * Label of the toggle.
     */
    label: string;
    /**
     * Additional text to the main label.
     */
    description?: string;
    /**
     * Variant of the toggle.
     * @default neutral
     */
    variant?: TokenVotingOptionToggleVariant;
    /**
     * Is the toggle selected.
     */
    isSelected: boolean;
}

const variantToClassNames: Record<TokenVotingOptionToggleVariant, string[]> = {
    success: [
        'active:border-success-active-control',
        // biome-ignore lint/plugin/noPrimitiveColors: no selected roles in the success group
        'data-[state=on]:enabled:border-success-300 data-[state=on]:text-success-800 data-[state=on]:shadow-raised-success',
    ],
    neutral: [
        'active:border-accent-active',
        // biome-ignore lint/plugin/noPrimitiveColors: no selected border role at primary-300 (border/surface/selected is primary-400)
        'data-[state=on]:enabled:border-primary-300 data-[state=on]:text-surface-selected-label data-[state=on]:shadow-raised-accent',
    ],
    critical: [
        'active:border-critical-active-control',
        // biome-ignore lint/plugin/noPrimitiveColors: no selected roles in the critical group
        'data-[state=on]:enabled:border-critical-300 data-[state=on]:text-critical-800 data-[state=on]:shadow-raised-critical',
    ],
};

const variantToIcon: Record<TokenVotingOptionToggleVariant, IconType> = {
    success: IconType.CHECKMARK,
    neutral: IconType.RADIO,
    critical: IconType.CLOSE,
};

const variantToIconVariant: Record<
    TokenVotingOptionToggleVariant,
    'success' | 'primary' | 'critical'
> = {
    success: 'success',
    neutral: 'primary',
    critical: 'critical',
};

export const TokenVotingOptionToggle: React.FC<
    ITokenVotingOptionToggleProps
> = (props) => {
    const {
        className,
        label,
        description,
        value,
        disabled,
        variant = 'neutral',
        isSelected,
        ...otherProps
    } = props;

    const toggleClasses = classNames(
        'flex h-[50px] items-center justify-between gap-related rounded-control border py-control-lg--fixed-8 pr-control-md pl-control-lg',
        'cursor-pointer bg-surface-default transition-state',
        'border-surface-default text-surface-default shadow-raised ring-accent-focus focus-ring',
        'active:shadow-none',
        'hover:border-surface-hover hover:shadow-raised-strong',
        'disabled:cursor-default disabled:border-surface-disabled-toggle disabled:bg-surface-disabled disabled:text-surface-disabled',
        variantToClassNames[variant],
        className,
    );

    return (
        <RadixToggle
            className={toggleClasses}
            disabled={disabled}
            value={value}
            {...otherProps}
        >
            <p className="type-label-option">
                {label}
                {description && (
                    <span className="text-surface-secondary">
                        {description}
                    </span>
                )}
            </p>
            <AvatarIcon
                icon={variantToIcon[variant]}
                size="sm"
                variant={isSelected ? variantToIconVariant[variant] : 'neutral'}
            />
        </RadixToggle>
    );
};
