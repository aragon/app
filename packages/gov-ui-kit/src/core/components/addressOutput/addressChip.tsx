import { truncateSourceLabel } from '../addressResolution';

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
        className="inline-flex shrink-0 items-center rounded-md bg-neutral-50 px-1.5 text-xs leading-normal text-neutral-600"
        data-testid="address-chip"
    >
        <bdi>{truncateSourceLabel(props.name)}</bdi>
    </span>
);
