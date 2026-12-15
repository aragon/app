'use client';

import {
    addressUtils,
    CardEmptyState,
    useDebouncedValue,
} from '@aragon/gov-ui-kit';
import { useState } from 'react';
import { useWalletAccount } from '@/modules/application/hooks/useWalletAccount';
import type { IDao } from '@/shared/api/daoService';
import {
    DataListSelect,
    DataListSelectAddressView,
    type DataListSelectMode,
    type IDataListSelectAddressViewParams,
} from '@/shared/components/dataListSelect';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import {
    type IWorkspaceAccountInfo,
    useWorkspaceAccounts,
    WorkspaceAccountSuggestionRole,
} from '../../api/workspaceQueryService';
import type { IWorkspaceAccount } from '../../api/workspaceService';
import {
    WorkspaceSelectAccountDialogItem,
    WorkspaceSelectAccountDialogItemSkeleton,
} from '../../dialogs/workspaceSelectAccountDialog/workspaceSelectAccountDialogItem';
import {
    type IWorkspaceAccountLookupResult,
    useWorkspaceAccountLookup,
} from '../../hooks/useWorkspaceAccountLookup';
import { useWorkspaceAccountSuggestions } from '../../hooks/useWorkspaceAccountSuggestions';
import { useWorkspaceAccountNames } from '../../hooks/useWorkspaceAccountText';
import { useWorkspaceDaos } from '../../hooks/useWorkspaceDaos';
import { useWorkspaceSafeValuations } from '../../hooks/useWorkspaceSafeValuations';
import { workspaceUtils } from '../../utils/workspaceUtils';

export interface IWorkspaceAccountSelectProps {
    /**
     * Selected accounts.
     */
    value: IWorkspaceAccount[];
    /**
     * Callback called with the new selection.
     */
    onChange: (accounts: IWorkspaceAccount[]) => void;
    /**
     * Accounts the workspace already holds: always listed, checked, not selectable and last.
     */
    workspaceAccounts?: IWorkspaceAccount[];
    /**
     * View shown on mount.
     * @default list
     */
    initialMode?: DataListSelectMode;
    /**
     * Called on a switch between the list and the address view.
     */
    onModeChange?: (mode: DataListSelectMode) => void;
}

// Rows shown per page before "More", as in the design.
const accountPageSize = 12;

// On network and address, whatever the casing of the address or of a stored ID.
const isSameAccount = workspaceUtils.isSameNetworkAddress;

const lookupDebounceDelay = 300;

// The `.eth` check spares the costly ENS normalisation on every keystroke of a name search.
const isAddressOrEnsName = (search: string) =>
    addressUtils.isAddress(search) ||
    (search.trim().toLowerCase().endsWith('.eth') &&
        workspaceUtils.normalizeEnsName(search) != null);

interface IAccountOption {
    account: IWorkspaceAccount;
    dao?: IDao;
    accountInfo?: IWorkspaceAccountInfo;
    role?: WorkspaceAccountSuggestionRole;
}

/**
 * Multi-select of accounts to add to a workspace: the accounts the connected wallet deployed or belongs to, plus
 * any account looked up by address or ENS name on every network.
 */
