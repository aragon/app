import {
    type IListboxMenuProps,
    ListboxFooter,
    ListboxMenu,
    type ListboxMenuPlacement,
} from '@aragon/gov-ui-kit';
import classNames from 'classnames';
import type { ComponentProps, CSSProperties, ReactNode } from 'react';
import { useTranslations } from '../../translationsProvider';
import {
    autocompleteMenuFooterHeight,
    autocompleteMenuListMaxHeight,
} from './autocompleteInputConstants';

export interface IAutocompleteInputMenuProps
    extends Pick<IListboxMenuProps, 'anchor' | 'onPlacementChange'> {
    /**
     * Where the menu is, above or below the input.
     */
    placement: ListboxMenuPlacement;
    /**
     * Keeps the menu under the input, never flipped above it, fitted to the space left with a minimum height.
     */
    keepMenuBelow: boolean;
    /**
     * Props of the listbox, from `useListbox`.
     */
    listboxProps: ComponentProps<'div'>;
    /**
     * Label displayed on the menu footer.
     */
    selectItemLabel: string;
    /**
     * Groups and items of the menu.
     */
    children?: ReactNode;
}

// Height a menu kept below its input keeps at least, so a few items still show when the input is near the edge.
const minMenuHeight = 128;

export const AutocompleteInputMenu: React.FC<IAutocompleteInputMenuProps> = (
    props,
) => {
    const {
        anchor,
        placement,
        onPlacementChange,
        keepMenuBelow,
        listboxProps,
        selectItemLabel,
        children,
    } = props;

    const { t } = useTranslations();

    const isBottomPlacement = placement === 'bottom';

    const menuClassName = classNames('gap-related outline-none', {
        // biome-ignore lint/plugin/noPrimitiveSpacing: room for the key footer, whose height `autocompleteMenuFooterHeight` sets
        'pt-inset-tight--fixed-4 md:pb-[var(--autocomplete-menu-footer-height)]':
            isBottomPlacement,
        // biome-ignore lint/plugin/noPrimitiveSpacing: room for the key footer, whose height `autocompleteMenuFooterHeight` sets
        'pb-inset-tight--fixed-4 md:pt-[var(--autocomplete-menu-footer-height)]':
            !isBottomPlacement,
    });

    const footerClassName = classNames(
        'absolute left-0 w-full py-inset-surface-flat--fixed-16',
        { 'bottom-0': isBottomPlacement },
        { 'top-0': !isBottomPlacement },
    );

    return (
        <ListboxMenu
            anchor={anchor}
            canFlip={!keepMenuBelow}
            className={menuClassName}
            minHeight={keepMenuBelow ? minMenuHeight : undefined}
            onPlacementChange={onPlacementChange}
            style={
                {
                    '--autocomplete-menu-footer-height': `${autocompleteMenuFooterHeight.toString()}px`,
                } as CSSProperties
            }
        >
            <div
                {...listboxProps}
                className="flex flex-col gap-related overflow-auto px-inset-surface-flat--fixed-12"
                onWheel={(event) => event.stopPropagation()}
                role="listbox"
                style={{ maxHeight: autocompleteMenuListMaxHeight }}
            >
                {children}
            </div>
            <ListboxFooter
                className={footerClassName}
                navigateLabel={t('app.shared.autocompleteInput.menu.select')}
                pickLabel={selectItemLabel}
            />
        </ListboxMenu>
    );
};
