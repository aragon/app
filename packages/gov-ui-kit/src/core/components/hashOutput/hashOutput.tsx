import classNames from 'classnames';
import { useContext } from 'react';
import { addressUtils } from '../../utils';
import { AddressDisplayBoundaryContext } from '../addressOutput/addressDisplayBoundary';
import { InteractiveAncestorContext } from '../addressOutput/interactiveAncestorContext';
import { ValueBox } from '../addressOutput/valueBox';
import { FullValue, PopoverLayout, PopoverTitle, ValuePopover } from '../addressOutput/valuePopover';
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

// A link to the transaction of the value: it holds `/tx/<value>`, the value being a 32-byte hash.
const isTransactionLink = (href: string | undefined, value: string) =>
    href != null && /^0x[0-9a-f]{64}$/i.test(value) && href.toLowerCase().includes(`/tx/${value.toLowerCase()}`);

/**
 * Shows a value that is not an address in its short form, with the popover of `AddressOutput`: titled "Transaction"
 * when `href` links to the transaction of the value (`/tx/<value>`), else "Value", it holds the full value and its
 * copy button. Under `AddressDisplayBoundary`, when its layout is on (it is off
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
    const title = isTransactionLink(href, value) ? copy.hashOutput.transactionTitle : copy.hashOutput.title;

    return (
        <span className={rootClassName}>
            <ValuePopover
                content={() => (
                    <PopoverLayout
                        names={<PopoverTitle isPlaceholder={true}>{title}</PopoverTitle>}
                        value={
                            <ValueBox copyLabel={copy.clipboard.copy} href={isLink ? href : undefined} value={value} />
                        }
                    />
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
