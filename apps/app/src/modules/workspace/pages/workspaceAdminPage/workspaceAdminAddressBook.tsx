'use client';

import {
    Button,
    Card,
    CardEmptyState,
    Clipboard,
    Dropdown,
    IconType,
    InputSearch,
    MemberAvatar,
    revealUnsafeCharacters,
    validateName,
} from '@aragon/gov-ui-kit';
import { useState } from 'react';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { NetworkBadge } from '@/shared/components/networkBadge';
import { Page } from '@/shared/components/page';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { ipfsUtils } from '@/shared/utils/ipfsUtils';
import type { IWorkspace, IWorkspaceAlias } from '../../api/workspaceService';
import { WorkspaceDialogId } from '../../constants/workspaceDialogId';
import type { IWorkspaceAliasDialogParams } from '../../dialogs/workspaceAliasDialog';
import type { IWorkspaceRemoveAliasDialogParams } from '../../dialogs/workspaceRemoveAliasDialog';

export interface IWorkspaceAdminAddressBookProps {
    /**
     * Workspace whose saved names are listed.
     */
    workspace: IWorkspace;
}

const namespace = 'app.workspace.workspaceAdminPage.addressBook';

/**
 * The names this workspace gives to addresses: list, search, add, edit and remove.
 */
export const WorkspaceAdminAddressBook: React.FC<
    IWorkspaceAdminAddressBookProps
> = (props) => {
    const { workspace } = props;
    const aliases = workspace.aliases ?? [];

    const { t } = useTranslations();
    const { open } = useDialogContext();
    const [search, setSearch] = useState('');

    const query = search.trim().toLowerCase();
    const visibleAliases = aliases
        .filter(
            (alias) =>
                alias.name.toLowerCase().includes(query) ||
                alias.address.toLowerCase().includes(query),
        )
        .sort((a, b) => a.name.localeCompare(b.name));

    const openAliasDialog = (alias?: IWorkspaceAlias) => {
        const params: IWorkspaceAliasDialogParams = {
            workspaceId: workspace.id,
            alias,
        };
        open(WorkspaceDialogId.ALIAS, { params });
    };

    const openRemoveDialog = (alias: IWorkspaceAlias) => {
        const params: IWorkspaceRemoveAliasDialogParams = {
            workspaceId: workspace.id,
            alias,
        };
        open(WorkspaceDialogId.REMOVE_ALIAS, { params });
    };

    const renderList = () => {
        if (aliases.length === 0) {
            return (
                <CardEmptyState
                    description={t(`${namespace}.empty.description`)}
                    heading={t(`${namespace}.empty.heading`)}
                    isStacked={false}
                    objectIllustration={{ object: 'WALLET' }}
                    primaryButton={{
                        label: t(`${namespace}.add`),
                        onClick: () => openAliasDialog(),
                    }}
                />
            );
        }

        if (visibleAliases.length === 0) {
            return (
                <p className="type-supporting--body-size text-surface-secondary">
                    {t(`${namespace}.noResults`, { search: search.trim() })}
                </p>
            );
        }

        return (
            <div className="flex flex-col gap-related">
                {visibleAliases.map((alias) => (
                    <WorkspaceAdminAddressBookItem
                        alias={alias}
                        key={`${alias.address}-${alias.network ?? ''}`}
                        onEdit={() => openAliasDialog(alias)}
                        onRemove={() => openRemoveDialog(alias)}
                    />
                ))}
            </div>
        );
    };

    return (
        <Page.MainSection
            action={{
                label: t(`${namespace}.add`),
                iconLeft: IconType.PLUS,
                variant: 'secondary',
                onClick: () => openAliasDialog(),
            }}
            className="gap-related"
            description={t(`${namespace}.localNote`)}
            inset={false}
            title={t(`${namespace}.title`, { count: aliases.length })}
        >
            {aliases.length > 0 && (
                <InputSearch
                    aria-label={t(`${namespace}.search`)}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder={t(`${namespace}.search`)}
                    value={search}
                />
            )}
            {renderList()}
        </Page.MainSection>
    );
};

interface IWorkspaceAdminAddressBookItemProps {
    alias: IWorkspaceAlias;
    onEdit: () => void;
    onRemove: () => void;
}

const WorkspaceAdminAddressBookItem: React.FC<
    IWorkspaceAdminAddressBookItemProps
> = (props) => {
    const { alias, onEdit, onRemove } = props;
    const { address, name, network, avatar } = alias;

    const { t } = useTranslations();

    // A saved name that breaks the rules shows nowhere else: the row says why, so it can be fixed.
    const nameResult = validateName(name);
    // Its hidden and look-alike characters written as codes, as the address popover shows a failing name.
    const shownName = revealUnsafeCharacters(name);
    const networkName =
        network == null
            ? t('app.workspace.addressBook.allNetworks')
            : // A network the app no longer knows still shows its row, instead of breaking the list.
              (networkDefinitions[network]?.name ??
              t('app.workspace.addressBook.unknownNetwork'));

    return (
        <Card className="flex items-center gap-related p-inset-surface">
            {/* The entry's avatar, else the pattern drawn from its address: an empty source looks nothing up. A name
             * bound to a network carries its icon, as the account rows do. */}
            <MemberAvatar
                address={address}
                avatarSrc={ipfsUtils.cidToSrc(avatar) ?? ''}
                badge={
                    network != null &&
                    networkDefinitions[network] != null && (
                        <NetworkBadge network={network} />
                    )
                }
                className="shrink-0"
                size="md"
            />
            <div className="flex min-w-0 grow flex-col gap-tight">
                <div className="flex min-w-0 flex-wrap items-center gap-x-related gap-y-tight">
                    <bdi className="truncate type-body--unstepped text-surface-primary">
                        {shownName}
                    </bdi>
                    {/* This is where names are checked, so the address shows in full: it wraps on a narrow screen. */}
                    <Clipboard copyValue={address} size="sm">
                        <span className="type-body-compact--component-note type-mono break-all text-surface-secondary">
                            {address}
                        </span>
                    </Clipboard>
                </div>
                <p className="type-body-compact--component-note text-surface-secondary">
                    {networkName}
                </p>
                {!nameResult.ok && (
                    <p className="type-body-compact--component-note text-critical-primary">
                        {t(
                            `app.workspace.addressBook.nameError.${nameResult.reason}`,
                        )}
                    </p>
                )}
            </div>
            <Dropdown.Container
                constrainContentWidth={false}
                customTrigger={
                    <Button
                        aria-label={t(`${namespace}.actions`, {
                            name: shownName,
                        })}
                        iconLeft={IconType.DOTS_VERTICAL}
                        size="sm"
                        variant="tertiary"
                    />
                }
            >
                <Dropdown.Item onSelect={onEdit}>
                    {t(`${namespace}.edit`)}
                </Dropdown.Item>
                <Dropdown.Item onSelect={onRemove}>
                    {t(`${namespace}.remove`)}
                </Dropdown.Item>
            </Dropdown.Container>
        </Card>
    );
};
