import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import * as daoService from '@/shared/api/daoService';
import {
    FormWrapper,
    generateDao,
    generateReactQueryResultSuccess,
} from '@/shared/testUtils';
import {
    GovernanceStagesField,
    type IGovernanceStagesFieldProps,
} from './governanceStagesField';

describe('<GovernanceStagesField /> component', () => {
    const useDaoSpy = jest.spyOn(daoService, 'useDao');

    afterEach(() => {
        useDaoSpy.mockReset();
    });

    const createTestComponent = (
        props?: Partial<IGovernanceStagesFieldProps>,
    ) => {
        const completeProps: IGovernanceStagesFieldProps = {
            daoId: 'ethereum-mainnet-0x1234567890123456789012345678901234567890',
            isAdvancedAvailable: false,
            ...props,
        };

        return (
            <GukModulesProvider>
                <FormWrapper defaultValues={{ stages: [] }}>
                    <GovernanceStagesField {...completeProps} />
                </FormWrapper>
            </GukModulesProvider>
        );
    };

    it('names the DAO in the gated heading', () => {
        const dao = generateDao({ name: 'My DAO' });
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: dao }),
        );

        render(createTestComponent());

        expect(screen.getByText(/daoName=My DAO/)).toBeInTheDocument();
    });

    it('shows the short address in the gated heading for a DAO whose metadata has no name', () => {
        const dao = generateDao({
            name: null,
            address: '0x1234567890123456789012345678901234567890',
        });
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: dao }),
        );

        render(createTestComponent());

        expect(screen.getByText(/daoName=0x1234…7890/)).toBeInTheDocument();
    });
});
