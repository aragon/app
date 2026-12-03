import classNames from 'classnames';
import { useContext } from 'react';
import { addressUtils } from '../../utils';
import { AddressDisplayBoundaryContext } from '../addressOutput/addressDisplayBoundary';
import { InteractiveAncestorContext } from '../addressOutput/interactiveAncestorContext';
import { FullValue, PopoverTitle, PopoverValue, ValuePopover } from '../addressOutput/valuePopover';
import { useGukCoreContext } from '../gukCoreProvider';
import { Link } from '../link';

export interface IHashOutputProps {
    /**
     * The value to show, such as a transaction hash, a permission id or a 32-byte value. It is never looked up.
     */
    value: string;
    /**
     * URL the short form links to, typically a block explorer. It opens in a new tab.
     */
    href?: string;
    /**
     * Additional class names for the component root.
     */
    className?: string;
}

/**
 * Shows a value that is not an address in its short form, with the popover of `AddressOutput`: titled with the short
 * form, it holds the full value and its copy button. Under `AddressDisplayBoundary`, when its layout is on (it is off
 * for now), it shows the full value with its copy button instead.
 */
export const HashOutput: React.FC<IHashOutputProps> = (props) => {
    const { value, href, className } = props;
    const isDecisionSurface = useContext(AddressDisplayBoundaryContext);
    const hasInteractiveAncestor = useContext(InteractiveAncestorContext);
    const { copy } = useGukCoreContext();

    const rootClassName = classNames('inline-flex max-w-full min-w-0 items-center', className);

    if (isDecisionSurface) {
        return (
            <span className={rootClassName}>
                <FullValue href={href} value={value} />
            </span>
        );
    }

    const isLink = href != null && href.length > 0;
    const shortValue = addressUtils.truncateHash(value);
    const label = <span className="truncate">{shortValue}</span>;

    return (
        <span className={rootClassName}>
            <ValuePopover
                content={() => (
                    <>
                        <span className="px-inset-tight">
                            <PopoverTitle>{shortValue}</PopoverTitle>
                        </span>
                        <PopoverValue copyLabel={copy.clipboard.copy} value={value} />
                    </>
                )}
                hasInteractiveAncestor={hasInteractiveAncestor}
                isLink={isLink}
            >
                {isLink ? (
                    <Link className="min-w-0" href={href} isExternal={true}>
                        {label}
                    </Link>
                ) : (
                    label
                )}
            </ValuePopover>
        </span>
    );
};
