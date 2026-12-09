import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import { Network } from '@/shared/api/daoService';
import { type DaoRoute, DaoRouteContext } from '@/shared/hooks/useDaoRoute';
import { generateDao, generateDaoPlugin } from '@/shared/testUtils';
import {
    type IProcessDataListItemProps,
    ProcessDataListItem,
    proposalCreationEligibilityAnchor,
} from './processDataListItem';

describe('<ProcessDataListItem /> component', () => {
    const daoAddress = '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419';
    const network = Network.ETHEREUM_MAINNET;
    const dao = generateDao({ address: daoAddress.toLowerCase(), network });

    const createTestComponent = (
        props?: Partial<IProcessDataListItemProps>,
        route: DaoRoute = { kind: 'dao' },
    ) => {
        const completeProps: IProcessDataListItemProps = {
            process: generateDaoPlugin({ slug: 'multisig' }),
            dao,
            ...props,
        };

        return (
            <GukModulesProvider>
                <DaoRouteContext.Provider value={route}>
                    <ProcessDataListItem {...completeProps} />
                </DaoRouteContext.Provider>
            </GukModulesProvider>
        );
    };

    it('renders no eligibility link unless the help text is requested', () => {
        render(createTestComponent());

        expect(screen.queryByRole('link')).not.toBeInTheDocument();
    });

    it('links the eligibility section of the process page of the DAO on a DAO route', () => {
        render(createTestComponent({ showNotEligibleHelpText: true }));

        expect(screen.getByRole('link')).toHaveAttribute(
            'href',
            `/dao/${network}/${daoAddress.toLowerCase()}/settings/multisig#${proposalCreationEligibilityAnchor}`,
        );
    });

    it('links the eligibility section of the process page of the workspace account inside a workspace', () => {
        render(
            createTestComponent(
                { showNotEligibleHelpText: true },
                { kind: 'workspace', ws: 'abc', scope: 'scope-id' },
            ),
        );

        // The selection goes on the query, before the hash.
        expect(screen.getByRole('link')).toHaveAttribute(
            'href',
            `/account/${network}/${daoAddress}/settings/multisig?ws=abc&scope=scope-id#${proposalCreationEligibilityAnchor}`,
        );
    });
});
