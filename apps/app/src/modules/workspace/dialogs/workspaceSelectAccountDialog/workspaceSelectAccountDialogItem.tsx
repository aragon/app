import {
    AddressOutput,
    addressName,
    addressUtils,
    Checkbox,
    DataList,
    formatterUtils,
    type IDataListItemProps,
    NumberFormat,
    StateSkeletonBar,
    StateSkeletonCircular,
    Tag,
} from '@aragon/gov-ui-kit';
import classNames from 'classnames';
import { useCurrentWorkspace } from '@/modules/addressBook/hooks/useCurrentWorkspace';
import type { IDao } from '@/shared/api/daoService';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import {
    type IWorkspaceAccountInfo,
    type IWorkspaceAccountValuation,
    WorkspaceAccountValuationStatus,
} from '../../api/workspaceQueryService';
import {
    type IWorkspaceAccount,
    WorkspaceAccountType,
} from '../../api/workspaceService';
import { WorkspaceAccountAvatar } from '../../components/workspaceAccountAvatar';
import { useWorkspaceAccountRowName } from '../../hooks/useWorkspaceAccountText';
import { workspaceAliasUtils } from '../../utils/workspaceAliasUtils';

export type IWorkspaceSelectAccountDialogItemProps = IDataListItemProps & {
    /**
     * Account of the workspace to display.
     */
    account: IWorkspaceAccount;
    /**
     * DAO of the account, used for its indexed name and avatar. Undefined for accounts that are not DAOs.
     */
    dao?: IDao;
    /**
     * Account as resolved by the accounts API, used to name accounts that are not DAOs.
     */
    accountInfo?: IWorkspaceAccountInfo;
    /**
     * Renders a checkbox, for selecting several accounts, in place of the account type.
     */
    isMultiSelect?: boolean;
    /**
     * Value of a Safe, displayed before the note in multi-select mode when it could be read. Nothing shows for a
     * value that is missing, unsupported or unavailable.
     */
    valuation?: IWorkspaceAccountValuation;
    /**
     * Whether values are still being read: a Safe without a value yet shows a placeholder.
     */
    isValuationPending?: boolean;
    /**
     * Short note displayed before the checkbox in multi-select mode, e.g. "Member".
     */
    note?: string;
    /**
     * Hides the checkbox in multi-select mode, leaving the note, e.g. for an account listed elsewhere.
     */
    hideCheckbox?: boolean;
    /**
     * Renders the account as selected when set to true.
     */
    isActive?: boolean;
    /**
     * Renders the account as not selectable, dimmed, when set to true.
     */
    isDisabled?: boolean;
    /**
     * Renders the account as already in the workspace: checked, not selectable and not dimmed.
     */
    isInWorkspace?: boolean;
    /**
     * Displays a help text that the connected user cannot act on this account.
     */
    showNotEligibleHelpText?: boolean;
};

/**
 * Selectable row of the `WorkspaceSelectAccountDialog`.
 *
 * It is the selectable counterpart of the `WorkspaceAccountItem` card of the workspace overview: the rows of a
 * selection dialog are data-list items, which carry the click and the active state, exactly as the process rows
 * of the `SelectPluginDialog` do.
 *
 * A disabled row is styled and dimmed as `ProcessDataListItem` does for a process the user may not create
 * proposals for, so both selection dialogs read the same way.
 */
export const WorkspaceSelectAccountDialogItem: React.FC<
    IWorkspaceSelectAccountDialogItemProps