export const WorkspaceAccountSelect: React.FC<IWorkspaceAccountSelectProps> = (
    props,
) => {
    const {
        value,
        onChange,
        workspaceAccounts = [],
        initialMode,
        onModeChange,
    } = props;

    const { t } = useTranslations();
    const { address } = useWalletAccount();
    const { suggestions, isPending } = useWorkspaceAccountSuggestions(address);
    // Accounts picked by address stay listed, so unchecking one does not make it disappear.
    const [addedOptions, setAddedOptions] = useState<IAccountOption[]>([]);

    const isSelected = (account: IWorkspaceAccount) =>
        value.some((selected) => isSameAccount(selected, account));
    const isInWorkspace = (account: IWorkspaceAccount) =>
        workspaceAccounts.some((held) => isSameAccount(held, account));

    const suggestedOptions: IAccountOption[] = suggestions;
    // The latest of every suggestion seen, so a selected one a refetch drops keeps its name, avatar and note.
    // Compared by reference, which the query keeps for unchanged suggestions.
    const [seenOptions, setSeenOptions] = useState<IAccountOption[]>([]);
    const newOptions = suggestedOptions.filter(
        (suggested) => !seenOptions.includes(suggested),
    );
    if (newOptions.length > 0) {
        setSeenOptions([
            ...seenOptions.filter(
                ({ account }) =>
                    !newOptions.some((option) =>
                        isSameAccount(option.account, account),
                    ),
            ),
            ...newOptions,
        ]);
    }
    const heldOptions: IAccountOption[] = workspaceAccounts
        .filter(
            (account) =>
                !suggestedOptions.some((option) =>
                    isSameAccount(option.account, account),
                ),
        )
        .map((account) => ({ account }));
    // Suggestions arrive ranked: accounts in the workspace go last, keeping that order, then the unsuggested ones.
    const rankedOptions = [
        ...suggestedOptions.filter(({ account }) => !isInWorkspace(account)),
        ...suggestedOptions.filter(({ account }) => isInWorkspace(account)),
        ...heldOptions,
    ];
    // Accounts added by address lead, as the user just picked them.
    const listedOptions = [
        ...addedOptions.filter(
            ({ account }) =>
                !rankedOptions.some((option) =>
                    isSameAccount(option.account, account),
                ),
        ),
        ...rankedOptions,
    ];
    const isListed = (account: IWorkspaceAccount) =>
        listedOptions.some((option) => isSameAccount(option.account, account));
    const isSeen = (account: IWorkspaceAccount) =>
        seenOptions.some((option) => isSameAccount(option.account, account));
    // Selected accounts never listed, e.g. one just created, stay listed once unticked, as added ones do.
    const [keptAccounts, setKeptAccounts] = useState<IWorkspaceAccount[]>([]);
    const newKeptAccounts = value.filter(
        (account) =>
            !(
                isListed(account) ||
                isSeen(account) ||
                keptAccounts.some((kept) => isSameAccount(kept, account))
            ),
    );
    if (newKeptAccounts.length > 0) {
        setKeptAccounts([...keptAccounts, ...newKeptAccounts]);
    }
    const unlistedAccounts = [
        ...value,
        ...keptAccounts.filter((account) => !isSelected(account)),
    ].filter((account) => !isListed(account));
    // They are named by the accounts API, whatever their type.
    const unseenAccounts = unlistedAccounts.filter(
        (account) => !isSeen(account),
    );
    const { data: unseenInfos } = useWorkspaceAccounts(
        {
            body: {
                accounts: unseenAccounts.map(({ network, address }) => ({
                    network,
                    address,
                })),
            },
        },
        { enabled: unseenAccounts.length > 0 },
    );
    // A refetch can drop a selected account from the suggestions: it stays listed, first, so it can be unticked.
    const options: IAccountOption[] = [
        ...unlistedAccounts.map(
            (account) =>
                seenOptions.find((option) =>
                    isSameAccount(option.account, account),
                ) ?? {
                    account,
                    accountInfo: workspaceUtils.findAccountInfo(
                        unseenInfos,
                        account,
                    ),
                },
        ),
        ...listedOptions,
    ];
    // The suggestions are read as one group once the list is complete, not from what the search shows, so typing never
    // sends another request to the paid provider behind it. Every other listed account (added by address, held,
    // kept) is read as a group of its own, so adding one never changes the key of the suggestions' values.
    const suggestedValuations = useWorkspaceSafeValuations({
        accounts: suggestions.map(({ account }) => account),
        enabled: !isPending,
    });
    const otherValuations = useWorkspaceSafeValuations({
        accounts: options
            .map(({ account }) => account)
            .filter(
                (account) =>
                    !suggestions.some((suggestion) =>
                        isSameAccount(suggestion.account, account),
                    ),
            ),
        enabled: !isPending,
    });
    const valuations = {
        ...suggestedValuations.valuations,
        ...otherValuations.valuations,
    };
    const isValuationPending =
        suggestedValuations.isPending || otherValuations.isPending;

    // DAO rows no suggestion describes (held, added by address, just created) read their DAO for name and avatar,
    // from the cache the workspace pages fill. Safes have no avatar source and show the Safe logo.
    const { daos } = useWorkspaceDaos(
        options
            .filter((option) => option.dao == null)
            .map(({ account }) => account),
    );
    const getDao = (option: IAccountOption) =>
        option.dao ?? daos[option.account.id];

    const toggle = (account: IWorkspaceAccount) =>
        onChange(
            isSelected(account)
                ? value.filter((selected) => !isSameAccount(selected, account))
                : [...value, account],
        );

    const handleLookupSelect = (
        result: IWorkspaceAccountLookupResult,
        onBack: () => void,
    ) => {
        const { account, accountInfo } = result;

        if (!options.some((option) => isSameAccount(option.account, account))) {
            setAddedOptions((current) => [
                ...current,
                { account, accountInfo },
            ]);
        }

        if (!(isSelected(account) || isInWorkspace(account))) {
            onChange([...value, account]);
        }

        onBack();
    };

    const getNote = (
        account: IWorkspaceAccount,
        role?: WorkspaceAccountSuggestionRole,
    ) => {
        if (isInWorkspace(account)) {
            return t('app.workspace.workspaceAccountSelect.note.inWorkspace');
        }

        if (role === WorkspaceAccountSuggestionRole.MEMBER) {
            return t('app.workspace.workspaceAccountSelect.note.member');
        }

        return undefined;
    };

    // What each option is called, for the search, as its row names it: your name, else the DAO's own, else the
    // address book's.
    const optionTexts = useWorkspaceAccountNames(
        options.map((option) => ({
            ...option.account,
            name: workspaceUtils.getDaoName(option.accountInfo, getDao(option)),
        })),
    );
    const optionTextOf = new Map(
        options.map((option, index) => [option, optionTexts[index]]),
    );

    const filterOption = (option: IAccountOption, search: string) => {
        const { account } = option;
        const lowerSearch = search.toLowerCase();
        const name = optionTextOf.get(option);

        return (
            (name?.toLowerCase().includes(lowerSearch) ?? false) ||
            networkDefinitions[account.network].name
                .toLowerCase()
                .includes(lowerSearch) ||
            (addressUtils.isAddress(search) &&
                addressUtils.isAddressEqual(account.address, search))
        );
    };

    return (
        <DataListSelect
            filterItem={filterOption}
            getItemKey={(option) => option.account.id}
            hasSearch={true}
            initialMode={initialMode}
            isAddressSearch={isAddressOrEnsName}
            items={options}
            itemsCount={options.length}
            labels={{
                entity: t('app.workspace.workspaceAccountSelect.entity'),
                searchPlaceholder: t(
                    'app.workspace.workspaceAccountSelect.searchPlaceholder',
                ),
                addAddress: t(
                    'app.workspace.workspaceAccountSelect.addAddress',
                ),
                addByAddress: t(
                    'app.workspace.workspaceAccountSelect.emptyState.addByAddress',
                ),
                emptyHeading: (search) =>
                    search === ''
                        ? t(
                              'app.workspace.workspaceAccountSelect.emptyState.noAccounts',
                          )
                        : t(
                              'app.workspace.workspaceAccountSelect.emptyState.heading',
                              { search },
                          ),
                emptyDescription: t(
                    'app.workspace.workspaceAccountSelect.emptyState.description',
                ),
            }}
            onModeChange={onModeChange}
            pageSize={accountPageSize}
            renderAddressView={(params) => (
                <WorkspaceAccountSelectAddressView
                    {...params}
                    getNote={(account) =>
                        getNote(account) ??
                        (isSelected(account)
                            ? t(
                                  'app.workspace.workspaceAccountSelect.note.selected',
                              )
                            : undefined)
                    }
                    isActive={(account) =>
                        isSelected(account) || isInWorkspace(account)
                    }
                    isInWorkspace={isInWorkspace}
                    isListed={(account) =>
                        options.some((option) =>
                            isSameAccount(option.account, account),
                        )
                    }
                    isListPending={isPending}
                    onSelect={handleLookupSelect}
                />
            )}
            renderItem={(option) => (
                <WorkspaceSelectAccountDialogItem
                    account={option.account}
                    accountInfo={option.accountInfo}
                    dao={getDao(option)}
                    isActive={
                        isSelected(option.account) ||
                        isInWorkspace(option.account)
                    }
                    isInWorkspace={isInWorkspace(option.account)}
                    isMultiSelect={true}
                    isValuationPending={isValuationPending}
                    note={getNote(option.account, option.role)}
                    onClick={() => toggle(option.account)}
                    valuation={valuations[option.account.id]}
                />
            )}
            SkeletonElement={WorkspaceSelectAccountDialogItemSkeleton}
            // A failed read is reported by `WorkspaceAccountSelectStatusAlert`, so the list keeps what it holds.
            state={
                isPending
                    ? options.length > 0
                        ? 'fetchingNextPage'
                        : 'loading'
                    : 'idle'
            }
        />
    );
};

