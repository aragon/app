import { render, screen } from '@testing-library/react';
import * as ReactHookForm from 'react-hook-form';
import * as useWalletAccount from '@/modules/application/hooks/useWalletAccount';
import type { IWizardPageStepProps } from '@/shared/components/wizards/wizardPage';
import * as useProposalActionsEditor from '../../hooks/useProposalActionsEditor';
import * as useSimulateActions from '../../hooks/useSimulateActions';
import {
    CreateExecuteActionsPageClientSteps,
    type ICreateExecuteActionsPageClientStepsProps,
} from './createExecuteActionsPageClientSteps';
import { CreateExecuteActionsWizardStep } from './createExecuteActionsPageDefinitions';

jest.mock('../../components/createExecuteActionsForm', () => ({
    CreateExecuteActionsForm: {
        Actions: () => <div data-testid="execute-actions" />,
    },
}));

jest.mock('@/shared/components/wizards/wizardPage', () => ({
    WizardPage: {
        Step: ({
            children,
            id,
            footerTools,
            disableNext,
        }: IWizardPageStepProps) => (
            <div data-disable-next={disableNext} data-testid={id}>
                {children}
                {footerTools}
            </div>
        ),
    },
}));

describe('<CreateExecuteActionsPageClientSteps /> component', () => {
    const useWatchSpy: jest.SpyInstance<unknown> = jest.spyOn(
        ReactHookForm,
        'useWatch',
    );
    const useSimulateActionsSpy = jest.spyOn(
        useSimulateActions,
        'useSimulateActions',
    );
    const useProposalActionsEditorSpy = jest.spyOn(
        useProposalActionsEditor,
        'useProposalActionsEditor',
    );
    const useWalletAccountSpy = jest.spyOn(
        useWalletAccount,
        'useWalletAccount',
    );

    beforeEach(() => {
        useWatchSpy.mockReturnValue([]);
        useSimulateActionsSpy.mockReturnValue(undefined);
        useProposalActionsEditorSpy.mockReturnValue({
            actionsMerged: [],
        } as unknown as ReturnType<
            typeof useProposalActionsEditor.useProposalActionsEditor
        >);
        useWalletAccountSpy.mockReturnValue({
            address: '0xwallet',
            chainId: 1,
            isConnecting: false,
            isReconnecting: false,
        });
    });

    afterEach(() => {
        useWatchSpy.mockReset();
        useSimulateActionsSpy.mockReset();
        useProposalActionsEditorSpy.mockReset();
        useWalletAccountSpy.mockReset();
    });

    const createTestComponent = (
        props?: Partial<ICreateExecuteActionsPageClientStepsProps>,
    ) => {
        const completeProps: ICreateExecuteActionsPageClientStepsProps = {
            daoId: 'ethereum-mainnet-0x123',
            ...props,
        };

        return <CreateExecuteActionsPageClientSteps {...completeProps} />;
    };

    it('renders the actions step', () => {
        render(createTestComponent());
        expect(
            screen.getByTestId(CreateExecuteActionsWizardStep.ACTIONS),
        ).toBeInTheDocument();
        expect(screen.getByTestId('execute-actions')).toBeInTheDocument();
    });

    it('disables next when there are no actions', () => {
        useWatchSpy.mockReturnValue([]);
        render(createTestComponent());
        expect(
            screen.getByTestId(CreateExecuteActionsWizardStep.ACTIONS).dataset
                .disableNext,
        ).toEqual('true');
    });

    it('offers Simulate in the footer of the step', () => {
        useSimulateActionsSpy.mockReturnValue(jest.fn());
        render(createTestComponent());
        expect(
            screen.getByRole('button', {
                name: 'app.governance.simulateActionsDialog.simulate',
            }),
        ).toBeInTheDocument();
    });

    it('simulates on the DAO from the connected wallet', () => {
        render(createTestComponent());
        expect(useSimulateActionsSpy).toHaveBeenLastCalledWith(
            expect.objectContaining({
                network: 'ethereum-mainnet',
                target: { type: 'dao', daoAddress: '0x123', from: '0xwallet' },
            }),
        );
    });

    it('offers no simulation target without a connected wallet', () => {
        useWalletAccountSpy.mockReturnValue({
            address: undefined,
            chainId: 1,
            isConnecting: false,
            isReconnecting: false,
        });
        render(createTestComponent());
        expect(useSimulateActionsSpy).toHaveBeenLastCalledWith(
            expect.objectContaining({ target: undefined }),
        );
    });
});