> = (props) => {
    const {
        account,
        dao,
        accountInfo,
        isMultiSelect,
        valuation,
        isValuationPending,
        note,
        hideCheckbox,
        isActive,
        isDisabled,
        isInWorkspace,
        showNotEligibleHelpText,
        ...otherProps
    } = props;

    const { t } = useTranslations();

    const { type, address, network } = account;
    const isDao = type === WorkspaceAccountType.DAO;
    const chainId = networkDefinitions[network].id;

    const networkName = networkDefinitions[network].name;
    // The checkbox is named in plain text: the short address is a string here.
    const shortAddress = addressUtils.truncateAddress(address);

    const { entityName, isNamed, nameText } = useWorkspaceAccountRowName(
        account,
        accountInfo,
        dao,
    );
    const alias = workspaceAliasUtils.find(
        useCurrentWorkspace()?.aliases,
        address,
        network,
    );
    const avatar = dao?.avatar ?? alias?.avatar;

    // Only a Safe on a mainnet is valued: DAOs are indexed, and a testnet has no value, so neither waits for one.
    const isValued = !(isDao || networkDefinitions[network].testnet);
    const tvl =
        valuation?.status === WorkspaceAccountValuationStatus.AVAILABLE
            ? valuation.tvl?.usd
            : undefined;
    const tvlText =
        tvl == null
            ? undefined
            : formatterUtils.formatNumber(tvl, {
                  format: NumberFormat.FIAT_TOTAL_SHORT,
              });
    const isTvlPending = isValued && isValuationPending && valuation == null;

    const checkboxLabel =
        nameText == null
            ? `${shortAddress}, ${networkName}`
            : `${nameText}, ${networkName}, ${shortAddress}`;

    return (
        <DataList.Item
            className={classNames('px-inset-item py-inset-item--12-16', {
                // Checked but not highlighted: the user did not pick it.
                'border-surface-selected shadow-raised-accent-strong! hover:border-surface-selected':
                    isActive && !isInWorkspace,
                'border-surface-disabled-item bg-surface-secondary': isDisabled,
                // The kit drops the hover without a click handler; kept so these rows read like the others.
                'hover:border-surface-hover hover:shadow-raised-strong':
                    isInWorkspace,
            })}
            {...otherProps}
            {...(isDisabled || isInWorkspace ? { onClick: undefined } : {})}
        >
            <div className="flex flex-col gap-related">
                <div
                    className={classNames('flex items-center gap-related', {
                        'opacity-60': isDisabled,
                    })}
                >
                    <WorkspaceAccountAvatar
                        avatar={avatar}
                        name={nameText}
                        network={network}
                        type={type}
                    />
                    <div className="flex min-w-0 grow flex-col gap-tight">
                        <span className="truncate type-title-item--compact-card text-surface-primary">
                            {/* An unnamed account's popover trigger is a button, which the row lifts above its overlay. */}
                            <AddressOutput
                                address={address}
                                chainId={chainId}
                                name={addressName(entityName, 'osx')}
                                popover={!isNamed}
                            />
                        </span>
                        {/* An unnamed account is titled by its address, so only the network shows here. */}
                        <span className="flex min-w-0 items-baseline gap-tight--fixed-6 type-supporting--compact-meta">
                            <span className="shrink-0 text-surface-primary">
                                {networkName}
                            </span>
                            {isNamed && (
                                <span className="truncate text-surface-secondary">
                                    {/* A button, which the row lifts above its click overlay. */}
                                    <AddressOutput
                                        address={address}
                                        chainId={chainId}
                                        mode="address"
                                        name={addressName(entityName, 'osx')}
                                    />
                                </span>
                            )}
                        </span>
                    </div>
                    {isMultiSelect ? (
                        <div className="flex shrink-0 items-center gap-related">
                            {isTvlPending && (
                                <span aria-busy="true" role="status">
                                    <StateSkeletonBar size="lg" width="4rem" />
                                </span>
                            )}
                            {tvlText != null && (
                                <span className="type-control-sm text-surface-primary">
                                    {t(
                                        'app.workspace.workspaceSelectAccountDialogItem.tvl',
                                        { value: tvlText },
                                    )}
                                </span>
                            )}
                            {note != null && (
                                <span className="type-control-sm text-surface-secondary">
                                    {note}
                                </span>
                            )}
                            {/* Sits beside the row's overlay button, not inside it, so both toggle the selection. */}
                            {!hideCheckbox && (
                                <Checkbox
                                    aria-label={checkboxLabel}
                                    checked={isActive ?? false}
                                    disabled={isDisabled || isInWorkspace}
                                    label=""
                                    onCheckedChange={() =>
                                        (
                                            otherProps.onClick as
                                                | (() => void)
                                                | undefined
                                        )?.()
                                    }
                                />
                            )}
                        </div>
                    ) : (
                        <Tag
                            className="shrink-0"
                            label={t(
                                `app.workspace.workspaceSelectAccountDialogItem.type.${isDao ? 'dao' : 'safe'}`,
                            )}
                            variant={isDao ? 'primary' : 'neutral'}
                        />
                    )}
                </div>
                {showNotEligibleHelpText && (
                    <div className="type-supporting--framework-leading text-surface-tertiary-hint">
                        {t(
                            'app.workspace.workspaceSelectAccountDialogItem.notEligible',
                        )}
                    </div>
                )}
            </div>
        </DataList.Item>
    );
};

/**
 * Loading placeholder of a `WorkspaceSelectAccountDialogItem`: the avatar and the two text lines.
 */
export const WorkspaceSelectAccountDialogItemSkeleton: React.FC = () => (
    <div
        aria-busy="true"
        className="flex items-center gap-related px-inset-item py-inset-item--12-16"
        role="status"
    >
        <StateSkeletonCircular size="md" />
        <div className="flex grow flex-col gap-related--fixed-8">
            <StateSkeletonBar size="lg" width="45%" />
            <StateSkeletonBar width="30%" />
        </div>
    </div>
);
