import classNames from 'classnames';
import type { ReactNode } from 'react';
import { type ILinkProps, Link } from '../../link';

export interface IDefinitionListItemContentProps {
    /**
     * Renders the item as a link with the provided properties when set.
     */
    link?: ILinkProps;
    /**
     * Children of the component.
     */
    children?: ReactNode;
}
export const DefinitionListItemContent: React.FC<IDefinitionListItemContentProps> = (props) => {
    const { link, children } = props;
    const { href, isExternal = true, className, textClassName, ...otherLinkProps } = link ?? {};

    if (href == null) {
        return children;
    }

    return (
        // Never wider than its cell, and never cut off: a long value, such as an ENS name, wraps onto more lines, so all
        // of it shows (the end of a name is what tells it from a look-alike).
        <Link
            className={classNames('max-w-full! whitespace-normal!', className)}
            href={href}
            isExternal={isExternal}
            textClassName={classNames('min-w-0 break-all whitespace-normal!', textClassName)}
            {...otherLinkProps}
        >
            {children}
        </Link>
    );
};
