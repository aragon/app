import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import { Network } from '@/shared/api/daoService';
import { type DaoRoute, DaoRouteContext } from '@/shared/hooks/useDaoRoute';
import { generateDao } from '@/shared/testUtils';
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
                    <DaoHierarchy {...completeProps} />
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
});
