import classNames from 'classnames';
import { type ComponentProps, forwardRef } from 'react';

export interface IActionFormFieldGroupProps extends ComponentProps<'div'> {}

/**
 * Groups the parts of one field of an action's form, such as a picker card and its inline error, in a box of its own
 * that lays them out as the action form's column around it does. The box can take the field's `ref`, so a failed
 * submit scrolls to the field and focuses it.
 */
export const ActionFormFieldGroup = forwardRef<
    HTMLDivElement,
    IActionFormFieldGroupProps
>((props, ref) => {
    const { className, ...otherProps } = props;

    return (
        <div
            // The column `ProposalActions.Item` renders an action's form in.
            className={classNames(
                'flex w-full flex-col items-start gap-y-section--24-32',
                className,
            )}
            ref={ref}
            {...otherProps}
        />
    );
});

ActionFormFieldGroup.displayName = 'ActionFormFieldGroup';
