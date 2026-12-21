import classNames from 'classnames';
import {
    addressUtils,
    Icon,
    IconType,
    KeyHint,
    ListboxFooter,
    ListboxMenu,
    revealUnsafeCharacters,
    type useListbox,
} from '../../../core';
import { useGukModulesContext } from '../gukModulesProvider';
import { MemberAvatar } from '../member';
import { addressPickerUtils, type IAddressPickerItem, type IAddressPickerSection } from './addressPickerUtils';

export interface IAddressInputPickerProps {
    /**
     * The listbox the field controls: its props and the props of its items.
     */
    listbox: Pick<ReturnType<typeof useListbox>, 'listboxProps' | 'getItemProps'>;
    /**
     * The bordered box of the field: the list hangs under it, as wide.
     */
    anchor: HTMLElement | null;
    /**
     * Sections of the list.
     */
    sections: IAddressPickerSection[];
    /**
     * Index of the active item in the whole list, -1 for none.
     */
    activeIndex: number;
    /**
     * Text typed in the field, highlighted in the items.
     */
    query: string;
    /**
     * Called when an item is picked.
     */
    onPick: (item: IAddressPickerItem) => void;
    /**
     * Called to remove a recent item from the list. Without it, recent items cannot be removed.
     */
    onRemoveRecent?: (item: IAddressPickerItem) => void;
}

const Highlighted: React.FC<{ text: string; search: string }> = ({ text, search }) =>
    addressPickerUtils.splitHit(text, search).map((part, index) =>
        part.isHit ? (
            // biome-ignore lint/suspicious/noArrayIndexKey: the parts of one text never move.
            <mark className="bg-transparent type-strong text-surface-primary" key={index}>
                {part.text}
            </mark>
        ) : (
            // biome-ignore lint/suspicious/noArrayIndexKey: the parts of one text never move.
            <span key={index}>{part.text}</span>
        ),
    );

/**
 * The list of an address field: hangs under the field, in a portal so a card that clips its content does not cut it.
 */
