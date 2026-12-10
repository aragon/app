import type { ButtonVariant } from '@aragon/gov-ui-kit';
import { useCallback } from 'react';
import { useFormContext } from 'react-hook-form';
import { useTranslations } from '../../translationsProvider';
import { useWizardContext } from './wizardProvider';

export interface IUseWizardFooterReturn {
    /**
     * Whether a submit has found errors that are not fixed yet: the submit button shows them (critical variant). The
     * errors themselves show at their fields, and a failed submit scrolls to the first.
     */
    displayValidationError: boolean;
    /**
     * Variant of the submit button.
     */
    submitVariant: ButtonVariant;
    /**
     * Label of the submit button.
     */
    submitLabel: string;
    /**
     * Help text to be displayed under the submit button at the end of the wizard.
     */
    submitHelpText?: string;
    /**
     * Callback to be triggered to navigate to a previous step.
     */
    onPreviousClick: () => void;
}

export const useWizardFooter = (): IUseWizardFooterReturn => {
    const { t } = useTranslations();
    const { submitLabel, hasNext, previousStep, submitHelpText } =
        useWizardContext();

    const { formState, clearErrors } = useFormContext();
    const { isSubmitted, errors } = formState;

    const displayValidationError =
        isSubmitted && Object.keys(errors).length > 0;

    const submitVariant = displayValidationError
        ? 'critical'
        : hasNext
          ? 'secondary'
          : 'primary';
    const processedSubmitLabel = hasNext
        ? t('app.shared.wizard.footer.next')
        : submitLabel;
    const processedSubmitHelpText = hasNext ? undefined : submitHelpText;

    const onPreviousClick = useCallback(() => {
        // Clear form errors when going on a previous step to avoid displaying validation error for next steps
        clearErrors();
        previousStep();
    }, [clearErrors, previousStep]);

    return {
        displayValidationError,
        submitVariant,
        submitLabel: processedSubmitLabel,
        submitHelpText: processedSubmitHelpText,
        onPreviousClick,
    };
};
