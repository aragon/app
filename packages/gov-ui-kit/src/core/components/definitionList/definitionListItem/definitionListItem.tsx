import classNames from 'classnames';
import type { ComponentPropsWithRef } from 'react';
import { Clipboard } from '../../clipboard';
import { DefinitionListItemContent, type IDefinitionListItemContentProps } from './definitionListItemContent';

export interface IDefinitionListItemProps
    extends ComponentPropsWithRef<'div'>,
        Pick<IDefinitionListItemContentProps, 'link'> {
    /**
     * The term to be displayed in the definition list item.
     */
    term: string;
    /**
     * Renders an icon to copy the defined value on the clipboard when set. An address is shown with an
     * `<AddressOutput />` child instead, which copies it from its popover.
     */
    copyValue?: string;
    /**
     * Optional description text for the definition list item.
     */
    description?: string;
}

export const DefinitionListItem: React.FC<IDefinitionListItemProps> = (props) => {
    const { term, link, copyValue, description, className, children, ...otherProps } = props;

    const definitionContent = <DefinitionListItemContent link={link}>{children}</DefinitionListItemContent>;

    return (
        <div
            className={classNames(
                'flex flex-col gap-y-related--fixed-8 border-b border-surface-secondary py-inset-item--12-16 last:border-none md:grid md:grid-cols-[1fr_2fr] md:gap-x-group-stepped--16-24',
                className,
            )}
            {...otherProps}
        >
            <dt className="line-clamp-1 type-supporting--body-size text-surface-primary md:line-clamp-none">{term}</dt>
            <dd
                // A link in the value (`Link`, `AddressOutput`) sets the size of the value, not its own `type-supporting`.
                className={classNames(
                    'min-w-0 type-body--unstepped text-surface-secondary [&_a]:type-body--unstepped',
                    {
                        'flex flex-col gap-y-tight--2-4': description != null,
                    },
                )}
            >
                {copyValue == null ? (
                    definitionContent
                ) : (
                    <Clipboard copyValue={copyValue}>{definitionContent}</Clipboard>
                )}
                {description != null && (
                    <p className="truncate type-caption--definition-description text-surface-tertiary">{description}</p>
                )}
            </dd>
        </div>
    );
};
