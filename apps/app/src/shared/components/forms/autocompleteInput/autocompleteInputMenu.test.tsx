import { render, screen } from '@testing-library/react';
import {
    AutocompleteInputMenu,
    type IAutocompleteInputMenuProps,
} from './autocompleteInputMenu';

describe('<AutocompleteInputMenu /> component', () => {
    const createTestComponent = (
        props?: Partial<IAutocompleteInputMenuProps>,
    ) => {
        const completeProps: IAutocompleteInputMenuProps = {
            anchor: document.body,
            placement: 'bottom',
            keepMenuBelow: false,
            listboxProps: { role: 'listbox' },
            selectItemLabel: 'add',
            ...props,
        };

        return <AutocompleteInputMenu {...completeProps} />;
    };

    it('renders the children property, the select-item label and the menu footer', () => {
        const children = 'test-children';
        const selectItemLabel = 'select-item';
        render(createTestComponent({ children, selectItemLabel }));
        expect(screen.getByRole('listbox')).toHaveTextContent(children);
        expect(
            screen.getByText(/autocompleteInput.menu.select/),
        ).toBeInTheDocument();
        expect(screen.getByText(selectItemLabel)).toBeInTheDocument();
    });
});
