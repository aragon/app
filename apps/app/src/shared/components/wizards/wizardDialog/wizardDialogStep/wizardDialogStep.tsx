import { useEffect, useRef } from 'react';
import { type IWizardStepProps, useWizardContext, Wizard } from '../../wizard';

export interface IWizardDialogStepProps extends IWizardStepProps {}

export const WizardDialogStep: React.FC<IWizardDialogStepProps> = (props) => {
    const { id } = props;

    const { activeStep } = useWizardContext();
    const stepRef = useRef<HTMLDivElement>(null);

    // The dialog scrolls its content, not the window: the wizard form sits directly in the scrolling content, which
    // goes back to its top when this step becomes active.
    useEffect(() => {
        if (activeStep !== id) {
            return;
        }

        const content = stepRef.current?.closest('form')?.parentElement;

        if (content != null) {
            content.scrollTop = 0;
        }
    }, [activeStep, id]);

    return <Wizard.Step disableScrollToTop={true} {...props} ref={stepRef} />;
};
