import classNames from 'classnames';
import { type AnchorHTMLAttributes, type HTMLAttributes, useId } from 'react';
import { LinkBase } from '../../link';

export type DataListItemVariant = 'primary' | 'select';

interface IDataListItemVariantProp {
    /**
     * Visual variant of the item.
     * @default 'primary'
     */
    variant?: DataListItemVariant;
}

type DivPropsWithCustomClick = Omit<HTMLAttributes<HTMLDivElement>, 'onClick'> & {
    onClick?: () => void;
};

export type IDataListItemProps = (AnchorHTMLAttributes<HTMLAnchorElement> | DivPropsWithCustomClick) &
    IDataListItemVariantProp;

export const DataListItem: React.FC<IDataListItemProps> = (props) => {
    const { className, variant = 'primary', children, ...otherProps } = props;
    const contentId = useId();

    const isLinkElement = 'href' in otherProps && otherProps.href != null && otherProps.href !== '';
    const isInteractiveElement = isLinkElement || props.onClick != null;

    const actionItemClasses = classNames(
        'w-full rounded-surface px-inset-item text-left transition-state', // Default all
        { 'border border-surface-default bg-surface-default shadow-raised': variant === 'primary' }, // Default primary
        { 'bg-transparent': variant === 'select' }, // Default select
        { 'cursor-pointer ring-accent-focus focus-ring': isInteractiveElement }, // Interactive default state
        {
            'hover:border-surface-hover hover:shadow-raised-strong active:border-surface-active-card':
                isInteractiveElement && variant === 'primary',
        }, // Interactive hover state (primary)
        {
            'hover:bg-surface-transparent-hover focus-visible:bg-surface-transparent-hover active:bg-surface-transparent-active-item':
                isInteractiveElement && variant === 'select',
        }, // Interactive hover state (select)
        { 'cursor-default focus:outline-hidden': !isInteractiveElement }, // Non-interactive default state
        className,
    );

    // The wrapper is display-contents so children lay out as direct children of the item, keeping consumer
    // flex/grid classes working. Nested interactive elements are raised above the overlay link/button, and the
    // item root isolates them so their stacking stays contained within the row instead of escaping over page chrome
    // (e.g. a sticky navigation). The hover trigger of an address is raised too, so its popover opens in a row, with the
    // pointer of the row; a click on it does not follow the row.
    const interactiveContent = (
        <div
            className="pointer-events-none contents [&_[data-address-trigger]]:pointer-events-auto [&_[data-address-trigger]]:relative [&_[data-address-trigger]]:z-10 [&_[data-address-trigger]]:cursor-pointer [&_[role=button]]:pointer-events-auto [&_[role=button]]:relative [&_[role=button]]:z-10 [&_a]:pointer-events-auto [&_a]:relative [&_a]:z-10 [&_button]:pointer-events-auto [&_button]:relative [&_button]:z-10"
            id={contentId}
        >
            {children}
        </div>
    );

    if (isLinkElement) {
        return (
            <div className={classNames(actionItemClasses, 'relative isolate')}>
                <LinkBase
                    {...(otherProps as AnchorHTMLAttributes<HTMLAnchorElement>)}
                    aria-labelledby={contentId}
                    className="absolute inset-0 z-0 cursor-pointer"
                />
                {interactiveContent}
            </div>
        );
    }

    if (isInteractiveElement) {
        const { onClick, onKeyDown, ...divProps } = otherProps as DivPropsWithCustomClick;

        const handleClick = () => {
            onClick?.();
        };

        return (
            <div className={classNames(actionItemClasses, 'relative isolate')} {...divProps}>
                <button
                    aria-labelledby={contentId}
                    className="absolute inset-0 z-0 cursor-pointer border-0 bg-transparent p-0 ring-accent-focus focus-ring"
                    onClick={handleClick}
                    onKeyDown={onKeyDown as unknown as React.KeyboardEventHandler<HTMLButtonElement>}
                    type="button"
                />
                {interactiveContent}
            </div>
        );
    }

    return (
        <div className={actionItemClasses} {...(otherProps as HTMLAttributes<HTMLDivElement>)}>
            {children}
        </div>
    );
};
