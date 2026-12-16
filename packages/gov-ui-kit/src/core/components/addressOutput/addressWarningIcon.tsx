import { Icon, IconType } from '../icon';

export interface IAddressWarningIconProps {
    /**
     * The warning, read as the icon's name and shown as its tooltip.
     */
    label: string;
}

/**
 * The warning icon beside a name: in the warning colour, with the warning as its accessible name and title.
 */
export const AddressWarningIcon: React.FC<IAddressWarningIconProps> = ({ label }) => (
    <span aria-label={label} className="inline-flex shrink-0 text-warning-primary" role="img" title={label}>
        <Icon icon={IconType.WARNING} size="sm" />
    </span>
);
