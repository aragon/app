import { render, screen } from '@testing-library/react';
import { AddressBookWrapper } from '@/shared/testUtils/addressBookTestUtils';
import {
    AutocompleteInputGroup,
    type IAutocompleteInputGroupProps,
} from './autocompleteInputGroup';

describe('<AutocompleteInputGroup /> component', () => {
    const createTestComponent = (
        props?: Partial<IAutocompleteInputGroupProps>,
    ) => {
        const completeProps: IAutocompleteInputGroupProps = {
            ...props,
        };

        return <AutocompleteInputGroup {...completeProps} />;
    };

    it('renders the children property', () => {
        const children = 'test-child';
        render(createTestComponent({ children }));
        expect(screen.getByText(children)).toBeInTheDocument();
    });

    it('renders the group name and its contract address', () => {
        const group = {
            id: '0',
            name: 'test-group',
            address: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
        };
        render(createTestComponent({ group }));
        expect(screen.getByText(group.name)).toBeInTheDocument();
        expect(screen.getByText('0xd8dA…6045')).toBeInTheDocument();
    });

    it('names the contract address through the address book', () => {
        const address = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';
        const group = { id: '0', name: 'test-group', address };
        render(
            <AddressBookWrapper names={{ [address]: 'Treasury' }}>
                {createTestComponent({ group })}
            </AddressBookWrapper>,
        );
        expect(screen.getByText('Treasury')).toBeInTheDocument();
    });
});
