import {
    AddressOutput,
    Avatar,
    addressName,
    addressUtils,
    Button,
    DataList,
    formatterUtils,
    IconType,
    NumberFormat,
} from '@aragon/gov-ui-kit';
import classNames from 'classnames';
import { useTranslations } from '@/shared/components/translationsProvider/translationsProvider';
import { ipfsUtils } from '@/shared/utils/ipfsUtils';
import type { IGauge } from '../../api/gaugeVoterService/domain';

export interface IGaugeVoterGaugeListItemStructureProps {
    /**
     * Gauge data to display.
     */
    gauge: IGauge;
    /**
     * Total voting power for the epoch for percentage calculation.
     */
    totalEpochVotingPower?: number;
    /**
     * Whether this gauge is currently selected for voting.
     */
    isSelected?: boolean;
    /**
     * Whether this gauge has already been voted on.
     */
    isVoted?: boolean;
    /**
     * Function to handle gauge selection/deselection.
     */
    onSelect: (gauge: IGauge) => void;
    /**
     * Function to handle viewing gauge details.
     */
    onViewDetails?: (gauge: IGauge) => void;
    /**
     * Whether the user is connected.
     */
    isUserConnected: boolean;
    /**
     * Whether voting is active.
     */
    isVotingPeriod: boolean;
    /**
     * Token symbol for voting power display.
     */
    tokenSymbol?: string;
    /**
     * User's formatted votes on this gauge (e.g., "1.5K").
     */
    formattedUserVotes: string;
    /**
     * Formatted total votes on gauge.
     */
    formattedTotalVotes: string;
    /**
     * Numeric value of total votes for percentage calculations.
     */
    totalVotesValue: number;
    /**
     * Whether the user's vote data is currently loading.
     */
    isUserVotesLoading: boolean;
}

export const GaugeVoterGaugeListItemStructure: React.FC<
    IGaugeVoterGaugeListItemStructureProps