interface IWorkspaceAccountSelectAddressViewProps
    extends IDataListSelectAddressViewParams {
    /**
     * Note of a result, e.g. "Selected".
     */
    getNote: (account: IWorkspaceAccount) => string | undefined;
    /**
     * Whether a result is selected.
     */
    isActive: (account: IWorkspaceAccount) => boolean;
    /**
     * Whether the workspace already holds a result.
     */
    isInWorkspace: (account: IWorkspaceAccount) => boolean;
    /**
     * Whether a result is in the list already.
     */
    isListed: (account: IWorkspaceAccount) => boolean;
    /**
     * Whether the list is still incomplete: results wait for it, as one may be in the list.
     */
    isListPending: boolean;
    /**
     * Callback called when a result is picked.
     */
    onSelect: (
        result: IWorkspaceAccountLookupResult,
        onBack: () => void,
    ) => void;
}

const WorkspaceAccountSelectAddressView: React.FC<
    IWorkspaceAccountSelectAddressViewProps
> = (props) => {
    const {
        initialAddress,
        onBack,
        getNote,
        isActive,
        isInWorkspace,
        isListed,
        isListPending,
        onSelect,
    } = props;

    const { t } = useTranslations();
    const [searchValue, setSearchValue] = useState(initialAddress);
    // Each lookup costs requests, so typing is looked up once it pauses.
    const [debouncedSearch] = useDebouncedValue(searchValue, {
        delay: lookupDebounceDelay,
    });
    // Waits for the complete list, so a listed account on an unread page still shows as in the list.
    const lookup = useWorkspaceAccountLookup(
        isListPending ? undefined : debouncedSearch,
    );
    // Only an address or ENS name is looked up: anything else, e.g. while deleting, shows nothing at once.
    const isSearchable = searchValue != null && isAddressOrEnsName(searchValue);
    const isLoading =
        isSearchable &&
        (lookup.isLoading || isListPending || debouncedSearch !== searchValue);
    // Hidden unless settled, so they never show for a value no longer typed.
    const { results, isNotFound, isError } =
        isSearchable && !isLoading
            ? lookup
            : { results: [], isNotFound: false, isError: false };
    // The lookup names the accounts but has no avatars, so the DAOs found are read for them.
    const { daos } = useWorkspaceDaos(results.map(({ account }) => account));

    return (
        <DataListSelectAddressView
            backLabel={t(
                'app.workspace.workspaceAccountSelect.addressView.back',
            )}
            entity={t('app.workspace.workspaceAccountSelect.entity')}
            isLoading={isLoading}
            onBack={onBack}
            onSearchValueChange={setSearchValue}
            placeholder={t(
                'app.workspace.workspaceAccountSelect.addressView.placeholder',
            )}
            searchValue={searchValue}
        >
            {isLoading && <WorkspaceSelectAccountDialogItemSkeleton />}
            {results.map((result) => {
                const { account } = result;
                // Accounts in the workspace keep their own note.
                const isInList = !isInWorkspace(account) && isListed(account);

                return (
                    <WorkspaceSelectAccountDialogItem
                        account={account}
                        accountInfo={result.accountInfo}
                        dao={daos[account.id]}
                        hideCheckbox={isInList}
                        isActive={isActive(account)}
                        isInWorkspace={isInWorkspace(account)}
                        isMultiSelect={true}
                        key={account.id}
                        note={
                            isInList
                                ? t(
                                      'app.workspace.workspaceAccountSelect.note.inList',
                                  )
                                : getNote(account)
                        }
                        onClick={() => onSelect(result, onBack)}
                    />
                );
            })}
            {isNotFound && (
                <CardEmptyState
                    description={t(
                        'app.workspace.workspaceAccountSelect.addressView.notFound.description',
                    )}
                    heading={t(
                        'app.workspace.workspaceAccountSelect.addressView.notFound.heading',
                    )}
                    isStacked={false}
                    objectIllustration={{ object: 'NOT_FOUND' }}
                />
            )}
            {isError && (
                <CardEmptyState
                    description={t(
                        'app.workspace.workspaceAccountSelect.addressView.error.description',
                    )}
                    heading={t(
                        'app.workspace.workspaceAccountSelect.addressView.error.heading',
                    )}
                    isStacked={false}
                    objectIllustration={{ object: 'ERROR' }}
                />
            )}
        </DataListSelectAddressView>
    );
};
