import { Button, Heading, IconType } from '@aragon/gov-ui-kit';
import classNames from 'classnames';
import type { ReactNode } from 'react';
import { useTranslations } from '@/shared/components/translationsProvider';
import {
    type IWizardStepProps,
    useWizardContext,
    useWizardFooter,
    Wizard,
} from '../../wizard';

export interface IWizardPageStepProps extends IWizardStepProps {
    /**
     * Title of the step.
     */
    title: string;
    /**
     * Description of the step.
     */
    description: string;
    /**
     * Disables the next button when set to true.
     */
    disableNext?: boolean;
    /**
     * More buttons of the step, shown left of its next button.
     */
    footerTools?: ReactNode;
    /**
     * Puts Back and Next one section gap (40px on desktop) under the content, not a layout gap: for a step that ends
     * with a large zone of its own, such as the "Add action" zone of the action composer.
     * @default false
     */
    compactFooter?: boolean;
}

export const WizardPageStep: React.FC<IWizardPageStepProps> = (props) => {
    const {
        title,
        description,
        children,
        className,
        disableNext = false,
        compactFooter = false,
        footerTools,
        ...otherProps
    } = props;

    const { t } = useTranslations();

    const { hasNext, hasPrevious } = useWizardContext();
    const { submitLabel, submitVariant, onPreviousClick, submitHelpText } =
        useWizardFooter();

    return (
        <Wizard.Step
            className={classNames(
                'flex h-full flex-col justify-between',
                compactFooter ? 'gap-section-stepped' : 'gap-layout',
                className,
            )}
            {...otherProps}
        >
            <div className="flex flex-col gap-section-stepped--24-48">
                <div className="flex flex-col gap-related--fixed-8">
                    <Heading as="h1" typeClassName="type-title-page">
                        {title}
                    </Heading>
                    <p className="type-body text-surface-secondary">
                        {description}
                    </p>
                </div>
                {children}
            </div>
            <div className="flex flex-col gap-section">
                <div className="flex flex-col gap-related">
                    <div className="flex flex-row justify-between">
                        <Button
                            className={hasPrevious ? undefined : 'invisible'}
                            iconLeft={IconType.CHEVRON_LEFT}
                            onClick={onPreviousClick}
                            size="lg"
                            variant="tertiary"
                        >
                            {t('app.shared.wizardPage.step.back')}
                        </Button>
                        <div className="flex flex-row gap-related">
                            {footerTools}
                            <Button
                                disabled={disableNext}
                                // The arrow leads to the next step: a final submit goes nowhere, so it has none.
                                iconRight={
                                    hasNext ? IconType.CHEVRON_RIGHT : undefined
                                }
                                size="lg"
                                type="submit"
                                variant={submitVariant}
                            >
                                {submitLabel}
                            </Button>
                        </div>
                    </div>
                    {submitHelpText && (
                        <p className="text-right type-supporting--compact-meta text-surface-secondary">
                            {submitHelpText}
                        </p>
                    )}
                </div>
            </div>
        </Wizard.Step>
    );
};
