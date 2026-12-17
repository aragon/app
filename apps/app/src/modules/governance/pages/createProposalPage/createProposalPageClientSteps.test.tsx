import { render, screen } from '@testing-library/react';
import * as ReactHookForm from 'react-hook-form';
import * as DialogProvider from '@/shared/components/dialogProvider';
import type { IWizardPageStepProps } from '@/shared/components/wizards/wizardPage';
import * as useDaoPlugins from '@/shared/hooks/useDaoPlugins';
import {
    generateDialogContext,
    generateFilterComponentPlugin,
    generateFormContext,
} from '@/shared/testUtils';
import { pluginRegistryUtils } from '@/shared/utils/pluginRegistryUtils';
import * as CreateProposalProvider from '../../components/createProposalForm/createProposalFormProvider';
import {
    CreateProposalPageClientSteps,
    type ICreateProposalPageClientStepsProps,
} from './createProposalPageClientSteps';
import {
    CreateProposalWizardStep,
    createProposalWizardSteps,
} from './createProposalPageDefinitions';

jest.mock('../../components/createProposalForm', () => ({
    CreateProposalForm: {
        Metadata: jest.fn(() => <div data-testid="proposal-metadata" />),
        Actions: () => <div data-testid="proposal-actions" />,
        Settings: () => <div data-testid="proposal-settings" />,
    },
}));

// The actions of the step, shared by its editor and its footer.
jest.mock('../../hooks/useProposalActionsEditor', () => ({
    useProposalActionsEditor: () => ({ actionsMerged: [] }),
}));

jest.mock('@/shared/components/wizards/wizardPage', () => ({
    WizardPage: {
        Step: ({
            title,
            description,
            children,
            hidden,
            disableNext,
            id,
            order,
        }: IWizardPageStepProps) => (
            <div
                data-description={description}
                data-disable-next={disableNext}
                data-hidden={hidden}
                data-order={order}
                data-testid={id}
                data-title={title}
            >
                {children}
            </div>
        ),
    },
}));

describe('<CreateProposalPageClientSteps /> component', () => {
    const useWatchSpy: jest.SpyInstance<unknown> = jest.spyOn(
        ReactHookForm,
        'useWatch',
    );
    const useDaoPluginsSpy = jest.spyOn(useDaoPlugins, 'useDaoPlugins');
    const getSlotComponentSpy = jest.spyOn(
        pluginRegistryUtils,
        'getSlotComponent',
    );
    const useDialogContextSpy = jest.spyOn(DialogProvider, 'useDialogContext');
    const useFormContext = jest.spyOn(ReactHookForm, 'useFormContext');
    const useCreateProposalFormContextSpy = jest.spyOn(
        CreateProposalProvider,
        'useCreateProposalFormContext',
    );

    beforeEach(() => {
        useWatchSpy.mockReturnValue(true);
        useDaoPluginsSpy.mockReturnValue([generateFilterComponentPlugin()]);
        getSlotComponentSpy.mockReturnValue(undefined);
        useDialogContextSpy.mockReturnValue(generateDialogContext());
        useFormContext.mockReturnValue(generateFormContext());
        useCreateProposalFormContextSpy.mockReturnValue({
            prepareActions: {},
            addPrepareAction: jest.fn(),
        });
    });

    afterEach(() => {
        useWatchSpy.mockReset();
        useDaoPluginsSpy.mockReset();
        getSlotComponentSpy.mockReset();
        useDialogContextSpy.mockReset();
        useFormContext.mockReset();
        useCreateProposalFormContextSpy.mockReset();
        metadataMock.mockClear();
    });

    const metadataMock = jest.requireMock('../../components/createProposalForm')
        .CreateProposalForm.Metadata as jest.Mock;

    /**
     * Mocks the form values the steps watch, by field name.
     */
    const mockFormValues = (values: Record<string, unknown>) =>
        useWatchSpy.mockImplementation(
            ({ name }: { name: string }) => values[name],
        );

    const createTestComponent = (
        props?: Partial<ICreateProposalPageClientStepsProps>,
    ) => {
        const completeProps: ICreateProposalPageClientStepsProps = {
            daoId: 'ethereum-mainnet-0x123',
            pluginAddress: '0x123',
            steps: createProposalWizardSteps,
            ...props,
        };

        return <CreateProposalPageClientSteps {...completeProps} />;
    };

    it('renders the wizard steps', () => {
        render(createTestComponent());

        Object.keys(CreateProposalWizardStep).forEach((step) => {
            const stepElement = screen.getByTestId(step);
            expect(stepElement).toBeInTheDocument();
            expect(stepElement.dataset.title).toMatch(
                new RegExp(`steps.${step}.title`),
            );
            expect(stepElement.dataset.description).toMatch(
                new RegExp(`steps.${step}.description`),
            );
        });
    });

    it('renders the addAction step when addAction form value is set to true', () => {
        useWatchSpy.mockReturnValue(true);
        render(createTestComponent());
        expect(
            screen.getByTestId(CreateProposalWizardStep.ACTIONS).dataset.hidden,
        ).toEqual('false');
    });

    it('hides the addAction step when addAction form value is set to false', () => {
        useWatchSpy.mockReturnValue(false);
        render(createTestComponent());
        expect(
            screen.getByTestId(CreateProposalWizardStep.ACTIONS).dataset.hidden,
        ).toEqual('true');
    });

    it('passes each step the definition of its own ID, whatever their order', () => {
        const steps = [...createProposalWizardSteps]
            .reverse()
            .map((step, index) => ({ ...step, order: index }));
        render(createTestComponent({ steps }));

        expect(
            screen.getByTestId(CreateProposalWizardStep.SETTINGS).dataset.order,
        ).toEqual('0');
        expect(
            screen.getByTestId(CreateProposalWizardStep.METADATA).dataset.order,
        ).toEqual('2');
    });

    it('keeps the metadata switch and the next action of the actions step by default', () => {
        mockFormValues({ addActions: true, actions: [] });
        render(createTestComponent());

        expect(metadataMock.mock.calls.at(-1)?.[0]).toEqual({
            hideAddActions: false,
        });
        expect(
            screen.getByTestId(CreateProposalWizardStep.ACTIONS).dataset
                .disableNext,
        ).toEqual('false');
    });

    it('hides the metadata switch and needs an action to go on when the wizard starts on the actions', () => {
        mockFormValues({ addActions: true, actions: [] });
        const { rerender } = render(
            createTestComponent({ isActionsFirst: true }),
        );

        expect(metadataMock.mock.calls.at(-1)?.[0]).toEqual({
            hideAddActions: true,
        });
        expect(
            screen.getByTestId(CreateProposalWizardStep.ACTIONS).dataset
                .disableNext,
        ).toEqual('true');

        mockFormValues({ addActions: true, actions: [{}] });
        rerender(createTestComponent({ isActionsFirst: true }));
        expect(
            screen.getByTestId(CreateProposalWizardStep.ACTIONS).dataset
                .disableNext,
        ).toEqual('false');
    });

    it('hides the settings step when plugin has no custom settings component', () => {
        getSlotComponentSpy.mockReturnValue(undefined);
        render(createTestComponent());
        expect(
            screen.getByTestId(CreateProposalWizardStep.SETTINGS).dataset
                .hidden,
        ).toEqual('true');
    });

    it('renders the settings step when plugin has custom settings component', () => {
        getSlotComponentSpy.mockReturnValue(() => <div />);
        render(createTestComponent());
        expect(
            screen.getByTestId(CreateProposalWizardStep.SETTINGS).dataset
                .hidden,
        ).toEqual('false');
    });
});
