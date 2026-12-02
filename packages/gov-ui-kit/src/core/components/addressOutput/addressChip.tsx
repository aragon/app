import { truncateSourceLabel } from '../addressResolution/addressLabelUtils';

export interface IAddressChipProps {
    /**
     * Name of the other workspace. Untrusted text, shown cut at 12 code points.
     */
    name: string;
}

/**
 * Marks a name that comes from another workspace: the workspace name on the background of the address field.
 */
export const AddressChip: React.FC<IAddressChipProps> = (props) => (
    <span
        aria-hidden={true}
        // biome-ignore lint/plugin/noPrimitiveTypography: 12px at every width, added with the address book after the migration; no role assigned yet
        className="inline-flex shrink-0 items-center rounded-md bg-surface-secondary px-inset-tight--fixed-6 text-xs leading-normal text-surface-secondary"
        data-testid="address-chip"
    >
        <bdi>{truncateSourceLabel(props.name)}</bdi>
    </span>
);
