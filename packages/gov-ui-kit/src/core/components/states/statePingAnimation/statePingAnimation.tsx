import classNames from 'classnames';
import type React from 'react';
import type { ComponentPropsWithoutRef } from 'react';

export type StatePingAnimationVariant = 'primary' | 'info' | 'success' | 'warning' | 'critical';

export interface IStatePingAnimationProps extends ComponentPropsWithoutRef<'span'> {
    /**
     * Variant of the ping animation
     * @default primary
     */
    variant?: StatePingAnimationVariant;
}

const variantToBgClassName: Record<StatePingAnimationVariant, string> = {
    info: 'bg-info-solid',
    primary: 'bg-accent-solid-ping',
    success: 'bg-success-solid',
    warning: 'bg-warning-solid',
    critical: 'bg-critical-solid',
};

export const StatePingAnimation: React.FC<IStatePingAnimationProps> = (props) => {
    const { className, variant = 'primary', ...otherProps } = props;

    return (
        <span
            className={classNames('relative flex size-3', className)}
            data-testid="statePingAnimation"
            {...otherProps}
        >
            <span
                className={classNames(
                    'absolute inline-flex size-full animate-ping rounded-round opacity-75',
                    variantToBgClassName[variant],
                )}
            />
            <span className={classNames('relative inline-flex size-3 rounded-round', variantToBgClassName[variant])} />
        </span>
    );
};
