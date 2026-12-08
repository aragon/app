import { useCopy } from '../../hooks';
import { Button } from '../button';
import { useGukCoreContext } from '../gukCoreProvider';
import { IconType } from '../icon';

const CopyButton: React.FC<{ value: string; label: string }> = ({ value, label }) => {
    const { isCopied, handleCopy } = useCopy();
    const { copy } = useGukCoreContext();
    const shownLabel = isCopied ? copy.addressOutput.copied : label;

    return (
        <Button
            aria-label={shownLabel}
            className="shrink-0"
            iconLeft={isCopied ? IconType.CHECKMARK : IconType.COPY}
            onClick={() => void handleCopy(value)}
            size="sm"
            title={shownLabel}
            variant="tertiary"
        />
    );
};

export interface IValueBoxProps {
    /**
     * The full value: an address or a hash, shown as it is.
     */
    value: string;
    /**
     * Accessible name of the copy button, such as "Copy address".
     */
    copyLabel: string;
    /**
     * Page of the value, such as its block explorer page: a button after the copy button opens it in a new tab. No button
     * without it.
     */
    href?: string;
}

/**
 * A full value on one line, as plain text, in 12px on a grey box, then its copy button and the button to its page. It
 * never wraps; a narrower screen scrolls it sideways. The popover of an address or a hash ends with it; use it to show
 * a fixed address in full.
 */
export const ValueBox: React.FC<IValueBoxProps> = ({ value, copyLabel, href }) => {
    const { copy } = useGukCoreContext();

    return (
        <span className="flex items-center gap-tight--fixed-8">
            <span
                // biome-ignore lint/plugin/noPrimitiveTypography: 12px at every width, added with the address book after the migration; no role assigned yet
                className="min-w-0 flex-1 overflow-x-auto rounded-lg bg-surface-secondary px-related--fixed-10 py-inset-tight--fixed-8 font-mono text-xs leading-normal whitespace-nowrap text-surface-secondary"
            >
                {value}
            </span>
            <CopyButton label={copyLabel} value={value} />
            {href != null && (
                <Button
                    aria-label={copy.addressOutput.openInExplorer}
                    className="shrink-0"
                    href={href}
                    iconLeft={IconType.LINK_EXTERNAL}
                    rel="noopener noreferrer"
                    size="sm"
                    target="_blank"
                    title={href}
                    variant="tertiary"
                />
            )}
        </span>
    );
};
