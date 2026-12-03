import type * as GovUiKit from '@aragon/gov-ui-kit';
import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import * as NextNavigation from 'next/navigation';
import * as wagmi from 'wagmi';
import * as UseConnectWallet from '@/modules/application/hooks/useConnectWallet';
import * as UseWalletConnected from '@/modules/application/hooks/useWalletConnected';
import * as ensModule from '@/modules/ens';
import * as WorkspaceServiceModule from '@/modules/workspace/api/workspaceService';
import {
    type IWorkspace,
    type IWorkspaceAccount,
    WorkspaceAccountType,
} from '@/modules/workspace/api/workspaceService';
import * as useWorkspaceAccountOptionsModule from '@/modules/workspace/hooks/useWorkspaceAccountOptions';
import * as useWorkspaceTodoDataModule from '@/modules/workspace/hooks/useWorkspaceTodoData';
import * as useWorkspaceUrlParamsModule from '@/modules/workspace/hooks/useWorkspaceUrlParams';
import { Network } from '@/shared/api/daoService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { generateDialogContext } from '@/shared/testUtils';
import * as useConnectedUserModule from '../../../hooks/useConnectedUser';
import {
    type INavigationWorkspaceProps,
    NavigationWorkspace,
} from './navigationWorkspace';

jest.mock('@aragon/gov-ui-kit', () => ({
    ...jest.requireActual<typeof GovUiKit>('@aragon/gov-ui-kit'),
    MemberAvatar: () => <div />,
}));

// The selectors read the workspace registry and the accounts API, which are the subject of their own tests.
jest.mock('@/modules/workspace/components/workspaceSelector', () => ({
    WorkspaceSelector: () => null,
}));
jest.mock('@/modules/workspace/components/workspaceAccountSelector', () => ({
    WorkspaceAccountSelector: () => null,
}));

