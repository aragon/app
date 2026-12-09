import { addressUtils, GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import { Network } from '@/shared/api/daoService';
import { type DaoRoute, DaoRouteContext } from '@/shared/hooks/useDaoRoute';
import { generateDao } from '@/shared/testUtils';
import { AddressBookWrapper } from '@/shared/testUtils/addressBookTestUtils';
import { DaoHierarchy, type IDaoHierarchyProps } from './daoHierarchy';

describe('<DaoHierarchy /> component', () => {
    const address = '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419';
    const dao = generateDao({
        id: 'dao-id',
        address: address.toLowerCase(),
        network: Network.ETHEREUM_MAINNET,
        linkedAccounts: [],
    });

    const createTestComponent = (
        props?: Partial<IDaoHierarchyProps>,
        route: DaoRoute = { kind: 'dao' },
    ) => {
        const completeProps: IDaoHierarchyProps = {
            dao,
            currentDaoId: dao.id,
            ...props,
        };

        return (
            <GukModulesProvider>
                <DaoRouteContext.Provider value={route}>
                    <AddressBookWrapper names={{ [address]: 'Treasury' }}>
                        <DaoHierarchy {...completeProps} />
                    </AddressBookWrapper>
                </DaoRouteContext.Provider>
            </GukModulesProvider>
        );
    };

    it('links the permissions to the DAO page', () => {
        render(createTestComponent());

        expect(
            screen.getByRole('link', {
                name: /daoSettingsInfo.permissionsLink/,
            }),
        ).toHaveAttribute(
            'href',
            `/dao/${Network.ETHEREUM_MAINNET}/${dao.address}/permissions`,
        );
    });

    it('links the permissions of the workspace account inside a workspace', () => {
        render(
            createTestComponent(
                {},
                { kind: 'workspace', ws: 'abc', scope: 'scope-id' },
            ),
        );

        expect(
            screen.getByRole('link', {
                name: /daoSettingsInfo.permissionsLink/,
            }),
        ).toHaveAttribute(
            'href',
            `/account/${Network.ETHEREUM_MAINNET}/${address}/permissions?ws=abc&scope=scope-id`,
        );
    });

    it('shows the ENS name itself in the ENS row, never your saved name, with its hidden characters shown', () => {
        render(createTestComponent({ dao: { ...dao, ens: 'my​dao.eth' } }));

        const ens = screen.getByRole('link', { name: /my.*dao\.eth/ });
        expect(ens).toHaveTextContent('my‹U+200B›dao.eth');
        expect(screen.queryByText('Treasury')).not.toBeInTheDocument();
    });

    it('shows the short address in the address row when the DAO has no ENS', () => {
        render(createTestComponent({ dao: { ...dao, ens: null } }));

        // The test DAO's address is stored lowercase: the short address is matched ignoring case.
        expect(
            screen.getByText(
                new RegExp(`^${addressUtils.truncateAddress(address)}$`, 'i'),
            ),
        ).toBeInTheDocument();
        expect(screen.queryByText('Treasury')).not.toBeInTheDocument();
    });
});
