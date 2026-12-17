import classNames from 'classnames';
import { forwardRef, type MouseEvent, type Ref } from 'react';
import type { Breakpoint, ResponsiveAttribute, ResponsiveAttributeClassMap } from '../../types';
import { responsiveUtils } from '../../utils';
import { Icon, type IconSize } from '../icon';
import { LinkBase } from '../link';
import { Spinner } from '../spinner';
import type { SpinnerSize, SpinnerVariant } from '../spinner/spinner';
import type { ButtonContext, ButtonSize, ButtonVariant, IButtonProps } from './button.api';

// Colours come from the semantic colour tokens (src/theme/tokens/semantic), bound as in the Figma Button component.
// Using aria-disabled: instead of disabled: modifier in order to make the modifier work for buttons and links.
// Where Figma has no stroke (primary, disabled) the 1px border follows the fill through the border-*-fill aliases.
const disabledClassNames =
    'aria-disabled:bg-surface-disabled aria-disabled:text-surface-disabled aria-disabled:border-surface-fill-disabled';

const variantToClassNames: Record<ButtonVariant, string[]> = {
    primary: [
        'bg-accent-default text-accent-inverse border-accent-fill shadow-raised-accent', // Default
        'hover:bg-accent-hover hover:border-accent-fill-hover hover:shadow-raised-accent-strong', // Hover
        'active:bg-accent-active active:border-accent-fill-active focus-ring ring-accent-focus', // Active / Focus
        disabledClassNames, // Disabled
    ],
    secondary: [
        'bg-accent-default-inverse text-accent-default border-accent-default shadow-raised-accent', // Default
        'hover:border-accent-hover hover:bg-accent-hover-inverse hover:text-accent-hover hover:shadow-raised-accent-strong', // Hover
        // The pressed label keeps primary-400 in the default theme; Next and Dark follow text/accent/active, as Figma binds it.
        'active:border-accent-active active:bg-accent-active-inverse active:text-accent-active-secondary-button focus-ring ring-accent-focus', // Active / Focus
        disabledClassNames, // Disabled
    ],
    tertiary: [
        'bg-surface-default text-surface-default border-surface-default shadow-raised', // Default
        'hover:bg-surface-hover hover:border-surface-hover hover:text-surface-hover hover:shadow-raised-strong', // Hover
        'active:bg-surface-active active:border-surface-active active:text-surface-active focus-ring ring-accent-focus', // Active / Focus
        disabledClassNames, // Disabled
    ],
    ghost: [
        // Figma binds the ghost background to bg/body; it stays transparent so the button keeps working on any surface.
        'bg-transparent border-transparent text-accent-default', // Default
        // Hover stays white as before the semantic tokens (Figma binds bg/surface/hover); see bg/surface/ghost-hover.
        'hover:bg-surface-ghost-hover hover:text-accent-hover', // Hover
        'active:bg-surface-active active:text-accent-active focus-ring ring-accent-focus', // Active / Focus
        'aria-disabled:text-surface-disabled', // Disabled
    ],
    success: [
        'bg-success-default text-success-default border-success-default shadow-raised-success', // Default
        'hover:bg-success-hover hover:border-success-hover hover:text-success-hover hover:shadow-raised-success-strong', // Hover
        'active:bg-success-active active:border-success-active active:text-success-active focus-ring ring-success-focus', // Active / Focus
        disabledClassNames, // Disabled
    ],
    warning: [
        'bg-warning-default text-warning-default border-warning-default shadow-raised-warning', // Default
        'hover:bg-warning-hover hover:border-warning-hover hover:text-warning-hover hover:shadow-raised-warning-strong', // Hover
        'active:bg-warning-active active:border-warning-active active:text-warning-active focus-ring ring-warning-focus', // Active / Focus
        disabledClassNames, // Disabled
    ],
    critical: [
        'bg-critical-default text-critical-default border-critical-default shadow-raised-critical', // Default
        'hover:bg-critical-hover hover:border-critical-hover hover:text-critical-hover hover:shadow-raised-critical-strong', // Hover
        'active:bg-critical-active active:border-critical-active active:text-critical-active focus-ring ring-critical-focus', // Active / Focus
        disabledClassNames, // Disabled
    ],
};

