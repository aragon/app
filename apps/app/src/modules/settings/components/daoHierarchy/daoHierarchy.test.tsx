import { addressUtils, GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import { generateDao } from '@/shared/testUtils';
import { AddressBookWrapper } from '@/shared/testUtils/addressBookTestUtils';
import { DaoHierarchy } from './daoHierarchy';

describe('<DaoHierarchy /> component', () => {
    const address = '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5';

    const renderDao = (ens: string | null) => {
        const dao = generateDao({ address, ens });
        render(
            <GukModulesProvider>
                <AddressBookWrapper names={{ [address]: 'Treasury' }}>
                    <DaoHierarchy currentDaoId={dao.id} dao={dao} />
                </AddressBookWrapper>
            </GukModulesProvider>,
        );
    };

    it('shows the ENS name itself in the ENS row, never your saved name, with its hidden characters shown', () => {
        renderDao('my​dao.eth');

        const ens = screen.getByRole('link', { name: /my.*dao\.eth/ });
        expect(ens).toHaveTextContent('my‹U+200B›dao.eth');
        expect(screen.queryByText('Treasury')).not.toBeInTheDocument();
    });

    it('shows the short address in the address row when the DAO has no ENS', () => {
        renderDao(null);

        expect(
            screen.getByText(addressUtils.truncateAddress(address)),
        ).toBeInTheDocument();
        expect(screen.queryByText('Treasury')).not.toBeInTheDocument();
    });
});
