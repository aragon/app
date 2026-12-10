import {
    FloatingFocusManager,
    FloatingPortal,
    type UseFloatingReturn,
} from '@floating-ui/react';
import classNames from 'classnames';
import { type ComponentProps, type CSSProperties, forwardRef } from 'react';
import { KeyboardShortcut } from '../../keyboardShortcut';
import { useTranslations } from '../../translationsProvider';
import {
    autocompleteMenuFooterHeight,
    autocompleteMenuListMaxHeight,
} from './autocompleteInputConstants';

export interface IAutocompleteInputMenuProps extends ComponentProps<'div'> {
    /**
     * Defines if the menu is open or not.
     */
    isOpen: boolean;
    /**
     * Context of the floating menu.
     */
    context: UseFloatingReturn['context'];
    /**
     * Label displayed on the menu footer.
     */
    selectItemLabel: string;
}

export const AutocompleteInputMenu = forwardRef<
    HTMLDivElement,
    IAutocompleteInputMenuProps
>((props, ref) => {
    const {
        isOpen,
        context,
        selectItemLabel,
        children,
        className,
        style,
        ...otherProps
    } = props;

    const { t } = useTranslations();

    const isBottomPlacement = context.placement === 'bottom';

    const menuClassName = classNames(
        // biome-ignore lint/plugin/noPrimitiveColors: no shadow role has the lg size
        'pointer-events-auto flex flex-col gap-related overflow-hidden border-x border-accent-active bg-surface-primary shadow-primary-lg outline-none',
        'z-[var(--guk-dropdown-container-content-z-index)]',
        {
            // biome-ignore lint/plugin/noPrimitiveSpacing: room for the key footer, whose height `autocompleteMenuFooterHeight` sets
            'rounded-b-xl border-b pt-inset-tight--fixed-4 md:pb-[var(--autocomplete-menu-footer-height)]':
                isBottomPlacement,
        },
        {
            // biome-ignore lint/plugin/noPrimitiveSpacing: room for the key footer, whose height `autocompleteMenuFooterHeight` sets
            'rounded-t-xl border-t pb-inset-tight--fixed-4 md:pt-[var(--autocomplete-menu-footer-height)]':
                !isBottomPlacement,
        },
        className,
    );

    const footerClassName = classNames(
        'absolute left-0 hidden w-full flex-row justify-between px-inset-surface-wide py-inset-surface-flat--fixed-16 type-control backdrop-blur-md md:flex',
        { 'bottom-0': isBottomPlacement },
        { 'top-0': !isBottomPlacement },
    );

    return (
        <FloatingPortal>
            {isOpen && (
                <FloatingFocusManager
                    context={context}
                    initialFocus={-1}
                    returnFocus={false}
                    visuallyHiddenDismiss={true}
                >
                    <div
                        className={menuClassName}
                        ref={ref}
                        style={
                            {
                                ...style,
                                '--autocomplete-menu-footer-height': `${autocompleteMenuFooterHeight.toString()}px`,
                            } as CSSProperties
                        }
                        {...otherProps}
                    >
                        <div
                            className="flex flex-col gap-related overflow-auto px-inset-surface-flat--fixed-12"
                            onWheel={(event) => event.stopPropagation()}
                            style={{ maxHeight: autocompleteMenuListMaxHeight }}
                        >
                            {children}
                        </div>
                        <div className={footerClassName}>
                            <div className="flex flex-row items-center gap-tight">
                                <KeyboardShortcut>↑</KeyboardShortcut>
                                <KeyboardShortcut>↓</KeyboardShortcut>
                                <p className="text-surface-secondary">
                                    {t(
                                        'app.shared.autocompleteInput.menu.select',
                                    )}
                                </p>
                            </div>
                            <div className="flex flex-row items-center gap-tight">
                                <p className="text-surface-secondary">
                                    {selectItemLabel}
                                </p>
                                <KeyboardShortcut>↵</KeyboardShortcut>
                            </div>
                        </div>
                    </div>
                </FloatingFocusManager>
            )}
        </FloatingPortal>
    );
});

AutocompleteInputMenu.displayName = 'AutocompleteInputMenu';
