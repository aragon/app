import { IconType } from '@aragon/gov-ui-kit';
import { fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { AutocompleteInput } from './autocompleteInput';
import type { IAutocompleteInputProps } from './autocompleteInput.api';

describe('<AutocompleteInput /> component', () => {
    const createTestComponent = (props?: Partial<IAutocompleteInputProps>) => {
        const completeProps: IAutocompleteInputProps = {
            items: [],
            selectItemLabel: 'select',
            ...props,
        };

        return <AutocompleteInput {...completeProps} />;
    };

    it('renders a text input', () => {
        const placeholder = 'test';
        render(createTestComponent({ placeholder }));
        expect(screen.getByRole('combobox')).toBeInTheDocument();
        expect(screen.getByPlaceholderText(placeholder)).toBeInTheDocument();
    });

    it('renders the autocomplete items when input is focused', async () => {
        const items = [
            { id: '0', name: 'item-0', icon: IconType.APP_ASSETS },
            { id: '1', name: 'item-1', icon: IconType.APP_ASSETS },
        ];
        render(createTestComponent({ items }));
        expect(screen.queryByText(items[0].name)).not.toBeInTheDocument();
        await userEvent.click(screen.getByRole('combobox'));
        expect(screen.getByRole('listbox')).toBeInTheDocument();
        expect(screen.getByText(items[0].name)).toBeInTheDocument();
        expect(screen.getByText(items[1].name)).toBeInTheDocument();
    });

    it('keeps the focus in the input on a press on the menu outside its items, so Enter still selects', async () => {
        const onChange = jest.fn();
        const items = [{ id: '0', name: 'item-0', icon: IconType.APP_ASSETS }];
        render(
            createTestComponent({
                items,
                onChange,
                keepOpenOnSelect: true,
                activateFirstMatch: true,
            }),
        );
        const input = screen.getByRole('combobox');
        await userEvent.click(input);

        // The menu itself, e.g. its scrollbar: the browser would move the focus there.
        expect(fireEvent.mouseDown(screen.getByRole('listbox'))).toBe(false);
        expect(input).toHaveFocus();

        await userEvent.keyboard('{Enter}');
        expect(onChange).toHaveBeenCalledWith('0', '');
    });

    it('closes the items menu on item selected', async () => {
        const items = [{ id: '0', name: 'item-0', icon: IconType.APP_ASSETS }];
        render(createTestComponent({ items }));
        await userEvent.click(screen.getByRole('combobox'));
        await userEvent.click(screen.getByRole('option'));
        expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    });

    it('correctly render grouped items', async () => {
        const items = [
            {
                id: '0',
                name: 'item-0-group-0',
                icon: IconType.APP_ASSETS,
                groupId: 'group-0',
            },
            {
                id: '2',
                name: 'item-2-group-1',
                icon: IconType.APP_ASSETS,
                groupId: 'group-1',
            },
            { id: '5', name: 'item-5', icon: IconType.APP_ASSETS },
            {
                id: '1',
                name: 'item-1-group-0',
                icon: IconType.APP_ASSETS,
                groupId: 'group-0',
            },
            {
                id: '3',
                name: 'item-3-group-1',
                icon: IconType.APP_ASSETS,
                groupId: 'group-1',
            },
            { id: '4', name: 'item-4', icon: IconType.APP_ASSETS },
        ];
        const groups = [
            { id: 'group-0', name: 'group-0', address: '0x0' },
            { id: 'group-1', name: 'group-1', address: '0x1' },
        ];
        render(createTestComponent({ items, groups }));
        await userEvent.click(screen.getByRole('combobox'));
        const renderedItems = screen.getAllByRole('option');

        // Ungrouped items first
        expect(renderedItems[0].id).toEqual('5');
        expect(renderedItems[1].id).toEqual('4');

        // Group 0 items
        expect(screen.getByText(groups[0].name)).toBeInTheDocument();
        expect(renderedItems[2].id).toEqual('0');
        expect(renderedItems[3].id).toEqual('1');

        // Group 1 items
        expect(screen.getByText(groups[1].name)).toBeInTheDocument();
        expect(renderedItems[4].id).toEqual('2');
        expect(renderedItems[5].id).toEqual('3');
    });

    it('filters the items based on the item name, groupName, groupInfo and group index data on search input value change', async () => {
        const items = [
            {
                id: '0',
                name: 'item-0',
                icon: IconType.APP_ASSETS,
                groupId: 'g-0',
            },
            {
                id: '1',
                name: 'item-1',
                icon: IconType.APP_ASSETS,
                groupId: 'g-0',
            },
            {
                id: '2',
                name: 'item-2',
                icon: IconType.APP_ASSETS,
                groupId: 'g-1',
            },
            {
                id: '3',
                name: 'item-3',
                icon: IconType.APP_ASSETS,
                groupId: 'g-2',
            },
        ];
        const groups = [
            {
                id: 'g-0',
                name: 'group-0',
                address: '0xa000000000000000000000000000000000000000',
                indexData: ['index-0-0', 'index-0-1'],
            },
            {
                id: 'g-1',
                name: 'group-1',
                address: '0xb000000000000000000000000000000000000000',
                indexData: ['index-1-0'],
            },
            {
                id: 'g-2',
                name: 'group-2',
                address: '0xc000000000000000000000000000000000000000',
            },
        ];

        render(createTestComponent({ items, groups }));
        const inputElement = screen.getByRole('combobox');

        await userEvent.click(inputElement);

        await userEvent.type(inputElement, 'item-0');
        expect(screen.getAllByRole('option').length).toEqual(1);

        await userEvent.type(inputElement, 'item-9');
        expect(screen.queryAllByRole('option').length).toEqual(0);

        await userEvent.clear(inputElement);
        await userEvent.type(inputElement, 'item');
        expect(screen.getAllByRole('option').length).toEqual(4);

        await userEvent.clear(inputElement);
        await userEvent.type(inputElement, 'group-0');
        expect(screen.getAllByRole('option').length).toEqual(2);

        await userEvent.clear(inputElement);
        await userEvent.type(inputElement, 'index-1-0');
        expect(screen.getAllByRole('option').length).toEqual(1);

        await userEvent.clear(inputElement);
        await userEvent.type(inputElement, '0xc000');
        expect(screen.getAllByRole('option').length).toEqual(1);

        await userEvent.clear(inputElement);
        expect(screen.getAllByRole('option').length).toEqual(4);
    });

    it('triggers the onOpenChange callback on open menu change', async () => {
        const onOpenChange = jest.fn();
        render(createTestComponent({ onOpenChange }));
        await userEvent.click(screen.getByRole('combobox'));
        expect(onOpenChange).toHaveBeenCalledWith(true);
    });

    it('closes the menu and triggers the onChange callback with the selected item-id and input value on option click', async () => {
        const onOpenChange = jest.fn();
        const onChange = jest.fn();
        const searchValue = 'item';
        const items = [
            { id: '0', name: 'item-0', icon: IconType.APP_ASSETS },
            { id: '1', name: 'item-1', icon: IconType.APP_ASSETS },
        ];
        render(createTestComponent({ items, onOpenChange, onChange }));
        await userEvent.type(screen.getByRole('combobox'), searchValue);
        const options = screen.getAllByRole('option');
        await userEvent.click(options[1]);
        expect(onOpenChange).toHaveBeenCalledWith(false);
        expect(onChange).toHaveBeenCalledWith(items[1].id, searchValue);
    });

    it('clears the input value on item selected', async () => {
        const searchValue = 'item';
        const items = [{ id: '0', name: 'item-0', icon: IconType.APP_ASSETS }];
        render(createTestComponent({ items }));
        const input = screen.getByRole('combobox');
        await userEvent.type(input, searchValue);
        await userEvent.click(screen.getByRole('option'));
        expect(input).toHaveDisplayValue('');
    });

    it('starts with the defaultInputValue text', () => {
        render(createTestComponent({ defaultInputValue: 'kept text' }));
        expect(screen.getByRole('combobox')).toHaveDisplayValue('kept text');
    });

    it('keeps the input value on item selected when keepInputOnSelect is set', async () => {
        const searchValue = 'item';
        const items = [{ id: '0', name: 'item-0', icon: IconType.APP_ASSETS }];
        render(createTestComponent({ items, keepInputOnSelect: true }));
        const input = screen.getByRole('combobox');
        await userEvent.type(input, searchValue);
        await userEvent.click(screen.getByRole('option'));
        expect(input).toHaveDisplayValue(searchValue);
    });

    it('triggers the onFocus callback on input focus', async () => {
        const onFocus = jest.fn();
        render(createTestComponent({ onFocus }));
        await userEvent.click(screen.getByRole('combobox'));
        expect(onFocus).toHaveBeenCalled();
    });

    it('triggers the onKeyDown callback on input keydown', async () => {
        const onKeyDown = jest.fn();
        render(createTestComponent({ onKeyDown }));
        await userEvent.click(screen.getByRole('combobox'));
        await userEvent.keyboard('{ArrowDown}');
        expect(onKeyDown).toHaveBeenCalled();
    });

    it('supports navigation and selection through keydown events', async () => {
        const onChange = jest.fn();
        const items = [
            { id: '0', name: 'item-0', icon: IconType.APP_ASSETS },
            { id: '1', name: 'item-1', icon: IconType.APP_ASSETS },
            { id: '2', name: 'item-2', icon: IconType.APP_ASSETS },
        ];
        render(createTestComponent({ items, onChange }));
        await userEvent.click(screen.getByRole('combobox'));

        await userEvent.keyboard('{ArrowDown}');
        const options = screen.getAllByRole('option');
        expect(options[0].getAttribute('aria-selected')).toEqual('true');

        await userEvent.keyboard('{ArrowDown}');
        expect(options[0].getAttribute('aria-selected')).toEqual('false');
        expect(options[1].getAttribute('aria-selected')).toEqual('true');

        await userEvent.keyboard('{Enter}');
        expect(onChange).toHaveBeenCalledWith(items[1].id, '');
    });

    it('correctly select items on enter press when filtered', async () => {
        const onChange = jest.fn();
        const items = [
            { id: '0', name: 'aaa', icon: IconType.APP_ASSETS },
            { id: '1', name: 'bbb', icon: IconType.APP_ASSETS },
            { id: '2', name: 'ccc', icon: IconType.APP_ASSETS },
        ];
        render(createTestComponent({ items, onChange }));

        const inputElement = screen.getByRole('combobox');
        await userEvent.click(inputElement);
        await userEvent.type(inputElement, 'bbb');

        await userEvent.keyboard('{Enter}');
        expect(onChange).toHaveBeenCalledWith(items[1].id, 'bbb');
    });

    it('renders an item for the queries its isVisible returns true for, whatever its texts', async () => {
        const items = [
            {
                id: '1',
                name: 'one',
                icon: IconType.APP_ASSETS,
                isVisible: () => true,
            },
        ];
        render(createTestComponent({ items }));
        await userEvent.type(screen.getByRole('combobox'), 'two');
        const optionElement = screen.getByRole('option');
        expect(optionElement).toHaveTextContent('one');
    });

    it('hides an item for the queries its isVisible returns false for, even when its texts match', async () => {
        const items = [
            {
                id: '1',
                name: 'one',
                icon: IconType.APP_ASSETS,
                isVisible: (query: string) => query === 'two',
            },
        ];
        render(createTestComponent({ items }));
        await userEvent.type(screen.getByRole('combobox'), 'one');
        expect(screen.queryByRole('option')).not.toBeInTheDocument();
    });

    describe('keepOpenOnSelect', () => {
        const items = [
            { id: '0', name: 'item-0', icon: IconType.APP_ASSETS },
            {
                id: '1',
                name: 'opener',
                icon: IconType.APP_ASSETS,
                closesMenu: true,
            },
        ];

        it('keeps the menu open and clears the search after a selection', async () => {
            const onChange = jest.fn();
            render(
                createTestComponent({
                    items,
                    onChange,
                    keepOpenOnSelect: true,
                }),
            );
            await userEvent.type(screen.getByRole('combobox'), 'item');
            await userEvent.click(
                screen.getByRole('option', { name: /item-0/ }),
            );
            expect(onChange).toHaveBeenCalledWith('0', 'item');
            expect(screen.getByRole('listbox')).toBeInTheDocument();
            expect(screen.getByRole('combobox')).toHaveValue('');
        });

        it('keeps the focus in the input only for an item that keeps the menu open', async () => {
            render(createTestComponent({ items, keepOpenOnSelect: true }));
            await userEvent.click(screen.getByRole('combobox'));

            const keepOpen = screen.getByRole('option', { name: /item-0/ });
            expect(fireEvent.mouseDown(keepOpen)).toBe(false);
            const opener = screen.getByRole('option', { name: /opener/ });
            expect(fireEvent.mouseDown(opener)).toBe(true);
        });

        it('closes the menu on an item with closesMenu', async () => {
            render(createTestComponent({ items, keepOpenOnSelect: true }));
            await userEvent.click(screen.getByRole('combobox'));
            await userEvent.click(
                screen.getByRole('option', { name: /opener/ }),
            );
            expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
        });
    });

    it('lists the items with no group first, each part in its list order', async () => {
        const items = [
            {
                id: 'g',
                name: 'grouped',
                icon: IconType.APP_ASSETS,
                groupId: 'group',
            },
            { id: 'a', name: 'first', icon: IconType.APP_ASSETS },
            { id: 'b', name: 'second', icon: IconType.APP_ASSETS },
            { id: 'c', name: 'third', icon: IconType.APP_ASSETS },
        ];
        render(
            createTestComponent({
                items,
                groups: [{ id: 'group', name: 'Group', address: '0x1' }],
            }),
        );
        await userEvent.click(screen.getByRole('combobox'));

        expect(
            screen.getAllByRole('option').map((option) => option.id),
        ).toEqual(['a', 'b', 'c', 'g']);
    });

    describe('activateFirstMatch', () => {
        const items = [
            {
                id: 'add',
                name: 'add',
                icon: IconType.PLUS,
                isVisible: () => true,
            },
            { id: '0', name: 'item-0', icon: IconType.APP_ASSETS },
            { id: '1', name: 'item-1', icon: IconType.APP_ASSETS },
        ];

        it('makes the first item active as the menu opens, so Enter selects it', async () => {
            const onChange = jest.fn();
            render(
                createTestComponent({
                    items,
                    onChange,
                    activateFirstMatch: true,
                }),
            );
            await userEvent.click(screen.getByRole('combobox'));
            expect(screen.getByRole('option', { name: /add/ })).toHaveAttribute(
                'aria-selected',
                'true',
            );
            await userEvent.keyboard('{Enter}');
            expect(onChange).toHaveBeenCalledWith('add', '');
        });

        it('makes the first match active after a search, not an item always listed', async () => {
            const onChange = jest.fn();
            render(
                createTestComponent({
                    items,
                    onChange,
                    activateFirstMatch: true,
                }),
            );
            await userEvent.type(screen.getByRole('combobox'), 'item-1{Enter}');
            expect(onChange).toHaveBeenCalledWith('1', 'item-1');
        });
    });

    it('sanitizes the input value before passing it to onChange on selection', async () => {
        const onChange = jest.fn();
        const items = [
            {
                id: '1',
                name: 'one',
                icon: IconType.APP_ASSETS,
                isVisible: () => true,
            },
        ];
        render(createTestComponent({ items, onChange }));
        const input = screen.getByRole('combobox');
        // includes control char and potential html - use paste to input all at once
        await userEvent.click(input);
        await userEvent.paste('\u0000<script>alert(1)</script> one');
        // Verify input value is sanitized
        expect(input).toHaveValue('alert(1) one');
        // pick the visible option
        await userEvent.click(screen.getByRole('option'));
        expect(onChange).toHaveBeenCalledWith(items[0].id, 'alert(1) one');
    });
});
