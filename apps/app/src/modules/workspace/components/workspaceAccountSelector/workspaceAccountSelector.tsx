'use client';

import {
    AddressOutput,
    type AvatarSize,
    DaoAvatar,
    Dropdown,
    Icon,
    IconType,
} from '@aragon/gov-ui-kit';
import classNames from 'classnames';
import { usePathname } from 'next/navigation';
import { cloneElement, useMemo } from 'react';
import safeWallet from '@/assets/images/safeWallet.png';
import {
    navigationMenuClassNames,
    navigationMenuTriggerClassNames,
} from '@/shared/components/navigation';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { ipfsUtils } from '@/shared/utils/ipfsUtils';
import {
    type IWorkspaceAccount,
    useWorkspace,
    WorkspaceAccountType,
} from '../../api/workspaceService';
import {
    type IWorkspaceAccountOption,
    useWorkspaceAccountOptions,
} from '../../hooks/useWorkspaceAccountOptions';
import { useWorkspaceAddAccountsDialog } from '../../hooks/useWorkspaceAddAccountsDialog';
import { useWorkspaceDaos } from '../../hooks/useWorkspaceDaos';
import { useWorkspaceUrlParams } from '../../hooks/useWorkspaceUrlParams';
import { workspaceAliasUtils } from '../../utils/workspaceAliasUtils';
import { workspaceUrlUtils } from '../../utils/workspaceUrlUtils';
import { workspaceUtils } from '../../utils/workspaceUtils';
import { WorkspaceAccountAvatar } from '../workspaceAccountAvatar';
import { WorkspaceMenuItem } from '../workspaceMenuItem';

export interface IWorkspaceAccountSelectorProps {
    /**
     * ID of the workspace whose accounts are displayed.
     */
    workspaceId: string;
    /**
     * Additional class names of the trigger.
     */
    className?: string;
}

/**
 * Section opened when the current page belongs to none, or when the new scope lacks it.
 */
const fallbackSection = 'overview';

/**
 * Global account selector of the workspace pages, displaying the avatar and name of every account option. Its trigger
 * is a full-width row, rendered in the sidebar and in the navigation dialog.
 *
 * Every option is a link to the same section under another scope, not a piece of state: the scope lives on the URL,
 * so switching account is a navigation. On an account page it opens the parent section (a proposal → proposals, a
 * member → members, anything else → overview), as the page account stays what it is whatever the scope.
 *
 * Options render through the app's `next/link`, so they open in a new tab, show their target on hover, read as links
 * to a screen reader and navigate client-side. A full page load would discard the workspace registry, which cannot be
 * read during a server render, and blank every switch behind `WorkspaceGate`'s spinner.
 */
export const WorkspaceAccountSelector: React.FC<
    IWorkspaceAccountSelectorProps
