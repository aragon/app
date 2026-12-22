import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import * as daoService from '@/shared/api/daoService';
import {
    generateDao,
    generateReactQueryResultSuccess,
} from '@/shared/testUtils';
import {
    type ISetupStrategyForm,
    RouterType,
    StrategyType,
} from '../../../dialogs/setupStrategyDialog';
import {
    CreatePolicyStrategyDetails,
    type ICreatePolicyStrategyDetailsProps,
} from './createPolicyStrategyDetails';

describe('<CreatePolicyStrategyDetails /> component', () => {
    const useDaoSpy = jest.spyOn(daoService, 'useDao');

    afterEach(() => {
        useDaoSpy.mockReset();
    });

    const createTestComponent = (
        props?: Partial<ICreatePolicyStrategyDetailsProps>,
    ) => {
        const strategy = {
            type: StrategyType.CAPITAL_ROUTER,
            routerType: RouterType.BURN,
            sourceVault:
                'ethereum-mainnet-0x1234567890123456789012345678901234567890',
            distributionBurn: {},
        } as unknown as ISetupStrategyForm;

        const completeProps: ICreatePolicyStrategyDetailsProps = {
            strategy,
            onEdit: jest.fn(),
            onRemove: jest.fn(),
            ...props,
        };

        return (
            <GukModulesProvider>
                <CreatePolicyStrategyDetails {...completeProps} />
            </GukModulesProvider>
        );
    };

    it('renders the name of the source vault', () => {
        const dao = generateDao({ name: 'Vault DAO' });
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: dao }),
        );

        render(createTestComponent());

        expect(screen.getByText('Vault DAO')).toBeInTheDocument();
    });

    it('renders the short address of a source vault whose metadata has no name', () => {
        const dao = generateDao({
            name: null,
            address: '0x1234567890123456789012345678901234567890',
        });
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: dao }),
        );

        render(createTestComponent());

        // The value and, below it, the resolved address text of the vault.
        expect(screen.getAllByText('0x1234…7890')).toHaveLength(2);
    });
});
