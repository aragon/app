import { AddressDisplayBoundary, GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import {
    AddressBookWrapper,
    expectSigningAddress,
} from '@/shared/testUtils/addressBookTestUtils';
import {
    AragonProfilePreviewCard,
    type IAragonProfilePreviewCardProps,
} from './aragonProfilePreviewCard';

describe('<AragonProfilePreviewCard /> component', () => {
    const address = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';

    const createTestComponent = (
        props?: Partial<IAragonProfilePreviewCardProps>,
    ) => {
        const completeProps: IAragonProfilePreviewCardProps = {
            address,
            label: 'alice.aragon.eth',
            ...props,
        };

        return (
            <GukModulesProvider>
                <AragonProfilePreviewCard {...completeProps} />
            </GukModulesProvider>
        );
    };

    it('shows the profile name and the wallet it belongs to', () => {
        render(createTestComponent());

        expect(screen.getByText('alice.aragon.eth')).toBeInTheDocument();
        expect(screen.getByText('0xd8dA…6045')).toBeInTheDocument();
    });

    it('shows the wallet with its name, and the full address in the popover on the dialogs that sign for it', async () => {
        render(
            <AddressBookWrapper names={{ [address]: 'Main wallet' }}>
                <AddressDisplayBoundary>
                    {createTestComponent()}
                </AddressDisplayBoundary>
            </AddressBookWrapper>,
        );

        await expectSigningAddress('Main wallet', address);
    });
});
