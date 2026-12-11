import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect } from 'react';
import * as ReactHookForm from 'react-hook-form';
import {
    generateFormContext,
    generateFormContextState,
} from '@/shared/testUtils';
import { plausibleAnalyticsUtils } from '@/shared/utils/plausibleAnalyticsUtils';
import { type IWizardAnalytics, useWizardContext } from '../wizardProvider';
import { type IWizardRootProps, WizardRoot } from './wizardRoot';

jest.mock('next/dynamic', () => ({
    __esModule: true,
    default: () => () => <div data-testid="dev-tool" />,
}));

describe('<WizardRoot /> component', () => {
    const useFormSpy = jest.spyOn(ReactHookForm, 'useForm');
    const trackAnalyticsSpy = jest.spyOn(plausibleAnalyticsUtils, 'track');
    beforeEach(() => {
        useFormSpy.mockReturnValue(generateFormContext());
        trackAnalyticsSpy.mockImplementation(() => undefined);
    });

    afterEach(() => {
        useFormSpy.mockReset();
        trackAnalyticsSpy.mockReset();
    });

    const wizardSteps = [
        { id: 'metadata', order: 0, meta: { name: 'Metadata' } },
        { id: 'network', order: 1, meta: { name: 'Network' } },
    ];

    const NextStepButton = () => {
        const { nextStep } = useWizardContext();

        return (
            <button onClick={nextStep} type="button">
                Next
            </button>
        );
    };

    const AnalyticsChangeObserver = (props: {
        onChange: (analytics: IWizardAnalytics | undefined) => void;
    }) => {
        const { onChange } = props;
        const { analytics } = useWizardContext();

        useEffect(() => onChange(analytics), [analytics, onChange]);

        return null;
    };

    const createTestComponent = (props?: Partial<IWizardRootProps>) => {
        const completeProps: IWizardRootProps = {
            submitLabel: 'submit',
            ...props,
        };

        return <WizardRoot {...completeProps} />;
    };

    it('initializes the form with the default value and correct mode, leaving the focus on errors to WizardForm', () => {
        const defaultValues = { key: 'value' };
        render(createTestComponent({ defaultValues }));
        expect(useFormSpy).toHaveBeenCalledWith({
            mode: 'onTouched',
            defaultValues,
            shouldFocusError: false,
        });
    });

    it('renders the dev-tools for the form manager when useDevTool is set to true', () => {
        const useDevTool = true;
        render(createTestComponent({ useDevTool }));
        expect(screen.getByTestId('dev-tool')).toBeInTheDocument();
    });

    it('resets the form submit state on submit success', () => {
        const reset = jest.fn();
        const formState = generateFormContextState({
            isSubmitSuccessful: true,
        });
        useFormSpy.mockReturnValue(generateFormContext({ formState, reset }));
        render(createTestComponent());
        expect(reset).toHaveBeenCalledWith(undefined, {
            keepDirty: true,
            keepValues: true,
        });
    });

    it('opens on the first step by default', () => {
        const ActiveStep = () => <p>{useWizardContext().activeStep}</p>;
        render(
            createTestComponent({
                initialSteps: wizardSteps,
                children: <ActiveStep />,
            }),
        );

        expect(screen.getByText('metadata')).toBeInTheDocument();
    });

    it('opens on the initial active step when set', () => {
        const ActiveStep = () => <p>{useWizardContext().activeStep}</p>;
        render(
            createTestComponent({
                initialSteps: wizardSteps,
                initialActiveStep: 'network',
                children: <ActiveStep />,
            }),
        );

        expect(screen.getByText('network')).toBeInTheDocument();
    });

    it('tracks wizard start and initial step when analytics are configured', async () => {
        render(
            createTestComponent({
                analytics: {
                    flow: 'create_dao',
                    props: { network: 'ethereum-mainnet' },
                },
                initialSteps: wizardSteps,
            }),
        );

        await waitFor(() =>
            expect(trackAnalyticsSpy).toHaveBeenCalledWith(
                'wizard_start',
                { flow: 'create_dao', network: 'ethereum-mainnet' },
                undefined,
            ),
        );
        expect(trackAnalyticsSpy).toHaveBeenCalledWith(
            'wizard_step',
            {
                flow: 'create_dao',
                network: 'ethereum-mainnet',
                stepKey: 'metadata',
                stepIndex: 0,
                direction: 'direct',
            },
            undefined,
        );
    });

    it('sends the private props of the wizard with its events, never in their props', async () => {
        const privateProps = {
            targetNetwork: 'ethereum-mainnet',
            targetAddress: '0x1234567890123456789012345678901234567890',
        };
        render(
            createTestComponent({
                analytics: { flow: 'create_proposal', privateProps },
                children: <NextStepButton />,
                initialSteps: wizardSteps,
            }),
        );

        await userEvent.click(screen.getByRole('button', { name: 'Next' }));

        expect(trackAnalyticsSpy.mock.calls).toEqual([
            ['wizard_start', { flow: 'create_proposal' }, privateProps],
            [
                'wizard_step',
                {
                    flow: 'create_proposal',
                    stepKey: 'metadata',
                    stepIndex: 0,
                    direction: 'direct',
                },
                privateProps,
            ],
            [
                'wizard_step',
                {
                    flow: 'create_proposal',
                    stepKey: 'network',
                    stepIndex: 1,
                    direction: 'forward',
                },
                privateProps,
            ],
        ]);
    });

    it('keeps the wizard analytics context stable when props are recreated with the same values', () => {
        const onContextChange = jest.fn();
        const { rerender } = render(
            createTestComponent({
                analytics: {
                    flow: 'create_proposal',
                    props: { pluginInterfaceType: 'multisig' },
                },
                children: (
                    <AnalyticsChangeObserver onChange={onContextChange} />
                ),
                initialSteps: wizardSteps,
            }),
        );

        rerender(
            createTestComponent({
                analytics: {
                    flow: 'create_proposal',
                    props: { pluginInterfaceType: 'multisig' },
                },
                children: (
                    <AnalyticsChangeObserver onChange={onContextChange} />
                ),
                initialSteps: wizardSteps,
            }),
        );

        expect(onContextChange).toHaveBeenCalledTimes(1);
    });
});
