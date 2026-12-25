import { render, screen } from '@testing-library/react';
import { generateWizardContext } from '@/shared/testUtils';
import { type IWizardContext, WizardProvider } from '../../wizard';
import {
    type IWizardDialogStepProps,
    WizardDialogStep,
} from './wizardDialogStep';

describe('<WizardDialogStep /> component', () => {
    const createTestComponent = (values?: {
        props?: Partial<IWizardDialogStepProps>;
        context?: Partial<IWizardContext>;
    }) => {
        const completeProps: IWizardDialogStepProps = {
            id: 'id',
            order: 0,
            meta: { name: 'step' },
            ...values?.props,
        };

        const completeContext = generateWizardContext(values?.context);

        return (
            <WizardProvider value={completeContext}>
                <section
                    aria-label="dialog-content"
                    style={{ overflowY: 'auto' }}
                >
                    <div>
                        <form>
                            <WizardDialogStep {...completeProps} />
                        </form>
                    </div>
                </section>
            </WizardProvider>
        );
    };

    it('renders the children content when active', () => {
        const id = 'step';
        const children = 'step-content';
        const context = { activeStep: id };
        render(createTestComponent({ props: { id, children }, context }));
        expect(screen.getByText(children)).toBeInTheDocument();
    });

    it('scrolls the dialog content back to its top when the step becomes active', () => {
        const props = { id: 'second' };
        const { rerender } = render(
            createTestComponent({ props, context: { activeStep: 'first' } }),
        );
        const content = screen.getByRole('region', { name: 'dialog-content' });
        Object.defineProperty(content, 'scrollHeight', { value: 500 });
        content.scrollTop = 120;
        rerender(
            createTestComponent({ props, context: { activeStep: 'second' } }),
        );
        expect(content.scrollTop).toEqual(0);
    });

    it('keeps the scroll position while the step stays active', () => {
        const props = { id: 'step' };
        const context = { activeStep: 'step' };
        const { rerender } = render(createTestComponent({ props, context }));
        const content = screen.getByRole('region', { name: 'dialog-content' });
        Object.defineProperty(content, 'scrollHeight', { value: 500 });
        content.scrollTop = 120;
        rerender(createTestComponent({ props, context }));
        expect(content.scrollTop).toEqual(120);
    });
});
