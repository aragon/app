import classNames from 'classnames';
import type { ComponentProps } from 'react';
import { AragonLogoIcon } from './aragonLogoIcon';
import { AragonLogoWithText } from './aragonLogoWithText';

export type LogoVariant = 'primary' | 'white' | 'inherit';
export type LogoSize = 'xs' | 'sm' | 'md' | 'lg';

export interface IAragonLogoProps extends ComponentProps<'div'> {
    /**
     * Logo color variant, `inherit` taking the text colour of its parent.
     * @default 'primary'
     */
    variant?: LogoVariant;
    /**
     * Classes of the eagle of the full logo, to colour it apart from the wordmark.
     */
    eagleClassName?: string;
    /**
     * Logo size
     * @default 'md'
     */
    size?: LogoSize;
    /**
     * Only the icon will be displayed regardless of breakpoint.
     */
    iconOnly?: boolean;
    /**
     * Only the icon will be displayed on mobile devices, full logo otherwise.
     */
    responsiveIconOnly?: boolean;
}

const logoVariantClassNames: Record<LogoVariant, string | undefined> = {
    primary: 'icon-brand-primary',
    white: 'icon-accent-inverse',
    inherit: undefined,
};

const logoSizeClassNames: Record<LogoSize, string> = {
    xs: 'h-4',
    sm: 'h-6',
    md: 'h-8',
    lg: 'h-10',
};

export const AragonLogo: React.FC<IAragonLogoProps> = (props) => {
    const {
        variant = 'primary',
        size = 'md',
        iconOnly,
        eagleClassName,
        className,
        responsiveIconOnly,
        ...otherProps
    } = props;

    const containerClasses = classNames(
        logoVariantClassNames[variant],
        logoSizeClassNames[size],
        className,
    );

    if (!responsiveIconOnly) {
        return (
            <div className={containerClasses} {...otherProps}>
                {iconOnly ? (
                    <AragonLogoIcon />
                ) : (
                    <AragonLogoWithText eagleClassName={eagleClassName} />
                )}
            </div>
        );
    }

    return (
        <div className={containerClasses} {...otherProps}>
            {/* Show icon only on mobile, hide on larger screens */}
            <div className="block h-full w-auto md:hidden">
                <AragonLogoIcon />
            </div>
            {/* Hide on mobile, show on larger screens */}
            <div className="hidden h-full w-auto md:block">
                <AragonLogoWithText eagleClassName={eagleClassName} />
            </div>
        </div>
    );
};