const variantToIconClassNames: Record<ButtonVariant, string> = {
    primary: 'icon-accent-inverse',
    secondary: 'icon-accent-default group-hover:icon-accent-hover group-active:icon-accent-active',
    tertiary: 'icon-surface-default group-hover:icon-surface-hover group-active:icon-surface-active',
    ghost: 'icon-accent-default group-hover:icon-accent-hover group-active:icon-accent-active',
    success: 'icon-success-default group-hover:icon-success-hover group-active:icon-success-active',
    warning: 'icon-warning-default group-hover:icon-warning-hover group-active:icon-warning-active',
    critical: 'icon-critical-default group-hover:icon-critical-hover group-active:icon-critical-active',
};

const variantToSpinnerVariant: Record<ButtonVariant, SpinnerVariant> = {
    primary: 'primaryInverted',
    secondary: 'primary',
    tertiary: 'neutral',
    ghost: 'primary',
    success: 'success',
    warning: 'warning',
    critical: 'critical',
};

const responsiveSizeClassNames: ResponsiveAttributeClassMap<ButtonSize> = {
    sm: {
        default: 'h-control-sm rounded-control-sm gap-control-sm type-control-sm',
        sm: 'sm:h-control-sm sm:rounded-control-sm sm:gap-control-sm sm:type-control-sm',
        md: 'md:h-control-sm md:rounded-control-sm md:gap-control-sm md:type-control-sm',
        lg: 'lg:h-control-sm lg:rounded-control-sm lg:gap-control-sm lg:type-control-sm',
        xl: 'xl:h-control-sm xl:rounded-control-sm xl:gap-control-sm xl:type-control-sm',
        '2xl': '2xl:h-control-sm 2xl:rounded-control-sm 2xl:gap-control-sm 2xl:type-control-sm',
    },
    md: {
        default: 'h-control-md rounded-control gap-control-md type-control',
        sm: 'sm:h-control-md sm:rounded-control sm:gap-control-md sm:type-control',
        md: 'md:h-control-md md:rounded-control md:gap-control-md md:type-control',
        lg: 'lg:h-control-md lg:rounded-control lg:gap-control-md lg:type-control',
        xl: 'xl:h-control-md xl:rounded-control xl:gap-control-md xl:type-control',
        '2xl': '2xl:h-control-md 2xl:rounded-control 2xl:gap-control-md 2xl:type-control',
    },
    lg: {
        default: 'h-control-lg rounded-control gap-control-lg type-control',
        sm: 'sm:h-control-lg sm:rounded-control sm:gap-control-lg sm:type-control',
        md: 'md:h-control-lg md:rounded-control md:gap-control-lg md:type-control',
        lg: 'lg:h-control-lg lg:rounded-control lg:gap-control-lg lg:type-control',
        xl: 'xl:h-control-lg xl:rounded-control xl:gap-control-lg xl:type-control',
        '2xl': '2xl:h-control-lg 2xl:rounded-control 2xl:gap-control-lg 2xl:type-control',
    },
};

