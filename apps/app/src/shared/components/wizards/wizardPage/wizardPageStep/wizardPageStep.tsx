import { Button, Dropdown, Heading, IconType } from '@aragon/gov-ui-kit';
import classNames from 'classnames';
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { useTranslations } from '@/shared/components/translationsProvider';
import {
    type IWizardStepProps,
    useWizardContext,
    useWizardFooter,
    Wizard,
} from '../../wizard';

export interface IWizardPageStepDropdownItem {
    /**
     * Label of the dropdown item.
     */
    label: string;
    /**
     * ID of the form to trigger the submit for.
     */
    formId?: string;
    /**
     * Function triggered on dropdown item click.
     */
    onClick?: () => void;
}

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
     * Instead of "Next" button, render a dropdown with given items.
     */
    nextDropdownItems?: IWizardPageStepDropdownItem[];
    /**
     * Disables the next button when set to true.
     */
    disableNext?: boolean;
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
        nextDropdownItems,
        disableNext = false,
        compactFooter = false,
        ...otherProps
    } = props;

    const { t } = useTranslations();

    const { hasPrevious } = useWizardContext();
    const { submitLabel, submitVariant, onPreviousClick, submitHelpText } =
        useWizardFooter();

    // The menu is controlled so a pick always closes it. A submit item keeps it open while it submits the form, so the
    // menu closes one frame later, at once (`flushSync`): its content, which holds the focus and blocks the page around
    // it while it is shown, is gone before a failed submit scrolls to and focuses the first error.
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const closeMenuAfterPick = () =>
        window.requestAnimationFrame(() =>
            flushSync(() => setIsMenuOpen(false)),
        );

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
                        {nextDropdownItems != null &&
                        nextDropdownItems.length > 0 ? (
                            <Dropdown.Container
                                disabled={disableNext}
                                label={submitLabel}
                                onOpenChange={setIsMenuOpen}
                                open={isMenuOpen}
                                size="lg"
                                variant={submitVariant}
                            >
                                {nextDropdownItems.map(
                                    ({ label, onClick, formId }) => (
                                        <Dropdown.Item
                                            formId={formId}
                                            key={label}
                                            onClick={() => {
                                                closeMenuAfterPick();
                                                onClick?.();
                                            }}
                                        >
                                            {label}
                                        </Dropdown.Item>
                                    ),
                                )}
                            </Dropdown.Container>
                        ) : (
                            <Button
                                disabled={disableNext}
                                iconRight={IconType.CHEVRON_RIGHT}
                                size="lg"
                                type="submit"
                                variant={submitVariant}
                            >
                                {submitLabel}
                            </Button>
                        )}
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
