import classNames from 'classnames';
import type React from 'react';
import type { HTMLAttributes } from 'react';
import { Icon } from '../../icon';
import { type AlertVariant, alertVariantToIconType } from '../alertUtils';

export interface IAlertInlineProps extends HTMLAttributes<HTMLDivElement> {
    /**
     * Alert text content.
     */
    message: string;
    /**
     * Defines the variant of the alert.
     * @default info
     */
    variant?: AlertVariant;
}

const variantToIconClassNames: Record<AlertVariant, string> = {
    critical: 'icon-critical-primary',
    info: 'icon-info-primary',
    success: 'icon-success-primary',
    warning: 'icon-warning-primary',
};

const variantToTextClassNames: Record<AlertVariant, string> = {
    critical: 'text-critical-primary',
    info: 'text-info-primary',
    success: 'text-success-primary',
    warning: 'text-warning-primary',
};

export const AlertInline: React.FC<IAlertInlineProps> = (props) => {
    const { className, message, variant = 'info', ...rest } = props;

    return (
        <div
            className={classNames(
                'inline-flex items-start gap-x-tight--fixed-8 rounded-md type-supporting--inline-alert',
                className,
            )}
            data-variant={variant}
            role="alert"
            {...rest}
        >
            {/* One line box high (the zero-width space sets it), so the icon is centred on the first line of the
                message: on the line itself when the message fits on one, on its first line when it wraps. */}
            <span aria-hidden="true" className="flex shrink-0 items-center">
                {'\u200B'}
                <Icon
                    className={variantToIconClassNames[variant]}
                    icon={alertVariantToIconType[variant]}
                    responsiveSize={{ md: 'md' }}
                    size="sm"
                />
            </span>
            <p className={variantToTextClassNames[variant]}>{message}</p>
        </div>
    );
};
