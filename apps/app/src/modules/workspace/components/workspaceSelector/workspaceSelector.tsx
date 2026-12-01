'use client';

import { DaoAvatar, Dropdown, Icon, IconType } from '@aragon/gov-ui-kit';
import { useQueryClient } from '@tanstack/react-query';
import { usePathname, useRouter } from 'next/navigation';
import { type ChangeEvent, useRef } from 'react';
import { wizardReturnToParam } from '@/modules/application/components/navigations/navigationWizard';
import { navigationMenuClassNames } from '@/shared/components/navigation';
import { useTranslations } from '@/shared/components/translationsProvider';
import { ipfsUtils } from '@/shared/utils/ipfsUtils';
import {
    useImportWorkspace,
    useWorkspace,
    useWorkspaceList,
    workspaceServiceKeys,
} from '../../api/workspaceService';
import {
    workspaceAllAccountsSegment,
    workspaceUtils,
} from '../../utils/workspaceUtils';
import { WorkspaceMenuItem } from '../workspaceMenuItem';

export interface IWorkspaceSelectorProps {
    /**
     * ID of the current workspace.
     */
    workspaceId: string;
}

/**
 * Workspace switcher of the workspace navigation: every workspace, items to create one and import one from a file,
 * then the settings of the current workspace.
 */
export const WorkspaceSelector: React.FC<IWorkspaceSelectorProps> = (props) => {
    const { workspaceId } = props;

    const { t } = useTranslations();

    const router = useRouter();
    const pathname = usePathname();

    const { data: workspace } = useWorkspace({
        urlParams: { id: workspaceId },
    });
    const { data: workspaces = [] } = useWorkspaceList();

    const queryClient = useQueryClient();
    const { mutateAsync: importWorkspace } = useImportWorkspace();
    const fileInputRef = useRef<HTMLInputElement>(null);

    // The account scope belongs to the previous workspace, so the new one opens on its aggregated overview.
    const handleSelectWorkspace = (id: string) =>
        router.push(
            workspaceUtils.getAccountScopeUrl(
                id,
                workspaceAllAccountsSegment,
                'overview',
            ),
        );

    // Exiting the wizard lands back on the workspace page it was opened from.
    const handleCreateWorkspace = () =>
        router.push(
            `/create/workspace?${wizardReturnToParam}=${encodeURIComponent(pathname)}`,
        );

    const handleImportWorkspace = async (
        event: ChangeEvent<HTMLInputElement>,
    ) => {
        const file = event.target.files?.[0];
        event.target.value = '';

        if (file == null) {
            return;
        }

        try {
            const workspace = await importWorkspace(await file.text());
            await queryClient.invalidateQueries({
                queryKey: workspaceServiceKeys.workspaceList(),
            });
            handleSelectWorkspace(workspace.id);
        } catch {
            window.alert(t('app.workspace.workspaceSelector.importError'));
        }
    };

    return (
        <>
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
                    label={t('app.workspace.workspaceSelector.create')}
                    onSelect={handleCreateWorkspace}
                />
                <WorkspaceMenuItem
                    icon={IconType.DEPOSIT}
                    label={t('app.workspace.workspaceSelector.import')}
                    onSelect={() => fileInputRef.current?.click()}
                />
                <hr className="border-t border-surface-secondary" />
                <WorkspaceMenuItem
                    aria-label={t(
                        'app.workspace.workspaceSelector.settingsLabel',
                        { workspace: workspace?.name },
                    )}
                    href={workspaceUtils.getWorkspaceAdminUrl(workspaceId)}
                    icon={IconType.SETTINGS}
                    label={t('app.workspace.workspaceSelector.settings')}
                />
            </Dropdown.Container>
            {/* Outside the dropdown, whose content unmounts on close. */}
            <input
                accept="application/json,.json"
                aria-label={t('app.workspace.workspaceSelector.import')}
                className="hidden"
                onChange={handleImportWorkspace}
                ref={fileInputRef}
                type="file"
            />
        </>
    );
};
