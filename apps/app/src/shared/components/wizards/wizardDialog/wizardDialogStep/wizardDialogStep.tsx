import { useLayoutEffect, useRef } from 'react';
import { scrollUtils } from '@/shared/utils/scrollUtils';
import { type IWizardStepProps, useWizardContext, Wizard } from '../../wizard';

export interface IWizardDialogStepProps extends IWizardStepProps {}

export const WizardDialogStep: React.FC<IWizardDialogStepProps> = (props) => {
    const { id } = props;

    const { activeStep } = useWizardContext();
    const stepRef = useRef<HTMLDivElement>(null);

    // The dialog scrolls its content, not the window: the nearest scrolling ancestor of the step goes back to its top
    // when this step becomes active. A layout effect, so the new step is not painted at the old offset.
    useLayoutEffect(() => {
        if (activeStep !== id || stepRef.current == null) {
            return;
        }

        const container = scrollUtils.getScrollContainer(stepRef.current);

        if (container !== window) {
            (container as HTMLElement).scrollTop = 0;
        }
    }, [activeStep, id]);

    return <Wizard.Step disableScrollToTop={true} {...props} ref={stepRef} />;
};
