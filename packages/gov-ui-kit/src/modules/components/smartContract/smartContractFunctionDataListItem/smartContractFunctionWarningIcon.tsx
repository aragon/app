import { Icon, IconType, Tooltip } from '../../../../core';

export interface ISmartContractFunctionWarningIconProps {
    /**
     * What the warning is about, read as the name of the icon and shown as its tooltip.
     */
    label?: string;
}

/**
 * The warning icon beside the name of a function. Internal to the kit.
 */
export const SmartContractFunctionWarningIcon: React.FC<ISmartContractFunctionWarningIconProps> = (props) => {
    const { label } = props;

    const icon = <Icon className="icon-warning-primary" icon={IconType.WARNING} size="md" />;

    if (label == null) {
        return icon;
    }

    return (
        <Tooltip content={label} triggerAsChild={true}>
            <span aria-label={label} className="inline-flex shrink-0" role="img">
                {icon}
            </span>
        </Tooltip>
    );
};
