'use client';

import { DaoAvatar, Dropdown } from '@aragon/gov-ui-kit';
import classNames from 'classnames';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { useConnectWallet } from '@/modules/application/hooks/useConnectWallet';
import { useWalletConnected } from '@/modules/application/hooks/useWalletConnected';
import { useEnsName } from '@/modules/ens';
import { useWorkspace } from '@/modules/workspace/api/workspaceService';
import { WorkspaceAccountSelector } from '@/modules/workspace/components/workspaceAccountSelector';
import { WorkspaceSelector } from '@/modules/workspace/components/workspaceSelector';
import { useWorkspaceAccountOptions } from '@/modules/workspace/hooks/useWorkspaceAccountOptions';
import { useWorkspaceTodoData } from '@/modules/workspace/hooks/useWorkspaceTodoData';
import { useWorkspaceUrlParams } from '@/modules/workspace/hooks/useWorkspaceUrlParams';
import { workspaceUrlUtils } from '@/modules/workspace/utils/workspaceUrlUtils';
import {
    type INavigationContainerProps,
    Navigation,
} from '@/shared/components/navigation';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useIsMounted } from '@/shared/hooks/useIsMounted';
import { ipfsUtils } from '@/shared/utils/ipfsUtils';
import { useWalletAccount } from '../../../hooks/useWalletAccount';
import { NavigationBarWallet } from '../navigationBarWallet';
import { NavigationSidebarAccount } from '../navigationSidebarAccount';
import { navigationWorkspaceUtils } from './navigationWorkspaceUtils';

export interface INavigationWorkspaceProps extends INavigationContainerProps {
    /**
     * ID of the workspace to display the data for.
     */
    workspaceId: string;
}

/**
 * Navigation of the workspace pages: the sidebar from the `lg` breakpoint, the navigation bar and its dialog below
 * it. The workspace and account selectors head the sidebar and dialog; the bar carries a compact selector that opens
 * that same dialog plus the wallet.
 *
 * Every section link is built from the workspace selection of the URL, so the navigation is usable from the first
 * paint on a cold load, before the workspace registry (local storage, see `docs/projectDocs/createWorkspace.md`) is
 * read.
 */
export const NavigationWorkspace: React.FC<INavigationWorkspaceProps> = (
    props,
) => {
    const { workspaceId, className, containerClasses, ...otherProps } = props;

    // The dialog stays open on the location it was opened on: picking a workspace or account from its selectors is a
    // navigation, which closes it. Picking an account may keep the pathname and change the scope alone, so the
    // location includes the workspace selection.
    const pathname = usePathname();
    const { ws, scope } = useWorkspaceUrlParams();
    const location = `${pathname}?ws=${ws ?? ''}&scope=${scope ?? ''}`;
    const [dialogLocation, setDialogLocation] = useState<string>();
    const isDialogOpen = dialogLocation === location;
    const handleDialogOpenChange = (isOpen: boolean) =>
        setDialogLocation(isOpen ? location : undefined);

    const { t } = useTranslations();
    const { address } = useWalletAccount();
    const { data: displayName } = useEnsName(address, {
        stripAragonRegistrySuffix: true,
    });
    const isConnected = useWalletConnected();
    const isMounted = useIsMounted();
    const effectiveIsConnected = isMounted && isConnected && address != null;
    const { data: workspace } = useWorkspace({
        urlParams: { id: workspaceId },
    });
    const { connect } = useConnectWallet();

    // The links keep the scope being looked at, so a tab change keeps the reader on it.
    const { activeOption, scopedAccounts } = useWorkspaceAccountOptions();

    const handleConnect = () => connect();

    const walletUser =
        isMounted && address != null
            ? { address, name: displayName ?? undefined }
            : undefined;

    // The to-dos of the wallet in the current scope, read under the same query as the To do page and the overview,
    // so the count matches the rows of the page at no extra request.
    const { todos } = useWorkspaceTodoData({
        accounts: scopedAccounts,
        address: effectiveIsConnected ? address : undefined,
    });
    const userTodos = {
        count: todos.length,
        href: workspaceUrlUtils.getSectionUrl('todos', { ws, scope }),
        isActive: workspaceUrlUtils.getPathSection(pathname) === 'todos',
    };

    // The section links are built from the URL, so they are complete on the first paint; under an account scope, the
    // ones served for some account types alone (proposals, permissions, settings) wait for the workspace read that
    // tells a DAO account from a Safe.
    const links = navigationWorkspaceUtils.buildLinks(
        { ws, scope },
        activeOption?.account?.type,
    );

    return (
        <>
            <Navigation.Sidebar
                footer={
                    workspace != null ? (
                        <NavigationSidebarAccount
                            onConnect={handleConnect}
                            todos={userTodos}
                            user={walletUser}
                        />
                    ) : null
                }
                header={
                    <Dropdown.Group>
                        <WorkspaceSelector workspaceId={workspaceId} />
                        <WorkspaceAccountSelector workspaceId={workspaceId} />
                    </Dropdown.Group>
                }
                links={links}
            />
            <Navigation.Container
                className={classNames('lg:hidden', className)}
                containerClasses={classNames(
                    'flex flex-col gap-nav-related py-inset-nav-bar',
                    containerClasses,
                )}
                {...otherProps}
            >
                <div className="flex items-center justify-between gap-nav-related--fixed-12">
                    <button
                        aria-expanded={isDialogOpen}
                        aria-haspopup="dialog"
                        // biome-ignore lint/plugin/noPrimitiveSpacing: frame of the workspace avatar button and the overlap of the stacked chevrons
                        className="flex min-w-0 cursor-pointer items-center gap-nav-related--8-12 rounded-lg border border-surface-default bg-surface-default py-1.5 pr-control-sm--8-12 pl-1.5 text-surface-default shadow-surface-sm ring-accent-focus focus-ring transition-all hover:border-surface-hover hover:bg-surface-hover hover:shadow-surface-default active:border-surface-active active:bg-surface-active active:text-surface-active md:rounded-xl md:py-2 md:pl-2"
                        onClick={() => handleDialogOpenChange(true)}
                        type="button"
                    >
                        <DaoAvatar
                            className="shrink-0"
                            name={workspace?.name}
                            responsiveSize={{ md: 'md' }}
                            size="sm"
                            src={ipfsUtils.cidToSrc(workspace?.avatar)}
                        />
                        <span className="flex min-w-0 flex-col text-left">
                            <span className="truncate type-control--workspace-switcher text-surface-primary">
                                {workspace?.name}
                            </span>
                            <span className="truncate type-caption--framework-leading">
                                {activeOption?.label}
                            </span>
                        </span>
                    </button>
                    {workspace != null ? (
                        <NavigationBarWallet
                            onConnect={handleConnect}
                            todos={userTodos}
                            user={walletUser}
                        />
                    ) : null}
                </div>
                <Navigation.Dialog
                    hiddenDescription={t(
                        'app.application.navigationWorkspace.a11y.description',
                    )}
                    hiddenTitle={t(
                        'app.application.navigationWorkspace.a11y.title',
                    )}
                    links={links}
                    onOpenChange={handleDialogOpenChange}
                    open={isDialogOpen}
                >
                    <div className="px-inset-nav-bar--fixed-16">
                        <Dropdown.Group>
                            <WorkspaceSelector workspaceId={workspaceId} />
                            <WorkspaceAccountSelector
                                workspaceId={workspaceId}
                            />
                        </Dropdown.Group>
                    </div>
                </Navigation.Dialog>
            </Navigation.Container>
        </>
    );
};