const responsiveDefaultContextClassNames: ResponsiveAttributeClassMap<ButtonSize> = {
    sm: {
        default: 'min-w-20 px-control-sm',
        sm: 'sm:min-w-20 sm:px-control-sm',
        md: 'md:min-w-20 md:px-control-sm',
        lg: 'lg:min-w-20 lg:px-control-sm',
        xl: 'xl:min-w-20 xl:px-control-sm',
        '2xl': '2xl:min-w-20 2xl:px-control-sm',
    },
    md: {
        default: 'min-w-24 px-control-md',
        sm: 'sm:min-w-24 sm:px-control-md',
        md: 'md:min-w-24 md:px-control-md',
        lg: 'lg:min-w-24 lg:px-control-md',
        xl: 'xl:min-w-24 xl:px-control-md',
        '2xl': '2xl:min-w-24 2xl:px-control-md',
    },
    lg: {
        default: 'min-w-28 px-control-lg',
        sm: 'sm:min-w-28 sm:px-control-lg',
        md: 'md:min-w-28 md:px-control-lg',
        lg: 'lg:min-w-28 lg:px-control-lg',
        xl: 'xl:min-w-28 xl:px-control-lg',
        '2xl': '2xl:min-w-28 2xl:px-control-lg',
    },
};

const responsiveOnlyIconContextClassNames: ResponsiveAttributeClassMap<ButtonSize> = {
    sm: {
        default: 'w-control-sm',
        sm: 'sm:w-control-sm',
        md: 'md:w-control-sm',
        lg: 'lg:w-control-sm',
        xl: 'xl:w-control-sm',
        '2xl': '2xl:w-control-sm',
    },
    md: {
        default: 'w-control-md',
        sm: 'sm:w-control-md',
        md: 'md:w-control-md',
        lg: 'lg:w-control-md',
        xl: 'xl:w-control-md',
        '2xl': '2xl:w-control-md',
    },
    lg: {
        default: 'w-control-lg',
        sm: 'sm:w-control-lg',
        md: 'md:w-control-lg',
        lg: 'lg:w-control-lg',
        xl: 'xl:w-control-lg',
        '2xl': '2xl:w-control-lg',
    },
};

const sizeToIconSize: Record<ButtonSize, Record<ButtonContext, IconSize>> = {
    lg: {
        default: 'md',
        onlyIcon: 'lg',
    },
    md: {
        default: 'md',
        onlyIcon: 'md',
    },
    sm: {
        default: 'sm',
        onlyIcon: 'sm',
    },
};

const sizeToSpinnerSize: Record<ButtonSize, SpinnerSize> = {
    lg: 'md',
    md: 'md',
    sm: 'sm',
};

/**
 * Usage notes:
 *
 * - `isLoading` keeps the text label rendered and only replaces `iconLeft`/`iconRight` with a spinner — the label
 *   does not disappear.
 * - In the link form (`href` set), `disabled` is not forwarded as a native attribute: it sets `aria-disabled` and
 *   calls `preventDefault()` on click, so navigation is blocked while still rendering an `<a>` (the same guard
 *   applies while `isLoading`).
 */