> = (props) => {
    const {
        gauge,
        totalEpochVotingPower,
        isSelected,
        isVoted,
        onSelect,
        onViewDetails,
        isUserConnected,
        isVotingPeriod,
        tokenSymbol,
        formattedUserVotes,
        formattedTotalVotes,
        totalVotesValue,
        isUserVotesLoading,
    } = props;
    const { t } = useTranslations();

    const displayUserVotes = isUserConnected
        ? isUserVotesLoading
            ? '--'
            : formattedUserVotes === '0'
              ? t('app.plugins.gaugeVoter.gaugeVoterGaugeList.item.noVotes')
              : formattedUserVotes
        : '-';

    // Calculate percentage of total epoch voting power
    const totalEpochPower = totalEpochVotingPower ?? 0;
    const percentage =
        totalEpochPower > 0 ? totalVotesValue / totalEpochPower : 0;
    const formattedPercentage =
        totalEpochPower > 0 &&
        !Number.isNaN(percentage) &&
        Number.isFinite(percentage)
            ? formatterUtils.formatNumber(percentage, {
                  format: NumberFormat.PERCENTAGE_SHORT,
              })
            : null;

    const handleActionClick = (event: React.MouseEvent) => {
        event.stopPropagation();
        if (isVoted || isUserVotesLoading) {
            return;
        }

        onSelect(gauge);
    };

    const gaugeName = gauge.name ?? addressUtils.truncateAddress(gauge.address);
    const avatarFallback = (
        <span className="flex size-full items-center justify-center bg-accent-solid text-accent-inverse">
            {gaugeName.slice(0, 2).toUpperCase()}
        </span>
    );

    const actionButtonTranslationKey = isVoted
        ? 'voted'
        : isSelected
          ? 'selected'
          : 'select';

    const itemClassName = classNames(
        'flex flex-col gap-related--12-16 px-inset-item py-inset-item-flat md:min-h-20 md:flex-row md:items-center',
        {
            // Per-axis colours sort after the item's own border colour: they win at rest and on hover, not when pressed.
            // biome-ignore lint/plugin/noPrimitiveColors: no selected border role at primary-300 (border/surface/selected is primary-400)
            'border-x-primary-300 border-y-primary-300 hover:border-x-primary-300 hover:border-y-primary-300':
                isSelected,
        },
    );
    // Avatar created through the app should always be in ipfs://cid format, but there might be a case where avatar is set
    // as a regular URL.
    const { avatar } = gauge;
    const avatarSrc = avatar?.startsWith('http')
        ? avatar
        : ipfsUtils.cidToSrc(avatar);

    return (
        <DataList.Item
            className={itemClassName}
            onClick={() => onViewDetails?.(gauge)}
        >
            {/* Top section on mobile - Gauge info with border bottom */}
            <div className="flex min-w-0 grow items-center gap-related--12-16 border-b border-surface-secondary pb-inset-item-flat md:basis-0 md:border-b-0 md:pb-0">
                <Avatar
                    alt="Gauge icon"
                    fallback={avatarFallback}
                    responsiveSize={{ md: 'lg' }}
                    size="md"
                    src={avatarSrc}
                />
                {/* A named gauge shows its name and its address only: resolving that address would repeat a name. An
                 * unnamed one shows its address once, named by the address book. */}
                <div className="flex min-w-0 flex-1 flex-col gap-tight">
                    <p className="truncate type-title-item--framework-leading text-surface-primary">
                        {gauge.name ?? (
                            <AddressOutput address={gauge.address} />
                        )}
                    </p>
                    {gauge.name != null && (
                        <p className="truncate type-supporting--compact-detail text-surface-secondary">
                            <AddressOutput
                                address={gauge.address}
                                mode="address"
                                name={addressName(gauge.name, 'gauge')}
                            />
                        </p>
                    )}
                </div>
            </div>

            {/* Middle section on mobile - Total votes and Your votes side by side */}
            <div className="flex items-start justify-between gap-group md:contents">
                <div className="flex flex-col gap-tight md:grow md:basis-0 md:text-right">
                    <p className="type-caption--column-heading type-strong text-surface-secondary uppercase md:hidden">
                        {t(
                            'app.plugins.gaugeVoter.gaugeVoterGaugeList.heading.totalVotes',
                        )}
                    </p>
                    <p className="type-supporting--framework-leading-large text-surface-primary">
                        {formattedTotalVotes}{' '}
                        {t(
                            'app.plugins.gaugeVoter.gaugeVoterGaugeList.item.votes',
                        )}
                    </p>
                    <p className="type-supporting--compact-detail text-surface-secondary">
                        {formattedPercentage
                            ? `${formattedPercentage} of total`
                            : '-- of total'}
                    </p>
                </div>

                <div className="flex flex-col gap-tight text-right md:grow md:basis-0">
                    <p className="type-caption--column-heading type-strong text-surface-secondary uppercase md:hidden">
                        {t(
                            'app.plugins.gaugeVoter.gaugeVoterGaugeList.heading.yourVotes',
                        )}
                    </p>
                    <div className="flex min-h-11 flex-col items-end md:justify-center">
                        <div className="flex items-baseline justify-end gap-tight">
                            {displayUserVotes === '-' ||
                            displayUserVotes ===
                                t(
                                    'app.plugins.gaugeVoter.gaugeVoterGaugeList.item.noVotes',
                                ) ? (
                                <p className="text-right type-supporting--framework-leading-large text-surface-secondary">
                                    {displayUserVotes}
                                </p>
                            ) : (
                                <>
                                    <span className="type-supporting--framework-leading-large text-surface-primary">
                                        {displayUserVotes}
                                    </span>
                                    <span className="type-supporting--framework-leading text-surface-secondary">
                                        {tokenSymbol}
                                    </span>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Button section - full width on mobile */}
            <div className="flex w-full items-center justify-end md:w-36">
                <Button
                    className="w-full md:w-auto"
                    disabled={!isVotingPeriod || isUserVotesLoading}
                    iconLeft={
                        isVoted
                            ? IconType.CHECKMARK
                            : isSelected
                              ? IconType.CHECKMARK
                              : undefined
                    }
                    onClick={handleActionClick}
                    size="sm"
                    variant="secondary"
                >
                    {t(
                        `app.plugins.gaugeVoter.gaugeVoterGaugeList.item.${actionButtonTranslationKey}`,
                    )}
                </Button>
            </div>
        </DataList.Item>
    );
};
