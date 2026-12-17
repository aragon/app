import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import { Network } from '@/shared/api/daoService';
import { FeatureFlagsProvider } from '@/shared/components/featureFlagsProvider';
import type { FeatureFlagSnapshot } from '@/shared/featureFlags';
import * as useDaoChainHook from '@/shared/hooks/useDaoChain';
import { generateDao, generateLinkedAccount } from '@/shared/testUtils';
import { DaoInfoAside } from './daoInfoAside';
import type { IDaoInfoAsideProps } from './daoInfoAside.api';

describe('<DaoInfoAside /> component', () => {
    const useDaoChainSpy = jest.spyOn(useDaoChainHook, 'useDaoChain');

    const featureFlagSnapshot: FeatureFlagSnapshot[] = [
        {
            key: 'linkedAccount',
            name: 'Linked account support',
            description: '',
            enabled: true,
        },
    ];

    beforeEach(() => {
        useDaoChainSpy.mockReturnValue({
            buildEntityUrl: () => 'https://explorer.test',
        } as unknown as ReturnType<typeof useDaoChainHook.useDaoChain>);
    });

    afterEach(() => {
        useDaoChainSpy.mockReset();
    });

    const createTestComponent = (props?: Partial<IDaoInfoAsideProps>) => {
        const completeProps: IDaoInfoAsideProps = {
            network: Network.ETHEREUM_MAINNET,
            daoId: 'dao-id',
            stats: [],
            ...props,
        };

        return (
            <GukModulesProvider>
                <FeatureFlagsProvider initialSnapshot={featureFlagSnapshot}>
                    <DaoInfoAside {...completeProps} />
                </FeatureFlagsProvider>
            </GukModulesProvider>
        );
    };

    it('renders the description of the DAO', () => {
        const dao = generateDao({ description: 'Parent description' });

        render(createTestComponent({ dao }));

        expect(screen.getByText('Parent description')).toBeInTheDocument();
    });

    it('renders the description of the linked account when one is selected', () => {
        const dao = generateDao({ description: 'Parent description' });
        const linkedAccount = generateLinkedAccount({
            description: 'Linked description',
        });

        render(createTestComponent({ dao, linkedAccount }));

        expect(screen.getByText('Linked description')).toBeInTheDocument();
        expect(
            screen.queryByText('Parent description'),
        ).not.toBeInTheDocument();
    });

    it('renders no description, not the parent one, for a linked account whose metadata has none', () => {
        const dao = generateDao({ description: 'Parent description' });
        const linkedAccount = generateLinkedAccount({ description: null });

        render(createTestComponent({ dao, linkedAccount }));

        expect(
            screen.queryByText('Parent description'),
        ).not.toBeInTheDocument();
    });
});