export const Button = forwardRef<HTMLButtonElement | HTMLAnchorElement, IButtonProps>((props, ref) => {
    const {
        variant = 'primary',
        size = 'lg',
        responsiveSize = {},
        iconRight,
        iconLeft,
        className,
        children,
        isLoading,
        disabled,
    } = props;

    const isOnlyIcon = children == null || children === '';
    const isDisabled = disabled === true || isLoading === true;
    const buttonContext = isOnlyIcon ? 'onlyIcon' : 'default';

    const commonClasses = [
        'flex flex-row items-center justify-center group', // Layout
        'border transition-state cursor-pointer', // Commons
        'active:shadow-none aria-disabled:shadow-none aria-disabled:cursor-default', // Active/Disabled states
    ];

    const variantClasses = variantToClassNames[variant].filter((classes) => {
        // Do not apply specific state classes when button is on a disabled or loading state. Even though this
        // might be done through the tailwind enabled: modifier, it won't work when the button is a link.
        if (disabled) {
            return !classes.includes('hover');
        }
        if (isLoading) {
            return !classes.includes('disabled') && !classes.includes('hover') && !classes.includes('active');
        }

        return true;
    });

    const iconClassNames = classNames(
        'transition-state group-aria-disabled:icon-surface-disabled',
        variantToIconClassNames[variant],
    );

    const sizeClassNames = responsiveUtils.generateClassNames(size, responsiveSize, responsiveSizeClassNames);
    const contextClassNames = responsiveUtils.generateClassNames(
        size,
        responsiveSize,
        isOnlyIcon ? responsiveOnlyIconContextClassNames : responsiveDefaultContextClassNames,
    );

    const classes = classNames(commonClasses, variantClasses, sizeClassNames, contextClassNames, className, {
        'cursor-progress': isLoading,
    });

    const iconSize = sizeToIconSize[size][buttonContext];
    const iconResponsiveSize = Object.keys(responsiveSize).reduce<ResponsiveAttribute<IconSize>>(
        (current, breakpoint) => ({
            ...current,
            [breakpoint]: sizeToIconSize[responsiveSize[breakpoint as Breakpoint]!][buttonContext],
        }),
        {},
    );

    const spinnerSize = sizeToSpinnerSize[size];
    const spinnerResponsiveSize = Object.keys(responsiveSize).reduce<ResponsiveAttribute<SpinnerSize>>(
        (current, breakpoint) => ({
            ...current,
            [breakpoint]: sizeToSpinnerSize[responsiveSize[breakpoint as Breakpoint]!],
        }),
        {},
    );

    const displayIconLeft = !isLoading && iconLeft != null;
    const displayIconRight = !isLoading && iconRight != null && !isOnlyIcon;

    const commonProps = { className: classes, 'aria-disabled': isDisabled };
    const commonIconProps = { size: iconSize, responsiveSize: iconResponsiveSize, className: iconClassNames };

    const buttonContent = (
        <>
            {/* A hidden zero-width space gives the leading icon the label's baseline, so a button lines up with the
            text beside it on a baseline row. */}
            {(displayIconLeft || isLoading) && (
                <span className="flex items-center">
                    <span aria-hidden={true}>{'\u200B'}</span>
                    {displayIconLeft && <Icon icon={iconLeft} {...commonIconProps} />}
                    {isLoading && (
                        <Spinner
                            responsiveSize={spinnerResponsiveSize}
                            size={spinnerSize}
                            variant={variantToSpinnerVariant[variant]}
                        />
                    )}
                </span>
            )}
            {!isOnlyIcon && <div className="px-control-label">{children}</div>}
            {displayIconRight && <Icon icon={iconRight} {...commonIconProps} />}
        </>
    );

    const handleLinkClick =
        (onClick?: (event: MouseEvent<HTMLAnchorElement>) => void) => (event: MouseEvent<HTMLAnchorElement>) => {
            if (isDisabled) {
                event.preventDefault();
            } else {
                onClick?.(event);
            }
        };

    if ('href' in props && props.href !== undefined) {
        const {
            variant: _variant,
            size: _size,
            responsiveSize: _responsiveSize,
            iconRight: _iconRight,
            iconLeft: _iconLeft,
            className: _className,
            children: _children,
            isLoading: _isLoading,
            disabled: _disabled,
            href,
            onClick,
            ...linkProps
        } = props;

        return (
            <LinkBase
                href={href}
                onClick={handleLinkClick(onClick)}
                ref={ref as Ref<HTMLAnchorElement>}
                {...commonProps}
                {...linkProps}
            >
                {buttonContent}
            </LinkBase>
        );
    }

    const {
        variant: _variant,
        size: _size,
        responsiveSize: _responsiveSize,
        iconRight: _iconRight,
        iconLeft: _iconLeft,
        className: _className,
        children: _children,
        isLoading: _isLoading,
        disabled: _disabled,
        type = 'button',
        ...buttonProps
    } = props;

    return (
        <button disabled={isDisabled} ref={ref as Ref<HTMLButtonElement>} type={type} {...commonProps} {...buttonProps}>
            {buttonContent}
        </button>
    );
});

Button.displayName = 'Button';
