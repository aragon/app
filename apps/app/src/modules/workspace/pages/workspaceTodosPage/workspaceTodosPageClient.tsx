'use client';

import { Page } from '@/shared/components/page';
import { useTranslations } from '@/shared/components/translationsProvider';
import { WorkspaceTodoList } from '../../components/workspaceTodoList';
import { WorkspaceTodosAsideCard } from '../../components/workspaceTodosAsideCard';
import { useWorkspaceAccountOptions } from '../../hooks/useWorkspaceAccountOptions';

export interface IWorkspaceTodosPageClientProps {}

const workspaceTodosCount = 12;

/**
 * To-dos of the connected wallet, scoped to the selection: every account of the workspace, or just the one the scope
 * names. It is the data list the overview previews, paginated, with its totals on the aside.
 */
export const WorkspaceTodosPageClient: React.FC<
    IWorkspaceTodosPageClientProps
> = () => {
    const { t } = useTranslations();

    // Every account of the workspace, or just the one the scope names, held by the workspace or not.
    const { activeOption, scopedAccounts, isPending, isAllAccounts } =
        useWorkspaceAccountOptions();
    const activeOptionText = activeOption?.label ?? '';

    return (
        <Page.Content>
            <Page.Main title={t('app.workspace.workspaceTodosPage.main.title')}>
                <WorkspaceTodoList
                    accounts={scopedAccounts}
                    isPending={isPending}
                    isSingleAccount={!isAllAccounts}
                    pageSize={workspaceTodosCount}
                />
            </Page.Main>
            <Page.Aside>
                {!isPending && (
                    <WorkspaceTodosAsideCard
                        accounts={scopedAccounts}
                        title={
                            activeOption?.account == null
                                ? undefined
                                : activeOptionText
                        }
                    />
                )}
            </Page.Aside>
        </Page.Content>
    );
};
