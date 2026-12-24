import classNames from 'classnames';
import { useCopy } from '../../hooks';
import { Button } from '../button';
import { useInputProps } from '../forms/hooks';
import { InputContainer } from '../forms/inputContainer';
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
 * A full value in the field of an input, its copy button and the button to its page inside the field on the right, like
 * `AddressInput`. The value is text, not an input: it reads, selects and copies as text and adds no form control. The
 * field fits the value; a narrower screen scrolls it sideways. The popover of an address or a hash ends with it; use it
 * to show a fixed address in full.
 */
export const ValueBox: React.FC<IValueBoxProps> = ({ value, copyLabel, href }) => {
    const { copy } = useGukCoreContext();
    // The classes of an input in its field, for a value that is only read.
    const { containerProps, inputProps } = useInputProps<HTMLInputElement>({});

    return (
        <InputContainer {...containerProps} disabled={true} useCustomWrapper={false}>
            {/* The whole value on one line where it fits; on a narrow screen it wraps, anywhere, as it is one long word.
            A value to read, not a control: body-sm, not the input's control role. */}
            <span
                className={classNames(
                    inputProps.className,
                    'h-auto! self-center type-body-sm wrap-anywhere whitespace-normal',
                )}
            >
                {value}
            </span>
            {/* Top-aligned to the first line when the value wraps: 7px below the field's inner edge puts the 32px buttons
            on the centre of the 20px line (1 + 7 + 16 = 1 + 2 + 12 + 10). */}
            {/* biome-ignore lint/plugin/noPrimitiveSpacing: the offset derives from the button and line heights, no role */}
            <span className="mt-[7px] mr-control-sm flex shrink-0 flex-row gap-tight self-start">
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
        </InputContainer>
    );
};