describe('<NavigationWorkspace /> component', () => {
    const usePathnameSpy = jest.spyOn(NextNavigation, 'usePathname');
    const useConnectionSpy = jest.spyOn(wagmi, 'useConnection');
    const useWalletConnectedSpy = jest.spyOn(
        UseWalletConnected,
        'useWalletConnected',
    );
    const useEnsNameSpy = jest.spyOn(ensModule, 'useEnsName');
    const useWorkspaceSpy = jest.spyOn(WorkspaceServiceModule, 'useWorkspace');
    const useWorkspaceAccountOptionsSpy = jest.spyOn(
        useWorkspaceAccountOptionsModule,
        'useWorkspaceAccountOptions',
    );
    const useWorkspaceTodoDataSpy = jest.spyOn(
        useWorkspaceTodoDataModule,
        'useWorkspaceTodoData',
    );
    const useConnectedUserSpy = jest.spyOn(
        useConnectedUserModule,
        'useConnectedUser',
    );
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    const useConnectWalletSpy = jest.spyOn(
        UseConnectWallet,
        'useConnectWallet',
    );
    const useWorkspaceUrlParamsSpy = jest.spyOn(
        useWorkspaceUrlParamsModule,
        'useWorkspaceUrlParams',
    );

    const address = '0x251D7a1B2a0Fd2E6C2b6A6dC6fBf3c1E8a2E96B8';
    const account: IWorkspaceAccount = {
        id: `${Network.ETHEREUM_MAINNET}-0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5`,
        type: WorkspaceAccountType.DAO,
        address: '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5',
        network: Network.ETHEREUM_MAINNET,
    };
    const workspace: IWorkspace = {
        id: 'demo',
        name: 'Demo',
        description: '',
        avatar: null,
        links: [],
        accounts: [account],
        targets: [],
    };

    const mockTodos = (count: number) =>
        useWorkspaceTodoDataSpy.mockReturnValue({
            todos: Array.from(
                { length: count },
                () => ({}) as useWorkspaceTodoDataModule.IWorkspaceTodoItem,
            ),
            isPending: false,
            isError: false,
            hasUnreadableAccounts: false,
        });

    const mockWallet = (isConnected: boolean) => {
        useConnectionSpy.mockReturnValue({
            address: isConnected ? address : undefined,
        } as unknown as wagmi.UseConnectionReturnType);
        useWalletConnectedSpy.mockReturnValue(isConnected);
    };

    beforeEach(() => {
        usePathnameSpy.mockReturnValue('/assets');
        useWorkspaceUrlParamsSpy.mockReturnValue({
            ws: workspace.id,
            scope: account.id,
            workspaceId: workspace.id,
            isPathWorkspace: false,
        });
        mockWallet(true);
        useEnsNameSpy.mockReturnValue({
            data: 'me.eth',
        } as ReturnType<typeof ensModule.useEnsName>);
        useWorkspaceSpy.mockReturnValue({
            data: workspace,
        } as ReturnType<typeof WorkspaceServiceModule.useWorkspace>);
        useWorkspaceAccountOptionsSpy.mockReturnValue({
            options: [],
            scope: account.id,
            isAllAccounts: false,
            scopedAccounts: [account],
            isPending: false,
        });
        mockTodos(0);
        useConnectedUserSpy.mockReturnValue({
            address,
            ensName: 'me.eth',
            displayName: 'me.eth',
            avatarSrc: undefined,
            addressLink: undefined,
            profileMode: undefined,
            openProfile: jest.fn(),
            disconnect: jest.fn(),
        });
        useDialogContextSpy.mockReturnValue(generateDialogContext());
        useConnectWalletSpy.mockReturnValue({ connect: jest.fn() });
    });

    afterEach(() => {
        usePathnameSpy.mockReset();
        useConnectionSpy.mockReset();
        useWalletConnectedSpy.mockReset();
        useEnsNameSpy.mockReset();
        useWorkspaceSpy.mockReset();
        useWorkspaceAccountOptionsSpy.mockReset();
        useWorkspaceTodoDataSpy.mockReset();
        useConnectedUserSpy.mockReset();
        useDialogContextSpy.mockReset();
        useConnectWalletSpy.mockReset();
        useWorkspaceUrlParamsSpy.mockReset();
    });

    const createTestComponent = (
        props?: Partial<INavigationWorkspaceProps>,
    ) => {
        const completeProps: INavigationWorkspaceProps = {
            workspaceId: workspace.id,
            ...props,
        };

        return (
            <GukModulesProvider>
                <NavigationWorkspace {...completeProps} />
            </GukModulesProvider>
        );
    };

    const openSidebarMenu = () =>
        userEvent.click(screen.getByRole('button', { name: /0x251D…96B8/ }));

    it('reads the to-dos of the connected wallet in the current scope', () => {
        render(createTestComponent());

        expect(useWorkspaceTodoDataSpy).toHaveBeenLastCalledWith({
            accounts: [account],
            address,
        });
    });

    it('shows the to-dos waiting on the sidebar avatar and on the wallet button of the bar', () => {
        mockTodos(3);
        render(createTestComponent());

        expect(screen.getAllByText('3')).toHaveLength(2);
    });

    it('links the To do item of the user menu to the To do page of the current scope', async () => {
        mockTodos(2);
        render(createTestComponent());

        await openSidebarMenu();

        const item = screen.getByRole('menuitem', {
            name: /navigationUserMenu.todos/,
        });
        expect(item).toHaveAttribute(
            'href',
            `/todos?ws=demo&scope=${account.id}`,
        );
        expect(item).not.toHaveAttribute('aria-current');
        expect(within(item).getByText('2')).toBeInTheDocument();
    });

    it('marks the To do item as current on the To do page', async () => {
        usePathnameSpy.mockReturnValue('/todos');
        render(createTestComponent());

        await openSidebarMenu();

        expect(
            screen.getByRole('menuitem', { name: /navigationUserMenu.todos/ }),
        ).toHaveAttribute('aria-current', 'page');
    });

    it('connects the wallet from the connect buttons without a wallet', async () => {
        mockWallet(false);
        const connect = jest.fn();
        useConnectWalletSpy.mockReturnValue({ connect });
        render(createTestComponent());

        await userEvent.click(
            screen.getByRole('button', {
                name: /navigationSidebarAccount.connect/,
            }),
        );

        expect(connect).toHaveBeenCalledWith();
        expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    });
});
