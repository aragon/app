'use client';

import {
    AddressOutput,
    Card,
    DaoAvatar,
    EmptyState,
    Link,
} from '@aragon/gov-ui-kit';
import { CreateDaoDialogId } from '@/modules/createDao/constants/createDaoDialogId';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { Page } from '@/shared/components/page';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { ipfsUtils } from '@/shared/utils/ipfsUtils';
import { useWorkspaceAccounts } from '../../api/workspaceQueryService';
import { useWorkspace } from '../../api/workspaceService';
import { WorkspaceAccountItem } from '../../components/workspaceAccountItem';
import { WorkspaceTodoPreview } from '../../components/workspaceTodoPreview';
import { useWorkspaceAddAccountsDialog } from '../../hooks/useWorkspaceAddAccountsDialog';
import { useWorkspaceDaos } from '../../hooks/useWorkspaceDaos';
import {
    workspaceAllAccountsSegment,
    workspaceUtils,
} from '../../utils/workspaceUtils';

export interface IWorkspaceDetailsPageClientProps {
    /**
     * ID of the workspace to display.
     */
    workspaceId: string;
}

const dashboardTodosCount = 3;

/**
 * Overview of a workspace: its metadata, what is waiting on the connected wallet, the accounts it aggregates and its
 * targets.
 *
 * This is the aggregated overview, which is also the state a workspace holding no DAO account is always in; the
 * dashboard of a single account is an account-scoped page of its own.
 *
 * Resolves the workspace client-side because the mocked registry lives on local storage and is therefore not
 * readable during a server prefetch (see `docs/projectDocs/createWorkspace.md`). It owns no loading or error state:
 * `WorkspaceGate` renders the pages only once that read has resolved and shows the error itself when it fails, so
 * the query below is served from the cache the gate has already filled.
 */
export const WorkspaceDetailsPageClient: React.FC<
    IWorkspaceDetailsPageClientProps
> = (props) => {
    const { workspaceId } = props;

    const { t } = useTranslations();
    const handleAddAccounts = useWorkspaceAddAccountsDialog(workspaceId);
    const { open } = useDialogContext();

    const { data: workspace } = useWorkspace({
        urlParams: { id: workspaceId },
    });

    const accounts = workspace?.accounts ?? [];

    // For the avatar and indexed name; the workspace metadata goes over them.
    const { daos } = useWorkspaceDaos(accounts);

    // Resolved once for the whole list to display the DAO names, which the registry does not store.
    const { data: accountInfos } = useWorkspaceAccounts(
        {
            body: {
                accounts: accounts.map(({ network, address }) => ({
                    network,
                    address,
                })),
            },
        },
        { enabled: accounts.length > 0 },
    );

    // Narrows the type only; the gate above has already resolved the workspace.
    if (workspace == null) {
        return null;
    }

    const { name, description, avatar, links, targets } = workspace;

    return (
        <>
            <Page.Header
                avatar={
                    <DaoAvatar
                        name={name}
                        size="2xl"
                        src={ipfsUtils.cidToSrc(avatar)}
                    />
                }
                description={description}
                stats={[
                    {
                        label: t(
                            'app.workspace.workspaceDetailsPage.stat.accounts',
                        ),
                        value: accounts.length,
                    },
                    {
                        label: t(
                            'app.workspace.workspaceDetailsPage.stat.targets',
                        ),
                        value: targets.length,
                    },
                ]}
                title={name}
            />
            <Page.Content>
                <Page.Main>
                    {accounts.length > 0 && (
                        <Page.MainSection
                            description={t(
                                'app.workspace.workspaceDetailsPage.section.todosDescription',
                                { workspace: name },
                            )}
                            title={t(
                                'app.workspace.workspaceDetailsPage.section.todos',
                            )}
                        >
                            {/* To-dos belong to the wallet, not to an account, so the page they continue on is
                                the aggregated one. */}
                            <WorkspaceTodoPreview
                                accounts={accounts}
                                previewSize={dashboardTodosCount}
                                viewAllHref={workspaceUtils.getAccountScopeUrl(
                                    workspaceId,
                                    workspaceAllAccountsSegment,
                                    'todos',
                                )}
                                workspaceId={workspaceId}
                            />
                        </Page.MainSection>
                    )}
                    <Page.MainSection
                        title={t(
                            'app.workspace.workspaceDetailsPage.section.accounts',
                        )}
                    >
                        {accounts.length === 0 && (
                            // biome-ignore lint/plugin/noPrimitiveSpacing: empty-state card padding 40 px: no inset role has it
                            <Card className="py-10">
                                <EmptyState
                                    heading={t(
                                        'app.workspace.workspaceDetailsPage.emptyAccounts.heading',
                                    )}
                                    objectIllustration={{ object: 'BUILD' }}
                                    primaryButton={{
                                        label: t(
                                            'app.workspace.workspaceDetailsPage.emptyAccounts.action',
                                        ),
                                        onClick: handleAddAccounts,
                                    }}
                                    secondaryButton={{
                                        label: t(
                                            'app.workspace.workspaceDetailsPage.emptyAccounts.createAction',
                                        ),
                                        onClick: () =>
                                            open(
                                                CreateDaoDialogId.CREATE_DAO_DETAILS,
                                            ),
                                    }}
                                />
                            </Card>
                        )}
                        <div className="flex flex-col gap-related--12-8">
                            {accounts.map((account) => (
                                <WorkspaceAccountItem
                                    account={account}
                                    accountInfo={workspaceUtils.findAccountInfo(
                                        accountInfos,
                                        account,
                                    )}
                                    dao={daos[account.id]}
                                    key={account.id}
                                    workspaceId={workspaceId}
                                />
                            ))}
                        </div>
                    </Page.MainSection>
                    {targets.length > 0 && (
                        <Page.MainSection
                            description={t(
                                'app.workspace.workspaceDetailsPage.section.targetsDescription',
                            )}
                            title={t(
                                'app.workspace.workspaceDetailsPage.section.targets',
                            )}
                        >
                            <div className="flex flex-col gap-related--12-8">
                                {targets.map((target) => (
                                    <Card
                                        className="flex flex-col gap-tight p-inset-surface shadow-surface-sm"
                                        key={`${target.network}-${target.address}`}
                                    >
                                        <span className="type-body-compact--unstepped text-surface-secondary">
                                            {
                                                networkDefinitions[
                                                    target.network
                                                ].name
                                            }
                                        </span>
                                        <AddressOutput
                                            address={target.address}
                                            chainId={
                                                networkDefinitions[
                                                    target.network
                                                ].id
                                            }
                                        />
                                    </Card>
                                ))}
                            </div>
                        </Page.MainSection>
                    )}
                </Page.Main>
                <Page.Aside>
                    {links.length > 0 && (
                        <Page.AsideCard
                            title={t(
                                'app.workspace.workspaceDetailsPage.aside.resources',
                            )}
                        >
                            <div className="flex flex-col gap-group--fixed-12">
                                {links.map((link) => (
                                    <Link
                                        href={link.url}
                                        isExternal={true}
                                        key={link.url}
                                        showUrl={true}
                                    >
                                        {link.name === ''
                                            ? link.url
                                            : link.name}
                                    </Link>
                                ))}
                            </div>
                        </Page.AsideCard>
                    )}
                </Page.Aside>
            </Page.Content>
        </>
    );
};
