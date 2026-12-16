import {
    AddressOutput,
    Avatar,
    addressName,
    Button,
    DataList,
    formatterUtils,
    IconType,
    InputNumber,
    NumberFormat,
} from '@aragon/gov-ui-kit';
import { formatUnits, parseUnits } from 'viem';

const WEIGHT_PRECISION = 2;

const WEIGHT_MAX = 1000;

export interface IGaugeVoterVoteDialogItemProps {
    /**
     * The gauge address.
     */
    gaugeAddress: string;
    /**
     * The gauge name.
     */
    gaugeName?: string | null;
    /**
     * The gauge avatar URL.
     */
    gaugeAvatar?: string | null;
    /**
     * The current relative weight for this gauge (scaled by 10^WEIGHT_PRECISION).
     */
    weight: bigint;
    /**
     * This row's share as a percentage (e.g. 33.34), already adjusted by Hamilton's
     * largest-remainder method so the set sums to 100. `null` means no share line.
     */
    displayShare: number | null;
    /**
     * Total voting power available to the user.
     */
    totalVotingPower: number;
    /**
     * Token symbol for display.
     */
    tokenSymbol?: string;
    /**
     * Handler for updating the vote weight.
     */
    onUpdateWeight: (gaugeAddress: string, weight: bigint) => void;
    /**
     * Handler for removing this gauge from the vote list.
     */
    onRemove: (gaugeAddress: string) => void;
}

export const GaugeVoterVoteDialogItem: React.FC<
    IGaugeVoterVoteDialogItemProps
> = (props) => {
    const {
        gaugeAddress,
        gaugeName,
        gaugeAvatar,
        weight,
        displayShare,
        totalVotingPower,
        tokenSymbol,
        onUpdateWeight,
        onRemove,
    } = props;

    const displayGaugeName = gaugeName ?? gaugeAddress;
    // A blank name counts as none.
    const ownName = gaugeName?.trim() || undefined;
    const avatarFallback = (
        <span className="flex size-full items-center justify-center bg-accent-solid text-accent-inverse">
            {displayGaugeName.slice(0, 2).toUpperCase()}
        </span>
    );

    const calculatedVotes =
        displayShare != null ? (displayShare / 100) * totalVotingPower : 0;
    const displayVotes = formatterUtils.formatNumber(calculatedVotes, {
        format: NumberFormat.TOKEN_AMOUNT_SHORT,
    });

    const showTokenAmount =
        weight > BigInt(0) && displayVotes && displayVotes !== '0';

    return (
        <DataList.Item className="relative flex flex-col gap-group rounded-xl border border-surface-secondary bg-surface-primary p-inset-item-flat--fixed-16 md:flex-row md:items-center md:justify-between">
            {/* biome-ignore lint/plugin/noPrimitiveSpacing: room for the absolute remove button on phones */}
            <div className="b-0 flex flex-1 items-center gap-related border-b border-surface-secondary pr-10 pb-inset-item-flat--fixed-16 md:border-b-0 md:border-none md:pr-0 md:pb-0">
                {gaugeAvatar && (
                    <Avatar
                        alt={displayGaugeName}
                        fallback={avatarFallback}
                        responsiveSize={{ md: 'lg' }}
                        size="md"
                        src={gaugeAvatar}
                    />
                )}
                {/* A named gauge shows its name, then its short address; an unnamed one shows its address, named by the
                 * address book. */}
                <div className="flex min-w-0 flex-1 flex-col gap-tight">
                    {ownName != null && (
                        <span className="truncate type-title-item--document-default text-surface-primary">
                            {ownName}
                        </span>
                    )}
                    <AddressOutput
                        address={gaugeAddress}
                        mode={ownName != null ? 'address' : 'auto'}
                        name={addressName(ownName, 'gauge')}
                    />
                </div>
            </div>
            <div className="flex flex-col gap-related md:flex-row md:items-center md:self-end">
                <div className="flex flex-col items-end md:w-32">
                    {displayShare != null && (
                        <span className="type-supporting--body-size type-strong text-surface-primary">
                            {displayShare.toFixed(2)}%
                        </span>
                    )}
                    {showTokenAmount && (
                        <span className="type-supporting--compact-detail text-surface-secondary">
                            {displayVotes} {tokenSymbol}
                        </span>
                    )}
                </div>

                <InputNumber
                    className="w-full md:w-40 md:flex-initial"
                    max={WEIGHT_MAX}
                    min={0}
                    onChange={(value) => {
                        const parsed = parseUnits(
                            value || '0',
                            WEIGHT_PRECISION,
                        );
                        const capped =
                            parsed >
                            parseUnits(String(WEIGHT_MAX), WEIGHT_PRECISION)
                                ? parseUnits(
                                      String(WEIGHT_MAX),
                                      WEIGHT_PRECISION,
                                  )
                                : parsed;
                        onUpdateWeight(gaugeAddress, capped);
                    }}
                    value={formatUnits(weight, WEIGHT_PRECISION)}
                />

                <Button
                    aria-label="Remove gauge"
                    className="absolute top-4 right-4 md:static md:inline-flex"
                    iconLeft={IconType.CLOSE}
                    onClick={() => onRemove(gaugeAddress)}
                    size="sm"
                    variant="tertiary"
                />
            </div>
        </DataList.Item>
    );
};
