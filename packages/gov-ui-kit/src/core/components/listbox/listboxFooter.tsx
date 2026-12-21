import classNames from 'classnames';
import type { ComponentProps } from 'react';

export interface IKeyHintProps extends ComponentProps<'span'> {}

/**
 * A key on the keyboard, such as ↵, shown as a hint. Hidden from assistive technology: the field announces what the
 * keys do.
 */
export const KeyHint: React.FC<IKeyHintProps> = (props) => {
    const { className, ...otherProps } = props;

    return (
        <span
            aria-hidden={true}
            className={classNames(
                'flex h-5 min-w-5 items-center justify-center rounded-md border border-surface-secondary bg-surface-primary px-inset-tight--fixed-4 type-caption text-surface-primary',
                className,
            )}
            {...otherProps}
        />
    );
};

export interface IListboxFooterProps extends ComponentProps<'div'> {
    /**
     * What the arrow keys do, such as "Select".
     */
    navigateLabel: string;
    /**
     * What Enter does, such as "Select address".
     */
    pickLabel: string;
}

/**
 * The key hints at the foot of a `ListboxMenu`, from md: ↑ ↓ and ↵ with what they do. Hidden from assistive technology:
 * the field announces it.
 */
export const ListboxFooter: React.FC<IListboxFooterProps> = (props) => {
    const { navigateLabel, pickLabel, className, ...otherProps } = props;

    return (
        <div
            aria-hidden={true}
            className={classNames(
                'hidden flex-row justify-between px-inset-surface-wide type-control backdrop-blur-md md:flex',
                className,
            )}
            {...otherProps}
        >
            <div className="flex flex-row items-center gap-tight">
                <KeyHint>↑</KeyHint>
                <KeyHint>↓</KeyHint>
                <p className="text-surface-secondary">{navigateLabel}</p>
            </div>
            <div className="flex flex-row items-center gap-tight">
                <p className="text-surface-secondary">{pickLabel}</p>
                <KeyHint>↵</KeyHint>
            </div>
        </div>
    );
};
