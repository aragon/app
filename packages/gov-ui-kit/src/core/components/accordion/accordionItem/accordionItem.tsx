import { AccordionItem as RadixAccordionItem } from '@radix-ui/react-accordion';
import classNames from 'classnames';
import { type ComponentPropsWithRef, forwardRef } from 'react';

export interface IAccordionItemProps extends ComponentPropsWithRef<'div'> {
    /**
     * A unique value of the accordion item which can matched for default open selection from the root container.
     */
    value: string;
    /**
     * Determines whether the accordion item is disabled.
     */
    disabled?: boolean;
}

export const AccordionItem = forwardRef<HTMLDivElement, IAccordionItemProps>((props, ref) => {
    const { children, className, disabled, value, ...otherProps } = props;

    const accordionItemClasses = classNames(
        // Raised and transitioned like a primary data list item.
        'w-full overflow-hidden rounded-surface border border-surface-default bg-surface-default shadow-raised transition-state', // base
        'data-disabled:border-surface-disabled data-disabled:shadow-none', // disabled
        'data-[state=open]:border-surface-active-accordion', // open
        'hover:border-surface-hover hover:shadow-raised-strong', // hover
        'ring-accent-focus focus-ring-header active:border-surface-active', // active / focus on the header
        className,
    );

    return (
        <RadixAccordionItem
            className={accordionItemClasses}
            disabled={disabled}
            ref={ref}
            value={value}
            {...otherProps}
        >
            {children}
        </RadixAccordionItem>
    );
});

AccordionItem.displayName = 'AccordionItem';
