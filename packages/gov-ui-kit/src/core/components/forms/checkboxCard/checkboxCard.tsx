import * as RadixCheckbox from '@radix-ui/react-checkbox';
import classNames from 'classnames';
import { type ComponentProps, forwardRef, type ReactNode } from 'react';
import { useRandomId } from '../../../hooks';
import { Avatar } from '../../avatars';
import { Icon, IconType } from '../../icon';
import { type ITagProps, Tag } from '../../tag';
import type { CheckboxState } from '../checkbox/checkbox';

export interface ICheckboxCardProps extends ComponentProps<'button'> {
    /**
     * Avatar of the checkbox card.
     */
    avatar?: string;
    /**
     * Label of the checkbox.
     */
    label: string;
    /**
     * Description of the checkbox.
     */
    description?: string;
    /**
     * Optional tag for the checkbox.
     */
    tag?: ITagProps;
    /**
     * The checked state of the checkbox.
     */
    checked?: CheckboxState;
    /**
     * Callback when the checked state changes.
     */
    onCheckedChange?: (checked: CheckboxState) => void;
    /**
     * Indicates if the checkbox is disabled.
     */
    disabled?: boolean;
    /**
     * Id of the checkbox.
     */
    id?: string;
    /**
     * Additional children to render when the checkbox is checked.
     */
    children?: ReactNode;
}

/**
 * Usage notes:
 *
 * - `CheckboxCard` is independently controlled with tri-state `checked`/`onCheckedChange`; it uses a checkbox root
 *   directly and does not require a group.
 * - `children` render only when the card is checked, not when it is `'indeterminate'`.
 */
export const CheckboxCard = forwardRef<HTMLButtonElement, ICheckboxCardProps>((props, ref) => {
    const {
        id,
        avatar,
        label,
        description,
        tag,
        className,
        checked,
        onCheckedChange,
        disabled,
        children,
        ...otherProps
    } = props;

    const randomId = useRandomId(id);
    const labelId = `${randomId}-label`;

    const containerClasses = classNames(
        'group flex min-w-0 cursor-pointer flex-col gap-group--12-16 outline-hidden transition-state', // Layout
        'rounded-surface border bg-surface-default px-inset-item py-control-item--12-16 ring-accent-focus focus-ring', // Style
        'border-surface-selected shadow-raised-accent-strong hover:shadow-overlay-accent', // Checked/indeterminate & hover
        'data-[state=unchecked]:enabled:border-surface-default data-[state=unchecked]:enabled:shadow-raised', // Unchecked
        'data-[state=unchecked]:enabled:hover:shadow-raised-strong', // Unchecked hover
        'disabled:cursor-default disabled:border-surface-disabled-card disabled:bg-surface-disabled disabled:shadow-none', // Checked/indeterminate & disabled
        'disabled:data-[state=unchecked]:border-surface-disabled', // Disabled & unchecked
        className,
    );

    const labelClasses = classNames(
        'max-w-full cursor-pointer truncate type-label-option--card text-surface-primary group-data-[state=unchecked]:text-surface-primary',
        'group-data-disabled:cursor-default group-data-[state=unchecked]:group-data-disabled:text-surface-disabled',
    );

    return (
        <RadixCheckbox.Root
            aria-labelledby={labelId}
            checked={checked}
            className={containerClasses}
            disabled={disabled}
            id={randomId}
            onCheckedChange={onCheckedChange}
            ref={ref}
            {...otherProps}
        >
            <div className={classNames('flex w-full min-w-0 flex-row gap-related', { 'items-center': !description })}>
                {avatar && <Avatar responsiveSize={{ md: 'md' }} size="sm" src={avatar} />}
                <div className="flex min-w-0 flex-1 flex-col items-start gap-tight--2-4">
                    <p className={labelClasses} id={randomId}>
                        {label}
                    </p>
                    {description && (
                        <p className="max-w-full truncate type-supporting--compact-meta text-surface-secondary group-data-disabled:text-surface-disabled">
                            {description}
                        </p>
                    )}
                </div>
                {tag && <Tag {...tag} className={classNames(tag.className, { 'self-start': description })} />}
                <Icon
                    className={classNames(
                        // biome-ignore lint/plugin/noPrimitiveSpacing: the indicator aligns with the first text line
                        'mt-0.5 hidden icon-surface-primary group-data-disabled:icon-surface-disabled group-data-[state=unchecked]:block md:mt-1',
                        { 'self-start': description },
                    )}
                    icon={IconType.CHECKBOX}
                    size="md"
                />
                <RadixCheckbox.Indicator
                    className={classNames(
                        // biome-ignore lint/plugin/noPrimitiveSpacing: the indicator aligns with the first text line
                        'mt-0.5 icon-accent-selected group-data-disabled:icon-surface-default-card md:mt-1',
                        {
                            'self-start': description,
                        },
                    )}
                >
                    <Icon
                        className="hidden group-data-[state=checked]:block"
                        icon={IconType.CHECKBOX_SELECTED}
                        size="md"
                    />
                    <Icon
                        className="hidden group-data-[state=indeterminate]:block"
                        icon={IconType.CHECKBOX_INDETERMINATE}
                        size="md"
                    />
                </RadixCheckbox.Indicator>
            </div>
            {children && <div className="hidden w-full group-data-[state=checked]:block">{children}</div>}
        </RadixCheckbox.Root>
    );
});

CheckboxCard.displayName = 'CheckboxCard';
