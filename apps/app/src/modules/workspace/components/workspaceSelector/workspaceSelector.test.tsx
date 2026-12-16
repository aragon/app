import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { QueryClient } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import * as NextNavigation from 'next/navigation';
import { queryClientConfig } from '@/modules/application/constants/reactQuery';
import { Network } from '@/shared/api/daoService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { generateDialogContext, ReactQueryWrapper } from '@/shared/testUtils';
import {
    type IWorkspace,
    WorkspaceAccountType,
    workspaceService,
} from '../../api/workspaceService';
import { WorkspaceDialogId } from '../../constants/workspaceDialogId';
import * as useWorkspaceUrlParamsModule from '../../hooks/useWorkspaceUrlParams';
import {
    type IWorkspaceSelectorProps,
    WorkspaceSelector,
} from './workspaceSelector';

describe('<WorkspaceSelector /> component', () => {
    const getWorkspaceSpy = jest.spyOn(workspaceService, 'getWorkspace');
    const getWorkspaceListSpy = jest.spyOn(
        workspaceService,
        'getWorkspaceList',
    );
    const useRouterSpy = jest.spyOn(NextNavigation, 'useRouter');
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    const useWorkspaceUrlParamsSpy = jest.spyOn(
        useWorkspaceUrlParamsModule,
        'useWorkspaceUrlParams',
    );
    const pushMock = jest.fn();
    const openMock = jest.fn();

    const buildWorkspace = (workspace?: Partial<IWorkspace>): IWorkspace => ({
        id: 'first',
        name: 'First Workspace',
        description: '',
        avatar: null,
        links: [],
        accounts: [],
        targets: [],
        ...workspace,
    });

    const firstWorkspace = buildWorkspace();
    const secondWorkspace = buildWorkspace({
        id: 'second',
        name: 'Second Workspace',
    });

    beforeEach(() => {
        getWorkspaceSpy.mockResolvedValue(firstWorkspace);
        getWorkspaceListSpy.mockResolvedValue([
            firstWorkspace,
            secondWorkspace,
        ]);
        useRouterSpy.mockReturnValue({
            push: pushMock,
        } as unknown as AppRouterInstance);
        useDialogContextSpy.mockReturnValue(
            generateDialogContext({ open: openMock }),
        );
        useWorkspaceUrlParamsSpy.mockReturnValue({
            ws: firstWorkspace.id,
            workspaceId: firstWorkspace.id,
            isPathWorkspace: false,
        });
    });

    afterEach(() => {
        getWorkspaceSpy.mockReset();
        getWorkspaceListSpy.mockReset();
        useRouterSpy.mockReset();
        useDialogContextSpy.mockReset();
        useWorkspaceUrlParamsSpy.mockReset();
        pushMock.mockReset();
        openMock.mockReset();
    });

    const createTestComponent = (props?: Partial<IWorkspaceSelectorProps>) => {
        const completeProps: IWorkspaceSelectorProps = {
            workspaceId: firstWorkspace.id,
            ...props,
        };

        return (
            <GukModulesProvider>
                <ReactQueryWrapper client={new QueryClient(queryClientConfig)}>
                    <WorkspaceSelector {...completeProps} />
                </ReactQueryWrapper>
            </GukModulesProvider>
        );
    };

    const openDropdown = async () =>
        userEvent.click(
            await screen.findByRole('button', { name: /First Workspace/ }),
        );

    it('displays the current workspace on the trigger', async () => {
        render(createTestComponent());

        expect(
            await screen.findByRole('button', { name: /First Workspace/ }),
        ).toBeInTheDocument();
    });

    it('lists every workspace followed by the add and settings items', async () => {
        getWorkspaceListSpy.mockResolvedValue([
            firstWorkspace,
            secondWorkspace,
            buildWorkspace({ id: 'third', name: 'Third Workspace' }),
        ]);
        render(createTestComponent());

        await openDropdown();

        const items = await screen.findAllByRole('menuitem');
        expect(items).toHaveLength(5);
        expect(items[0]).toHaveTextContent('First Workspace');
        expect(items[1]).toHaveTextContent('Second Workspace');
        expect(items[2]).toHaveTextContent('Third Workspace');
        expect(items[3]).toHaveTextContent(/workspaceSelector\.add$/);
        expect(items[4]).toHaveTextContent(/workspaceSelector\.settings$/);
    });

    it('counts the accounts of each workspace under its name', async () => {
        getWorkspaceListSpy.mockResolvedValue([
            buildWorkspace({
                accounts: [
                    {
                        id: 'ethereum-mainnet-0x1',
                        type: WorkspaceAccountType.SAFE,
                        address: '0x1',
                        network: Network.ETHEREUM_MAINNET,
                    },
                ],
            }),
            secondWorkspace,
        ]);
        render(createTestComponent());

        await openDropdown();

        expect(
            await screen.findByRole('menuitem', {
                name: /First Workspace.*\.account \(count=1\)/,
            }),
        ).toBeInTheDocument();
        expect(
            screen.getByRole('menuitem', {
                name: /Second Workspace.*accounts \(count=0\)/,
            }),
        ).toBeInTheDocument();
    });

    it('links the settings item to the admin page of the current workspace', async () => {
        render(createTestComponent());

        await openDropdown();

        expect(
            await screen.findByRole('menuitem', {
                name: 'app.workspace.workspaceSelector.settingsLabel (workspace=First Workspace)',
            }),
        ).toHaveAttribute('href', '/workspace/first/settings');
    });

    it('keeps the current scope on the settings link', async () => {
        const scope = `${Network.ETHEREUM_MAINNET}-0x1`;
        useWorkspaceUrlParamsSpy.mockReturnValue({
            ws: firstWorkspace.id,
            scope,
            workspaceId: firstWorkspace.id,
            isPathWorkspace: false,
        });
        render(createTestComponent());

        await openDropdown();

        expect(
            await screen.findByRole('menuitem', {
                name: 'app.workspace.workspaceSelector.settingsLabel (workspace=First Workspace)',
            }),
        ).toHaveAttribute(
            'href',
            `/workspace/first/settings?scope=${encodeURIComponent(scope)}`,
        );
    });

    it('opens the overview of the selected workspace', async () => {
        render(createTestComponent());

        await openDropdown();
        await userEvent.click(await screen.findByText('Second Workspace'));

        expect(pushMock).toHaveBeenCalledWith('/overview?ws=second');
    });

    it('opens the add workspace dialog', async () => {
        render(createTestComponent());

        await openDropdown();
        await userEvent.click(
            await screen.findByText(/workspaceSelector\.add$/),
        );

        expect(openMock).toHaveBeenCalledWith(WorkspaceDialogId.ADD_WORKSPACE);
    });
});
