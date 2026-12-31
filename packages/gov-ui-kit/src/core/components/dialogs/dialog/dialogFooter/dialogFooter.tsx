import classNames from 'classnames';
import type { ComponentPropsWithoutRef } from 'react';
import { Button, type IButtonProps } from '../../../button';

export type IDialogFooterAction = Exclude<IButtonProps, 'children' | 'variant'> & {
    /**
     * Label of the action button.
     */
    label: string;
};

export interface IDialogFooterProps extends ComponentPropsWithoutRef<'div'> {
    /**
     * Primary action of the dialog.
     */
    primaryAction?: IDialogFooterAction;
    /**
     * Secondary action of the dialog.
     */
    secondaryAction?: IDialogFooterAction;
    /**
     * Variant of the dialog footer.
     * @default default
     */
    variant?: 'default' | 'wizard';
    /**
     * Displays the primary actions with error variant when set to true.
     */
    hasError?: boolean;
    /**
     * Displays the primary action with the warning variant when set to true, for an action that needs caution. The error
     * variant comes first when both are set.
     */
    hasWarning?: boolean;
}

export const DialogFooter: React.FC<IDialogFooterProps> = (props) => {
    const {
        primaryAction,
        secondaryAction,
        variant = 'default',
        hasError,
        hasWarning,
        className,
        children,
        ...otherProps
    } = props;

    const { label: primaryLabel, ...primaryButtonProps } = primaryAction ?? {};

    const { label: secondaryLabel, ...secondaryButtonProps } = secondaryAction ?? {};

    const primaryVariant = hasError ? 'critical' : hasWarning ? 'warning' : 'primary';

    const footerClassNames = classNames(
        'flex flex-col rounded-b-surface gradient-surface-primary-to-t px-inset-dialog pt-inset-dialog--fixed-12 pb-inset-dialog backdrop-blur-md',
    );

    const actionsClassNames = classNames(
        'flex gap-group--12-16',
        { 'pt-group-stepped': children != null },
        { 'flex-col md:flex-row': variant === 'default' },
        { 'flex-row-reverse justify-between': variant === 'wizard' },
        className,
    );

    return (
        <div className={footerClassNames} {...otherProps}>
            {children}
            <div className={actionsClassNames}>
                {primaryAction && (
                    <Button size="md" {...primaryButtonProps} variant={primaryVariant}>
                        {primaryLabel}
                    </Button>
                )}
                {secondaryAction && (
                    <Button size="md" {...secondaryButtonProps} variant="tertiary">
                        {secondaryLabel}
                    </Button>
                )}
            </div>
        </div>
    );
};
