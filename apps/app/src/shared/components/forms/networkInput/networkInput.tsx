import {
    Avatar,
    Dropdown,
    Icon,
    IconType,
    InputContainer,
} from '@aragon/gov-ui-kit';
import { Network } from '@/shared/api/daoService';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { useFormField } from '@/shared/hooks/useFormField';
import { networkUtils } from '@/shared/utils/networkUtils';
import type { INetworkInputProps } from './networkInput.api';

export type NetworkInputBaseForm = Record<string, Network | null>;

/**
 * Classes rendering a network tag. The `Tag` component is not used because it renders a div and the tag is rendered
 * inside paragraphs (see `Dropdown.Item`), where only phrasing content is valid.
 */
const networkTagClassName =
    'flex h-tag shrink-0 items-center rounded-round px-tag type-supporting bg-surface-tertiary text-surface-secondary';

/**
 * Networks selectable in the input, i.e. every supported network that is not disabled, ordered as defined on the
 * network definitions.
 */
const selectableNetworks = networkUtils
    .getSupportedNetworks()
    .filter((network) => !networkDefinitions[network].disabled)
    .sort(
        (networkA, networkB) =>
            networkDefinitions[networkA].order -
            networkDefinitions[networkB].order,
    );

export const NetworkInput: React.FC<INetworkInputProps> = (props) => {
    const {
        name,
        label,
        helpText,
        fieldPrefix,
        defaultValue,
        allNetworksLabel,
        disabled,
        onValueChange,
    } = props;

    const { t } = useTranslations();

    const fieldName = fieldPrefix ? `${fieldPrefix}.${name}` : name;

    const { value, onChange, ...networkField } = useFormField<
        NetworkInputBaseForm,
        typeof name
    >(name, {
        label: label ?? t('app.shared.networkInput.label'),
        fieldPrefix,
        // With the all-networks option, its value `null` is a choice like any network.
        rules: { required: allNetworksLabel == null },
        defaultValue:
            defaultValue === undefined
                ? Network.ETHEREUM_SEPOLIA
                : defaultValue,
        sanitizeOnBlur: false,
    });

    const handleNetworkSelect = (network: Network | null) => {
        onChange(network);
        onValueChange?.(network);
    };

    const selected = value == null ? undefined : networkDefinitions[value];
    const selectedName = selected?.name ?? allNetworksLabel;

    const getTagLabel = (params: { testnet?: boolean; beta?: boolean }) => {
        const { testnet, beta } = params;

        if (testnet) {
            return t('app.shared.networkInput.tag.testnet');
        }

        return beta ? t('app.shared.networkInput.tag.beta') : undefined;
    };

    return (
        <InputContainer
            helpText={helpText}
            id={fieldName}
            useCustomWrapper={true}
            {...networkField}
        >
            <Dropdown.Container
                align="start"
                className="w-full"
                customTrigger={
                    <button
                        aria-label={label ?? t('app.shared.networkInput.label')}
                        className="flex w-full cursor-pointer items-center gap-related rounded-control border border-surface-default bg-surface-primary px-control-lg py-control-lg text-left ring-accent-focus focus-ring hover:border-surface-hover focus:outline-hidden disabled:cursor-default disabled:bg-surface-disabled"
                        disabled={disabled}
                        type="button"
                    >
                        {selected == null ? (
                            <Icon
                                className="shrink-0 icon-surface-secondary"
                                icon={IconType.BLOCKCHAIN_BLOCKCHAIN}
                            />
                        ) : (
                            <Avatar
                                alt={selectedName}
                                className="shrink-0"
                                size="sm"
                                src={selected.logo}
                            />
                        )}
                        {/* The testnet/beta tag is only rendered on the dropdown items: on the trigger it competes
                         * with the network name for the little width the field has, and truncates it. */}
                        <span className="grow truncate type-control text-surface-primary">
                            {selectedName}
                        </span>
                        <Icon
                            className="shrink-0 icon-surface-secondary"
                            icon={IconType.CHEVRON_DOWN}
                        />
                    </button>
                }
            >
                {allNetworksLabel != null && (
                    <Dropdown.Item
                        onClick={() => handleNetworkSelect(null)}
                        selected={value == null}
                    >
                        <span className="flex items-center gap-related">
                            <Icon
                                className="icon-surface-secondary"
                                icon={IconType.BLOCKCHAIN_BLOCKCHAIN}
                            />
                            <span className="truncate">{allNetworksLabel}</span>
                        </span>
                    </Dropdown.Item>
                )}
                {selectableNetworks.map((network) => {
                    const {
                        name: networkName,
                        logo,
                        testnet,
                        beta,
                    } = networkDefinitions[network];
                    const tagLabel = getTagLabel({ testnet, beta });

                    return (
                        <Dropdown.Item
                            key={network}
                            onClick={() => handleNetworkSelect(network)}
                            selected={network === value}
                        >
                            {/* Dropdown.Item renders its children inside a paragraph, therefore only phrasing
                             * content is allowed here (no Tag component, which renders a div). */}
                            <span className="flex items-center gap-related">
                                <Avatar
                                    alt={networkName}
                                    size="sm"
                                    src={logo}
                                />
                                <span className="truncate">{networkName}</span>
                                {tagLabel != null && (
                                    <span className={networkTagClassName}>
                                        {tagLabel}
                                    </span>
                                )}
                            </span>
                        </Dropdown.Item>
                    );
                })}
            </Dropdown.Container>
        </InputContainer>
    );
};