> = (props) => {
    const { workspaceId, className } = props;

    const { t } = useTranslations();
    const pathname = usePathname();
    const { ws } = useWorkspaceUrlParams();

    const { options, activeOption } = useWorkspaceAccountOptions();

    const { data: workspace } = useWorkspace({
        urlParams: { id: workspaceId },
    });

    // The registry stores no avatar for DAO accounts, so it is read from the DAOs, which are cached app-wide. Read
    // for every option rather than the workspace accounts, so an external DAO account gets its avatar too.
    const optionAccounts = useMemo(
        () => options.flatMap((option) => option.account ?? []),
        [options],
    );
    const { daos } = useWorkspaceDaos(optionAccounts);

    // The section of the page, or its parent section on an account page: the page account is not the scope, so a new
    // scope leaves the account page for the section it belongs to. A section some scopes lack (proposals) opens on the
    // overview for them. The workspace page itself is kept, with the new scope.
    const pathWorkspaceId = workspaceUrlUtils.getPathWorkspaceId(pathname);
    const section =
        workspaceUrlUtils.getPathSection(pathname) ?? fallbackSection;
    const optionLinks = useMemo(
        () =>
            options.map((option) => {
                const scope = option.isAllAccounts ? undefined : option.id;

                if (pathWorkspaceId != null) {
                    return {
                        option,
                        url: workspaceUrlUtils.getWorkspacePageUrl(
                            pathWorkspaceId,
                            'settings',
                            { scope },
                        ),
                    };
                }

                const isServed = workspaceUtils.isSectionServed(section, {
                    isAllAccounts: option.isAllAccounts,
                    accountType: option.account?.type,
                });

                // Built afresh, so the filters of the previous scope are dropped.
                return {
                    option,
                    url: workspaceUrlUtils.getSectionUrl(
                        isServed ? section : fallbackSection,
                        { ws, scope },
                    ),
                };
            }),
        [options, pathWorkspaceId, section, ws],
    );

    const handleAddAccounts = useWorkspaceAddAccountsDialog(workspaceId);

    // Hidden while nothing is known yet — before the workspace read only the aggregated option exists — then shown
    // even for a workspace holding no account: its Add account item is how one gets added from here.
    if (workspace == null && options.length <= 1) {
        return null;
    }

    // A DAO's avatar comes from the indexed DAO (the registry stores none), a Safe's from your name for it.
    const getAccountAvatar = (account?: IWorkspaceAccount) =>
        account?.type === WorkspaceAccountType.DAO
            ? daos[account.id]?.avatar
            : workspaceAliasUtils.find(
                  workspace?.aliases,
                  account?.address,
                  account?.network,
              )?.avatar;

    // The stack clones kit avatars, so it can't take WorkspaceAccountAvatar and resolves the Safe logo itself.
    const getStackAvatar = (account?: IWorkspaceAccount) => {
        const src = ipfsUtils.cidToSrc(getAccountAvatar(account));

        return account?.type === WorkspaceAccountType.SAFE
            ? (src ?? safeWallet.src)
            : src;
    };

    // The account's own name, undefined when unnamed: an avatar then shows no initials of an address.
    const getName = (option?: IWorkspaceAccountOption) =>
        option?.hasName ? option.label : undefined;

    const accountAvatars = options
        .filter((option) => !option.isAllAccounts && !option.isExternal)
        .map((option) => (
            <DaoAvatar
                key={option.id}
                name={getName(option)}
                src={getStackAvatar(option.account)}
            />
        ));
    // Both the trigger and menu reserve the same width for the auto-sized stack. A lone avatar takes the given size
    // instead of the stack's `md`, so it matches the account rows beside it.
    // All accounts in the space of one avatar (32px in the trigger, 24px in the menu): the first account at the top
    // left, the second at the bottom right cut out by a ring in the surface colour, and from three accounts on a count
    // in the second place. So the trigger lines up with the workspace selector above it, however many accounts there
    // are.
    const renderAllAccountsAvatar = (singleSize: AvatarSize = 'md') => {
        if (accountAvatars.length === 0) {
            return (
                <DaoAvatar
                    aria-hidden={true}
                    className="shrink-0"
                    name={workspace?.name}
                    size={singleSize}
                    src={ipfsUtils.cidToSrc(workspace?.avatar)}
                />
            );
        }
        if (accountAvatars.length === 1) {
            return (
                <span aria-hidden={true} className="flex shrink-0">
                    {cloneElement(accountAvatars[0], { size: singleSize })}
                </span>
            );
        }
        const isLarge = singleSize === 'md';
        const slotClassName = classNames(
            'absolute flex items-center justify-center overflow-hidden rounded-round [&>*]:size-full!',
            isLarge ? 'size-5' : 'size-4',
        );
        const extraCount = accountAvatars.length - 1;

        return (
            <span
                aria-hidden={true}
                className={classNames(
                    'relative shrink-0',
                    isLarge ? 'size-8' : 'size-6',
                )}
            >
                <span className={classNames(slotClassName, 'top-0 left-0')}>
                    {accountAvatars[0]}
                </span>
                <span
                    className={classNames(
                        slotClassName,
                        'right-0 bottom-0 ring-2 ring-(--guk-bg-surface-default) group-hover:ring-(--guk-bg-surface-hover)',
                        {
                            'bg-surface-tertiary text-surface-primary':
                                extraCount > 1,
                        },
                    )}
                >
                    {extraCount > 1 ? (
                        // biome-ignore lint/plugin/noPrimitiveTypography: a count inside a 16-20px avatar slot is set by the slot, not a type role
                        <span className="flex items-center justify-center text-[10px] leading-none font-medium">
                            +{extraCount}
                        </span>
                    ) : (
                        accountAvatars[1]
                    )}
                </span>
            </span>
        );
    };
    // The first line of an option. An unnamed account is shown by its address alone, named by the address book. Plain
    // text, with no popover: the selector is a menu, and a popover would open on top of it.
    const getOptionLabel = (option?: IWorkspaceAccountOption) =>
        option?.account == null || option.hasName ? (
            option?.label
        ) : (
            <AddressOutput
                address={option.account.address}
                chainId={networkDefinitions[option.account.network].id}
                popover={false}
            />
        );

    // The second line. All accounts counts the accounts of the workspace. A named account shows its plain short address
    // (resolving it would repeat the name), an unnamed one its network, so every choice takes two lines.
    const getOptionDescription = (option: IWorkspaceAccountOption) => {
        if (option.isAllAccounts) {
            return workspace == null
                ? undefined
                : t(
                      workspaceUtils.getAccountCountKey(
                          workspace.accounts.length,
                      ),
                      { count: workspace.accounts.length },
                  );
        }

        if (option.account == null) {
            return;
        }

        return option.hasName ? (
            <AddressOutput
                address={option.account.address}
                chainId={networkDefinitions[option.account.network].id}
                mode="address"
                popover={false}
            />
        ) : (
            networkDefinitions[option.account.network].name
        );
    };

    // The button shows the second line of an account only: "All accounts" stands alone there.
    const activeAccountDescription =
        activeOption == null || activeOption.isAllAccounts
            ? undefined
            : getOptionDescription(activeOption);

    return (
        <Dropdown.Container
            align="start"
            constrainContentWidth={false}
            contentClassNames={navigationMenuClassNames}
            customTrigger={
                <button
                    className={classNames(
                        navigationMenuTriggerClassNames,
                        // Laid out like a data list row: 16 at the sides, 16 between avatar and text. Both sidebar
                        // triggers are fixed at 64px, so one line and two lines (40px) end up the same height.
                        'h-16 gap-related--12-16! p-inset-item-flat--fixed-16! shadow-raised',
                        className,
                    )}
                    type="button"
                >
                    <span className="flex shrink-0 items-center">
                        {activeOption?.isAllAccounts ? (
                            renderAllAccountsAvatar()
                        ) : (
                            // Unbadged, as in the design.
                            <WorkspaceAccountAvatar
                                avatar={getAccountAvatar(activeOption?.account)}
                                name={getName(activeOption)}
                                type={
                                    activeOption?.account?.type ??
                                    WorkspaceAccountType.DAO
                                }
                            />
                        )}
                    </span>
                    <span className="flex min-w-0 grow flex-col text-left">
                        <span className="truncate type-control text-surface-primary">
                            {getOptionLabel(activeOption)}
                        </span>
                        {activeAccountDescription != null && (
                            <span className="truncate type-caption text-surface-secondary">
                                {activeAccountDescription}
                            </span>
                        )}
                    </span>
                    <Icon
                        aria-hidden={true}
                        className="shrink-0 transition-motion group-data-[state=open]:rotate-180"
                        icon={IconType.CHEVRON_DOWN}
                        size="sm"
                    />
                </button>
            }
        >
            {optionLinks.map(({ option, url }) => (
                <WorkspaceMenuItem
                    avatar={
                        option.isAllAccounts ? (
                            renderAllAccountsAvatar('sm')
                        ) : (
                            // An unresolved external account has no network yet, so it shows unbadged.
                            <WorkspaceAccountAvatar
                                avatar={getAccountAvatar(option.account)}
                                name={getName(option)}
                                network={option.account?.network}
                                size="sm"
                                type={
                                    option.account?.type ??
                                    WorkspaceAccountType.DAO
                                }
                            />
                        )
                    }
                    description={getOptionDescription(option)}
                    href={url}
                    key={option.id}
                    label={getOptionLabel(option)}
                    selected={option.id === activeOption?.id}
                    trailing={
                        option.isExternal && (
                            <span className="shrink-0 type-supporting--compact-detail text-surface-secondary">
                                {t(
                                    'app.workspace.workspaceAccountSelector.notInWorkspace',
                                )}
                            </span>
                        )
                    }
                />
            ))}
            <WorkspaceMenuItem
                icon={IconType.PLUS}
                label={t('app.workspace.workspaceAccountSelector.addAccount')}
                onSelect={handleAddAccounts}
            />
        </Dropdown.Container>
    );
};