export const AddressInputPicker: React.FC<IAddressInputPickerProps> = (props) => {
    const { listbox, anchor, sections, activeIndex, query, onPick, onRemoveRecent } = props;

    const { copy } = useGukModulesContext();
    const hex = addressPickerUtils.getHexQuery(query);
    const text = query.trim();
    const isEmpty = sections.length === 0;

    let index = -1;
    const renderItem = (item: IAddressPickerItem) => {
        index += 1;
        const itemIndex = index;
        const isActive = itemIndex === activeIndex;
        const itemClassName = classNames(
            'flex flex-row items-center justify-between gap-group rounded-lg px-inset-item-flat--fixed-12 py-inset-tight--fixed-8 hover:cursor-pointer',
            { 'bg-surface-hover text-surface-hover-label': isActive, 'text-surface-default': !isActive },
        );

        const shortAddress = addressUtils.truncateAddress(item.address);

        const content =
            item.kind === 'add' ? (
                <span className="flex min-w-0 flex-row items-center gap-group">
                    <Icon icon={IconType.PLUS} size="md" />
                    <span className="type-control--tall-line">{copy.addressInput.addAddress}</span>
                </span>
            ) : (
                <span className="flex min-w-0 flex-row items-center gap-group">
                    <MemberAvatar address={item.address} size="sm" />
                    <span className="truncate type-control--tall-line">
                        {item.name == null ? (
                            <Highlighted search={hex} text={shortAddress} />
                        ) : (
                            <Highlighted search={text} text={item.name} />
                        )}
                    </span>
                </span>
            );

        return (
            <div
                {...listbox.getItemProps(itemIndex)}
                className={itemClassName}
                key={item.key}
                onClick={() => onPick(item)}
                onKeyDown={undefined}
                role="option"
            >
                {content}
                <span className="flex shrink-0 items-center gap-related--fixed-8">
                    {item.kind !== 'add' && (
                        <span className="type-supporting text-surface-secondary">
                            <Highlighted search={hex} text={shortAddress} />
                        </span>
                    )}
                    {item.kind === 'recent' && onRemoveRecent != null ? (
                        // The Enter hint of a recent row turns into its remove button under the pointer. A touch
                        // screen, which has no hover and no Enter, shows the remove button on every recent row.
                        <button
                            aria-label={copy.addressInput.removeRecent}
                            className={classNames(
                                // The pointer turns it into × a little before it reaches the hint.
                                'group/remove relative flex h-5 min-w-5 cursor-pointer items-center justify-center rounded-md text-surface-secondary ring-accent-focus focus-ring before:absolute before:-inset-2 hover:text-surface-primary',
                                { 'pointer-fine:invisible': !isActive },
                            )}
                            onClick={(event) => {
                                event.stopPropagation();
                                onRemoveRecent(item);
                            }}
                            type="button"
                        >
                            <KeyHint className="group-hover/remove:hidden pointer-coarse:hidden">↵</KeyHint>
                            <Icon
                                // Smaller than the smallest icon size, to sit lightly in the place of the hint.
                                className="hidden size-2.5! group-hover/remove:block pointer-coarse:block"
                                icon={IconType.CLOSE}
                                size="sm"
                            />
                        </button>
                    ) : (
                        // On every row, shown on the active one only: its room stays, so the address never moves and
                        // lines up with the recent rows, whose remove button holds the same room.
                        <KeyHint className={classNames({ invisible: !isActive })}>↵</KeyHint>
                    )}
                </span>
            </div>
        );
    };

    return (
        <ListboxMenu anchor={anchor}>
            <div
                {...listbox.listboxProps}
                aria-label={copy.addressInput.pickerLabel}
                // The sides are padded per section, so the footer spans the whole width. From md the footer closes the
                // list, so no bottom padding; the scroll padding keeps a row moved to with the keyboard clear of it.
                className="flex max-h-72 flex-col gap-related overflow-auto py-inset-tight--fixed-4 md:scroll-pb-11 md:pb-0"
                role="listbox"
            >
                {isEmpty && (
                    <p className="mx-inset-tight--fixed-8 px-inset-item-flat--fixed-12 py-inset-tight--fixed-8 type-supporting text-surface-secondary">
                        {copy.addressInput.empty}
                    </p>
                )}
                {sections.map((section) => (
                    // biome-ignore lint/a11y/useSemanticElements: a group of options inside a listbox.
                    <div
                        aria-label={section.label == null ? undefined : revealUnsafeCharacters(section.label)}
                        className="flex flex-col px-inset-tight--fixed-8"
                        key={section.id}
                        role="group"
                    >
                        {section.label != null && (
                            <div className="flex flex-row items-center gap-related px-inset-item-flat--fixed-12 py-inset-tight--fixed-8">
                                <p className="shrink-0 type-supporting text-surface-primary">
                                    {revealUnsafeCharacters(section.label)}
                                </p>
                                <hr className="h-px w-full border-surface-secondary" />
                                {section.info != null && (
                                    <>
                                        <p className="shrink-0 type-supporting--compact-meta text-surface-secondary">
                                            {section.info}
                                        </p>
                                        <hr className="h-px w-5 shrink-0 border-surface-secondary" />
                                    </>
                                )}
                            </div>
                        )}
                        {section.items.map(renderItem)}
                    </div>
                ))}
                {/* Stays at the bottom over the list, which scrolls under it, blurred. */}
                <ListboxFooter
                    className="sticky bottom-0 gradient-surface-primary-to-t pt-inset-tight--fixed-8 pb-inset-item-flat--fixed-16"
                    navigateLabel={copy.addressInput.select}
                    pickLabel={copy.addressInput.selectAddress}
                />
            </div>
        </ListboxMenu>
    );
};
