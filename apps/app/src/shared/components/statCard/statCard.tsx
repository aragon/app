import { Heading } from '@aragon/gov-ui-kit';

export interface IStatCardProps {
    /**
     * The value to display in the stat card.
     */
    value: string | number;
    /**
     * The label for the stat card.
     */
    label: string;
    /**
     * An optional suffix to display after the value.
     */
    suffix?: string;
}

// A leading number and the words after it ("2 months ago", "1.2K DEUS"): the number takes the stat size, the rest the
// suffix style, as the proposal stats already do.
const numberAndUnitRegex = /^([\d.,]+[KMBT]?)\s+(\S.*)$/;

export const StatCard: React.FC<IStatCardProps> = (props) => {
    const { suffix: suffixProp, label } = props;

    const split =
        suffixProp == null && typeof props.value === 'string'
            ? numberAndUnitRegex.exec(props.value)
            : null;
    const value = split ? split[1] : props.value;
    const suffix = split ? ` ${split[2]}` : suffixProp;

    return (
        <div className="flex flex-col gap-y-tight rounded-surface bg-surface-secondary p-inset-surface-flat--fixed-16">
            <Heading
                as="h3"
                className="type-numeric"
                typeClassName="type-stat--stat-card"
            >
                {value}
                {suffix && (
                    <span className="type-caption--framework-leading text-surface-secondary">
                        {suffix}
                    </span>
                )}
            </Heading>
            <p className="type-caption--compact-label text-surface-secondary">
                {label}
            </p>
        </div>
    );
};
