'use client';

import { DaoAvatar, Dropdown, Icon, IconType } from '@aragon/gov-ui-kit';
import { useQueryClient } from '@tanstack/react-query';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { type ChangeEvent, useRef } from 'react';
import { wizardReturnToParam } from '@/modules/application/components/navigations/navigationWizard';
import { useTranslations } from '@/shared/components/translationsProvider';
import { ipfsUtils } from '@/shared/utils/ipfsUtils';
import {
    useImportWorkspace,
    useWorkspace,
    useWorkspaceList,
    workspaceServiceKeys,
} from '../../api/workspaceService';
import { workspaceUrlUtils } from '../../utils/workspaceUrlUtils';

export interface IWorkspaceSelectorProps {
    /**
     * ID of the current workspace.
     */
    workspaceId: string;
}

/**
 * Workspace switcher of the workspace navigation: every workspace, plus items to create one and import one from a file.
 */
export const WorkspaceSelector: React.FC<IWorkspaceSelectorProps> = (props) => {
    const { workspaceId } = props;

    const { t } = useTranslations();

    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();

    const { data: workspace } = useWorkspace({
        urlParams: { id: workspaceId },
    });
    const { data: workspaces = [] } = useWorkspaceList();

    const queryClient = useQueryClient();
    const { mutateAsync: importWorkspace } = useImportWorkspace();
    const fileInputRef = useRef<HTMLInputElement>(null);

    // The scope belongs to the previous workspace, so the new one opens on its overview on "All accounts".
    const handleSelectWorkspace = (id: string) =>
        router.push(workspaceUrlUtils.getSectionUrl('overview', { ws: id }));

    // Exiting the wizard lands back on the workspace page it was opened from, workspace and scope included.
    const handleCreateWorkspace = () => {
        const query = searchParams.toString();
        const returnTo = query !== '' ? `${pathname}?${query}` : pathname;

        router.push(
            `/create/workspace?${wizardReturnToParam}=${encodeURIComponent(returnTo)}`,
        );
    };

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
                {workspaces.map(({ id, name, avatar }) => (
                    <Dropdown.Item
                        key={id}
                        onSelect={() => handleSelectWorkspace(id)}
                        selected={id === workspaceId}
                    >
                        <span className="flex min-w-0 items-center gap-nav-related--fixed-12">
                            <DaoAvatar
                                className="shrink-0"
                                name={name}
                                size="sm"
                                src={ipfsUtils.cidToSrc(avatar)}
                            />
                            <span className="truncate">{name}</span>
                        </span>
                    </Dropdown.Item>
                ))}
                <Dropdown.Item
                    icon={IconType.PLUS}
                    iconPosition="left"
                    onSelect={handleCreateWorkspace}
                >
                    {t('app.workspace.workspaceSelector.create')}
                </Dropdown.Item>
                <Dropdown.Item
                    icon={IconType.DEPOSIT}
                    iconPosition="left"
                    onSelect={() => fileInputRef.current?.click()}
                >
                    {t('app.workspace.workspaceSelector.import')}
                </Dropdown.Item>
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
