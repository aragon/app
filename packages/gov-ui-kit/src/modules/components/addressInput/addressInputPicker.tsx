import { autoUpdate, computePosition, size } from '@floating-ui/dom';
import classNames from 'classnames';
import { type MouseEvent, type ReactNode, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { addressUtils, Icon, IconType, revealUnsafeCharacters } from '../../../core';
import { useGukModulesContext } from '../gukModulesProvider';
import { MemberAvatar } from '../member';
import { addressPickerUtils, type IAddressPickerItem, type IAddressPickerSection } from './addressPickerUtils';

export interface IAddressInputPickerProps {
    /**
     * Id of the list, for the field that controls it.
     */
    id: string;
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
     * Called when the pointer moves over an item.
     */
    onActiveChange: (index: number) => void;
    /**
     * Called to remove a recent item from the list. Without it, recent items cannot be removed.
     */
    onRemoveRecent?: (item: IAddressPickerItem) => void;
}

/**
 * The id of an item of the list, for `aria-activedescendant`.
 */
export const getPickerItemId = (listId: string, index: number) => `${listId}-item-${index.toString()}`;

const keyHintClassName =
    'flex h-5 min-w-5 items-center justify-center rounded-md border border-surface-secondary bg-surface-primary px-inset-tight--fixed-4 type-caption text-surface-primary';

const KeyHint: React.FC<{ children: ReactNode }> = ({ children }) => (
    <span aria-hidden={true} className={keyHintClassName}>
        {children}
    </span>
);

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

// Mouse down keeps the focus in the field, so picking never blurs it first.
const keepFocus = (event: MouseEvent) => event.preventDefault();

/**
 * The list of an address field: hangs under the field, in a portal so a card that clips its content does not cut it.
 */
export const AddressInputPicker: React.FC<IAddressInputPickerProps> = (props) => {
    const { id, anchor, sections, activeIndex, query, onPick, onActiveChange, onRemoveRecent } = props;

    const { copy } = useGukModulesContext();
    const menuRef = useRef<HTMLDivElement>(null);
    const listRef = useRef<HTMLDivElement>(null);

    useLayoutEffect(() => {
        const menu = menuRef.current;

        if (anchor == null || menu == null) {
            return;
        }

        const place = () =>
            void computePosition(anchor, menu, {
                placement: 'bottom-start',
                strategy: 'fixed',
                middleware: [
                    size({
                        apply: ({ rects }) => {
                            menu.style.width = `${rects.reference.width.toString()}px`;
                        },
                    }),
                ],
            }).then(({ x, y }) => {
                menu.style.left = `${x.toString()}px`;
                menu.style.top = `${y.toString()}px`;
            });

        return autoUpdate(anchor, menu, place);
    }, [anchor]);

    // Keeps the active item in view as the keys move through the list.
    // biome-ignore lint/correctness/useExhaustiveDependencies: the active item is read from the DOM when it changes.
    useLayoutEffect(() => {
        const item = listRef.current?.querySelector('[aria-selected="true"]');
        item?.scrollIntoView?.({ block: 'nearest' });
    }, [activeIndex]);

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
                aria-selected={isActive}
                className={itemClassName}
                id={getPickerItemId(id, itemIndex)}
                key={item.key}
                onClick={() => onPick(item)}
                onKeyDown={undefined}
                onMouseEnter={() => onActiveChange(itemIndex)}
                role="option"
                tabIndex={-1}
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
                            <span
                                aria-hidden={true}
                                className={classNames(
                                    keyHintClassName,
                                    'group-hover/remove:hidden pointer-coarse:hidden',
                                )}
                            >
                                ↵
                            </span>
                            <Icon
                                // Smaller than the smallest icon size, to sit lightly in the place of the hint.
                                className="hidden size-2.5! group-hover/remove:block pointer-coarse:block"
                                icon={IconType.CLOSE}
                                size="sm"
                            />
                        </button>
                    ) : (
                        isActive && <KeyHint>↵</KeyHint>
                    )}
                </span>
            </div>
        );
    };

    const menu = (
        // biome-ignore lint/a11y/noStaticElementInteractions: the press is only kept from taking the focus.
        // biome-ignore lint/a11y/noNoninteractiveElementInteractions: the press is only kept from taking the focus.
        <div
            // biome-ignore lint/plugin/noPrimitiveColors: no shadow role has the lg size
            className="pointer-events-auto fixed z-[var(--guk-dropdown-container-content-z-index)] flex flex-col overflow-hidden rounded-b-xl border-x border-b border-accent-active bg-surface-primary shadow-primary-lg"
            // A press anywhere in the list, a header, the footer or the scrollbar, keeps the field focused and the list open.
            onMouseDown={keepFocus}
            ref={menuRef}
        >
            <div
                aria-label={copy.addressInput.pickerLabel}
                // The sides are padded per section, so the footer spans the whole width. From md the footer closes the
                // list, so no bottom padding; the scroll padding keeps a row moved to with the keyboard clear of it.
                className="flex max-h-72 flex-col gap-related overflow-auto py-inset-tight--fixed-4 md:scroll-pb-11 md:pb-0"
                id={id}
                ref={listRef}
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
                {/* Stays at the bottom over the list, which scrolls under it, blurred. Its key hints repeat what the field
                    announces, so assistive technology skips it. */}
                <div
                    aria-hidden={true}
                    className="sticky bottom-0 hidden flex-row justify-between px-inset-surface-wide pt-inset-tight--fixed-8 pb-inset-item-flat--fixed-16 type-control backdrop-blur-md gradient-surface-primary-to-t md:flex"
                >
                    <div className="flex flex-row items-center gap-tight">
                        <KeyHint>↑</KeyHint>
                        <KeyHint>↓</KeyHint>
                        <p className="text-surface-secondary">{copy.addressInput.select}</p>
                    </div>
                    <div className="flex flex-row items-center gap-tight">
                        <p className="text-surface-secondary">{copy.addressInput.selectAddress}</p>
                        <KeyHint>↵</KeyHint>
                    </div>
                </div>
            </div>
        </div>
    );

    // Inside a dialog the list mounts in the dialog itself: a click on it is then a click inside the dialog, which a
    // dialog would otherwise take as an outside click that closes it.
    const container = anchor?.closest<HTMLElement>('[role="dialog"], [role="alertdialog"]') ?? document.body;

    return createPortal(menu, container);
};
