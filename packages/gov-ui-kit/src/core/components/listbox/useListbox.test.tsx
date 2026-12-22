import { fireEvent, render, screen } from '@testing-library/react';
import { useRef, useState } from 'react';
import { getNextListboxIndex, useListbox } from './useListbox';

describe('getNextListboxIndex', () => {
    it('moves down and up, stopping at the ends', () => {
        expect(getNextListboxIndex(-1, 'down', 3)).toBe(0);
        expect(getNextListboxIndex(0, 'down', 3)).toBe(1);
        expect(getNextListboxIndex(2, 'down', 3)).toBe(2);
        expect(getNextListboxIndex(-1, 'up', 3)).toBe(0);
        expect(getNextListboxIndex(0, 'up', 3)).toBe(0);
    });

    it('wraps around the ends with loop', () => {
        expect(getNextListboxIndex(2, 'down', 3, true)).toBe(0);
        expect(getNextListboxIndex(0, 'up', 3, true)).toBe(2);
        expect(getNextListboxIndex(-1, 'up', 3, true)).toBe(2);
    });

    it('stays on the first place of an empty list', () => {
        expect(getNextListboxIndex(-1, 'down', 0)).toBe(0);
    });
});

describe('useListbox hook', () => {
    const Field: React.FC<{
        onOpenChange?: (isOpen: boolean) => void;
        loop?: boolean;
        getItemId?: (index: number) => string;
    }> = (props) => {
        const inputRef = useRef<HTMLInputElement>(null);
        const [isOpen, setIsOpen] = useState(false);
        const [activeIndex, setActiveIndex] = useState(-1);
        const items = ['one', 'two'];
        const listbox = useListbox({
            isOpen,
            itemCount: items.length,
            activeIndex,
            onNavigate: setActiveIndex,
            onOpenChange: (open) => {
                setIsOpen(open);
                props.onOpenChange?.(open);
            },
            inputRef,
            loop: props.loop,
            getItemId: props.getItemId,
        });

        return (
            <>
                <input {...listbox.comboboxProps} onKeyDown={listbox.handleKeyDown} ref={inputRef} />
                {isOpen && (
                    <div {...listbox.listboxProps} role="listbox">
                        {items.map((item, index) => (
                            <div key={item} {...listbox.getItemProps(index)} role="option">
                                {item}
                            </div>
                        ))}
                    </div>
                )}
            </>
        );
    };

    it('opens on Arrow down and announces the active item on the field', () => {
        render(<Field />);
        const input = screen.getByRole('combobox');
        expect(input).toHaveAttribute('aria-expanded', 'false');

        fireEvent.keyDown(input, { key: 'ArrowDown' });
        expect(input).toHaveAttribute('aria-expanded', 'true');
        expect(input).toHaveAttribute('aria-controls', screen.getByRole('listbox').id);
        const [first] = screen.getAllByRole('option');
        expect(first).toHaveAttribute('aria-selected', 'true');
        expect(input).toHaveAttribute('aria-activedescendant', first?.id);
    });

    it('gives the items the ids of getItemId, and announces the active one by it', () => {
        render(<Field getItemId={(index) => `fruit-${index.toString()}`} />);
        const input = screen.getByRole('combobox');
        fireEvent.keyDown(input, { key: 'ArrowDown' });
        expect(screen.getAllByRole('option').map((option) => option.id)).toEqual(['fruit-0', 'fruit-1']);
        expect(input).toHaveAttribute('aria-activedescendant', 'fruit-0');
    });

    it('moves with the arrows, looping with loop', () => {
        render(<Field loop={true} />);
        const input = screen.getByRole('combobox');
        fireEvent.keyDown(input, { key: 'ArrowDown' });
        fireEvent.keyDown(input, { key: 'ArrowUp' });
        expect(screen.getByRole('option', { name: 'two' })).toHaveAttribute('aria-selected', 'true');
    });

    it('makes the item under the pointer active, and a press on it keeps the focus', () => {
        render(<Field />);
        fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' });
        const second = screen.getByRole('option', { name: 'two' });
        fireEvent.mouseEnter(second);
        expect(second).toHaveAttribute('aria-selected', 'true');
        expect(fireEvent.mouseDown(second)).toBe(false);
    });

    it('closes on Escape in the field, before anything around it hears the key', () => {
        const onOpenChange = jest.fn();
        const onDocumentEscape = jest.fn();
        document.addEventListener('keydown', onDocumentEscape, { capture: true });
        render(<Field onOpenChange={onOpenChange} />);
        const input = screen.getByRole('combobox');
        fireEvent.keyDown(input, { key: 'ArrowDown' });

        fireEvent.keyDown(input, { key: 'Escape' });
        expect(onOpenChange).toHaveBeenLastCalledWith(false);
        expect(onDocumentEscape).toHaveBeenCalledTimes(1);
        expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
        document.removeEventListener('keydown', onDocumentEscape, { capture: true });
    });

    it('ignores keys that compose a character', () => {
        render(<Field />);
        const input = screen.getByRole('combobox');
        fireEvent.keyDown(input, { key: 'ArrowDown', isComposing: true });
        expect(input).toHaveAttribute('aria-expanded', 'false');
    });
});
