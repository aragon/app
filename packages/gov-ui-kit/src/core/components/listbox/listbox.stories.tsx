import type { Meta, StoryObj } from '@storybook/react-vite';
import classNames from 'classnames';
import { useRef, useState } from 'react';
import { KeyHint, ListboxFooter } from './listboxFooter';
import { ListboxMenu } from './listboxMenu';
import { useListbox } from './useListbox';

const fruits = ['Apple', 'Banana', 'Cherry', 'Date', 'Elderberry'];

const ListboxField: React.FC<{ canFlip?: boolean }> = ({ canFlip }) => {
    const inputRef = useRef<HTMLInputElement>(null);
    const [query, setQuery] = useState('');
    const [isOpen, setIsOpen] = useState(false);
    const [activeIndex, setActiveIndex] = useState(-1);
    const items = fruits.filter((fruit) => fruit.toLowerCase().includes(query.toLowerCase()));

    const listbox = useListbox({
        isOpen,
        itemCount: items.length,
        activeIndex,
        onNavigate: setActiveIndex,
        onOpenChange: setIsOpen,
        inputRef,
    });

    const pick = (fruit: string) => {
        setQuery(fruit);
        setIsOpen(false);
    };

    return (
        <div className="w-80 rounded-xl border border-surface-secondary">
            <input
                {...listbox.comboboxProps}
                className="w-full bg-transparent px-control-md py-inset-tight--fixed-8 type-control outline-none"
                onBlur={() => setIsOpen(false)}
                onChange={(event) => {
                    setQuery(event.target.value);
                    setActiveIndex(-1);
                    setIsOpen(true);
                }}
                onFocus={() => setIsOpen(true)}
                onKeyDown={(event) => {
                    listbox.handleKeyDown(event);
                    const item = items[activeIndex];
                    if (event.key === 'Enter' && item != null) {
                        pick(item);
                    }
                }}
                placeholder="Search a fruit"
                ref={inputRef}
                value={query}
            />
            {isOpen && (
                <ListboxMenu anchor={inputRef.current?.parentElement ?? null} canFlip={canFlip}>
                    <div
                        {...listbox.listboxProps}
                        className="flex max-h-72 flex-col overflow-auto px-inset-tight--fixed-8 py-inset-tight--fixed-4"
                        role="listbox"
                    >
                        {items.map((fruit, index) => (
                            <div
                                key={fruit}
                                {...listbox.getItemProps(index)}
                                className={classNames(
                                    'flex flex-row items-center justify-between rounded-lg px-inset-item-flat--fixed-12 py-inset-tight--fixed-8 type-control',
                                    { 'bg-surface-hover': index === activeIndex },
                                )}
                                onClick={() => pick(fruit)}
                                onKeyDown={undefined}
                                role="option"
                            >
                                {fruit}
                                {index === activeIndex && <KeyHint>↵</KeyHint>}
                            </div>
                        ))}
                    </div>
                    <ListboxFooter
                        className="pt-inset-tight--fixed-8 pb-inset-item-flat--fixed-16"
                        navigateLabel="Select"
                        pickLabel="Pick fruit"
                    />
                </ListboxMenu>
            )}
        </div>
    );
};

const meta: Meta<typeof ListboxField> = {
    title: 'Core/Listbox',
    component: ListboxField,
};

export default meta;

type Story = StoryObj<typeof ListboxField>;

/**
 * A search field with a list built from `useListbox`, `ListboxMenu`, `ListboxFooter` and `KeyHint`: the arrows move,
 * Enter picks, Escape closes, and the focus stays in the field.
 */
export const Default: Story = {};

/**
 * With `canFlip`, the menu moves above the field when there is no room below.
 */
export const CanFlip: Story = { args: { canFlip: true } };
