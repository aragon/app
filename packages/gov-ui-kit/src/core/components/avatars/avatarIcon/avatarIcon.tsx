import classNames from 'classnames';
import type React from 'react';

import type { HTMLAttributes } from 'react';
import type { ResponsiveAttribute, ResponsiveAttributeClassMap } from '../../../types';
import { responsiveUtils } from '../../../utils';
import { Icon, type IconType } from '../../icon';

export type AvatarIconSize = 'sm' | 'md' | 'lg';
export type AvatarIconVariant = 'neutral' | 'primary' | 'info' | 'success' | 'warning' | 'critical';

export interface IAvatarIconProps extends HTMLAttributes<HTMLSpanElement> {
    /**
     * The icon type.
     */
    icon: IconType;
    /**
     * Responsive size attribute for the avatar.
     */
    responsiveSize?: ResponsiveAttribute<AvatarIconSize>;
    /**
     * The size of the avatar icon.
     * @default sm
     */
    size?: AvatarIconSize;
    /**
     * The variant of the avatar.
     * @default neutral
     */
    variant?: AvatarIconVariant;
    /**
     * Renders the icon on a white background. This property overrides the variant default background.
     */
    backgroundWhite?: boolean;
}

const avatarVariantToIconClassNames: Record<AvatarIconVariant, string> = {
    neutral: 'icon-surface-primary',
    primary: 'icon-accent-primary',
    critical: 'icon-critical-primary-avatar',
    info: 'icon-info-primary-avatar',
    success: 'icon-success-primary-avatar',
    warning: 'icon-warning-primary-avatar',
};

const avatarVariantToContainerClassNames: Record<AvatarIconVariant | 'white', string> = {
    neutral: 'bg-surface-secondary',
    primary: 'bg-accent-subtle',
    critical: 'bg-critical-subtle',
    info: 'bg-info-subtle',
    success: 'bg-success-subtle',
    warning: 'bg-warning-subtle',
    white: 'bg-surface-primary',
};

const responsiveSizeClasses: ResponsiveAttributeClassMap<AvatarIconSize> = {
    sm: {
        default: 'size-6',
        sm: 'sm:size-6',
        md: 'md:size-6',
        lg: 'lg:size-6',
        xl: 'xl:size-6',
        '2xl': '2xl:size-6',
    },
    md: {
        default: 'size-8',
        sm: 'sm:size-8',
        md: 'md:size-8',
        lg: 'lg:size-8',
        xl: 'xl:size-8',
        '2xl': '2xl:size-8',
    },
    lg: {
        default: 'size-10',
        sm: 'sm:size-10',
        md: 'md:size-10',
        lg: 'lg:size-10',
        xl: 'xl:size-10',
        '2xl': '2xl:size-10',
    },
};

export const AvatarIcon: React.FC<IAvatarIconProps> = (props) => {
    const { className, icon, variant = 'neutral', size = 'sm', responsiveSize, backgroundWhite, ...rest } = props;

    const containerClasses = classNames(
        'inline-flex shrink-0 items-center justify-center rounded-round',
        avatarVariantToContainerClassNames[backgroundWhite ? 'white' : variant],
        responsiveUtils.generateClassNames(size, responsiveSize, responsiveSizeClasses),
        className,
    );

    const iconClasses = classNames(avatarVariantToIconClassNames[variant]);

    return (
        <span className={containerClasses} {...rest}>
            <Icon className={iconClasses} icon={icon} responsiveSize={responsiveSize} size={size} />
        </span>
    );
};
