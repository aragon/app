'use client';

import { DaoAvatar, Dropdown, Icon, IconType } from '@aragon/gov-ui-kit';
import { useRouter } from 'next/navigation';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { navigationMenuClassNames } from '@/shared/components/navigation';
import { useTranslations } from '@/shared/components/translationsProvider';
import { ipfsUtils } from '@/shared/utils/ipfsUtils';
import { useWorkspace, useWorkspaceList } from '../../api/workspaceService';
import { WorkspaceDialogId } from '../../constants/workspaceDialogId';
import { useWorkspaceUrlParams } from '../../hooks/useWorkspaceUrlParams';
import { workspaceUrlUtils } from '../../utils/workspaceUrlUtils';
import { workspaceUtils } from '../../utils/workspaceUtils';
import { WorkspaceMenuItem } from '../workspaceMenuItem';

export interface IWorkspaceSelectorProps {
    /**
     * ID of the current workspace.
     */
    workspaceId: string;
}

/**
 * Workspace switcher of the workspace navigation: every workspace, an item to add one, then the settings of the
 * current workspace.
 */
export const WorkspaceSelector: React.FC<IWorkspaceSelectorProps> = (props) => {
    const { workspaceId } = props;

    const { t } = useTranslations();
    const { open } = useDialogContext();

    const router = useRouter();
    const { scope } = useWorkspaceUrlParams();

    const { data: workspace } = useWorkspace({
        urlParams: { id: workspaceId },
    });
    const { data: workspaces = [] } = useWorkspaceList();

    // The scope belongs to the previous workspace, so the new one opens on its overview on "All accounts".
    const handleSelectWorkspace = (id: string) =>
        router.push(workspaceUrlUtils.getSectionUrl('overview', { ws: id }));

    return (
        <Dropdown.Container
            align="start"
            constrainContentWidth={false}
            contentClassNames={navigationMenuClassNames}
            customTrigger={
                <button
                    // biome-ignore lint/plugin/noPrimitiveSpacing: frame of the workspace avatar trigger
                    className="group flex min-h-row w-full cursor-pointer items-center gap-nav-related--fixed-12 rounded-xl border border-surface-default bg-surface-default p-2 pr-control-md text-surface-default shadow-surface-sm ring-accent-focus focus-ring transition-all hover:border-surface-hover hover:bg-surface-hover hover:shadow-surface-default active:border-surface-active active:bg-surface-active active:text-surface-active"
                    type="button"
                >
                    <span className="flex w-11 shrink-0 items-center">
                        <DaoAvatar
                            name={workspace?.name}
                            size="md"
                            src={ipfsUtils.cidToSrc(workspace?.avatar)}
                        />
                    </span>
                    <span className="grow truncate text-left type-control text-surface-primary">
                        {workspace?.name}
                    </span>
                    <Icon
                        aria-hidden={true}
                        className="shrink-0 transition-transform group-data-[state=open]:rotate-180"
                        icon={IconType.CHEVRON_DOWN}
                        size="sm"
                    />
                </button>
            }
        >
            {workspaces.map(({ id, name, avatar, accounts }) => (
                <WorkspaceMenuItem
                    avatar={
                        <DaoAvatar
                            className="shrink-0"
                            name={name}
                            size="sm"
                            src={ipfsUtils.cidToSrc(avatar)}
                        />
                    }
                    description={t(
                        workspaceUtils.getAccountCountKey(accounts.length),
                        { count: accounts.length },
                    )}
                    key={id}
                    label={name}
                    onSelect={() => handleSelectWorkspace(id)}
                    selected={id === workspaceId}
                />
            ))}
            <WorkspaceMenuItem
                icon={IconType.PLUS}
                label={t('app.workspace.workspaceSelector.add')}
                onSelect={() => open(WorkspaceDialogId.ADD_WORKSPACE)}
            />
            <hr className="border-t border-surface-secondary" />
            <WorkspaceMenuItem
                aria-label={t('app.workspace.workspaceSelector.settingsLabel', {
                    workspace: workspace?.name,
                })}
                href={workspaceUrlUtils.getWorkspacePageUrl(
                    workspaceId,
                    'settings',
                    { scope },
                )}
                icon={IconType.SETTINGS}
                label={t('app.workspace.workspaceSelector.settings')}
            />
        </Dropdown.Container>
    );
};
