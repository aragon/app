import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { QueryClient } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import * as NextNavigation from 'next/navigation';
import { AragonBackendServiceError } from '@/shared/api/aragonBackendService';
import { ReactQueryWrapper } from '@/shared/testUtils';
import { type IWorkspace, workspaceService } from '../../api/workspaceService';
import { useCurrentWorkspaceId } from '../../hooks/useCurrentWorkspaceId';
import { workspaceOnboardingUtils } from '../../utils/workspaceOnboardingUtils';
import { type IWorkspaceGateProps, WorkspaceGate } from './workspaceGate';

describe('<WorkspaceGate /> component', () => {
    const getWorkspaceSpy = jest.spyOn(workspaceService, 'getWorkspace');
    const ensureDefaultWorkspaceSpy = jest.spyOn(
        workspaceService,
        'ensureDefaultWorkspace',
    );
    const useParamsSpy = jest.spyOn(NextNavigation, 'useParams');
    const useSearchParamsSpy = jest.spyOn(NextNavigation, 'useSearchParams');

    const notFoundError = new AragonBackendServiceError(
        AragonBackendServiceError.notFoundCode,
        'Workspace not found (id=demo)',
        404,
    );

    // The gate only cares whether the workspace resolves, not what it holds.
    const buildWorkspace = (id = 'demo'): IWorkspace => ({
        id,
        name: 'Test Workspace',
        description: '',
        avatar: null,
        links: [],
        accounts: [],
        targets: [],
    });

    const mockSearchParams = (query: string) =>
        useSearchParamsSpy.mockReturnValue(
            new URLSearchParams(query) as unknown as ReturnType<
                typeof NextNavigation.useSearchParams
            >,
        );

    // Renders the workspace ID the gate provides, so the tests can tell which workspace it resolved.
    const CurrentWorkspace: React.FC = () => (
        <p>page of {useCurrentWorkspaceId()}</p>
    );

    beforeEach(() => {
        ensureDefaultWorkspaceSpy.mockResolvedValue({
            workspace: buildWorkspace('default'),
            isCreated: false,
        });
        useParamsSpy.mockReturnValue({});
        mockSearchParams('ws=demo');
    });

    afterEach(() => {
        getWorkspaceSpy.mockReset();
        ensureDefaultWorkspaceSpy.mockReset();
        useParamsSpy.mockReset();
        useSearchParamsSpy.mockReset();
        localStorage.clear();
    });

    const createTestComponent = (props?: Partial<IWorkspaceGateProps>) => {
        const completeProps: IWorkspaceGateProps = {
            children: <CurrentWorkspace />,
            ...props,
        };

        return (
            <GukModulesProvider>
                <ReactQueryWrapper client={new QueryClient()}>
                    <WorkspaceGate {...completeProps} />
                </ReactQueryWrapper>
            </GukModulesProvider>
        );
    };

    it('renders the page once the workspace ws names has loaded, providing its ID', async () => {
        getWorkspaceSpy.mockResolvedValue(buildWorkspace());
        render(createTestComponent());

        expect(await screen.findByText('page of demo')).toBeInTheDocument();
        expect(getWorkspaceSpy).toHaveBeenCalledWith(
            expect.objectContaining({ urlParams: { id: 'demo' } }),
        );
    });

    it('resolves the workspace on the path of a workspace page over ws', async () => {
        useParamsSpy.mockReturnValue({ workspaceId: 'path' });
        getWorkspaceSpy.mockResolvedValue(buildWorkspace('path'));
        render(createTestComponent());

        expect(await screen.findByText('page of path')).toBeInTheDocument();
    });

    it('resolves the default workspace when the URL names none', async () => {
        mockSearchParams('');
        getWorkspaceSpy.mockResolvedValue(buildWorkspace('default'));
        render(createTestComponent());

        expect(await screen.findByText('page of default')).toBeInTheDocument();
        expect(getWorkspaceSpy).toHaveBeenCalledWith(
            expect.objectContaining({ urlParams: { id: 'default' } }),
        );
    });

    it('holds the page back behind a loading state while the workspace loads', () => {
        getWorkspaceSpy.mockReturnValue(new Promise(() => undefined));
        render(createTestComponent());

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByText(/page of/)).not.toBeInTheDocument();
    });

    it('ensures the default workspace before rendering the page', async () => {
        getWorkspaceSpy.mockResolvedValue(buildWorkspace());
        render(createTestComponent());

        expect(await screen.findByText('page of demo')).toBeInTheDocument();
        expect(ensureDefaultWorkspaceSpy).toHaveBeenCalledTimes(1);
    });

    it('does not owe Getting started when it creates the default workspace', async () => {
        ensureDefaultWorkspaceSpy.mockResolvedValue({
            workspace: buildWorkspace(),
            isCreated: true,
        });
        getWorkspaceSpy.mockResolvedValue(buildWorkspace());
        render(createTestComponent());

        expect(await screen.findByText('page of demo')).toBeInTheDocument();
        expect(workspaceOnboardingUtils.isOnboardingPending()).toBe(false);
    });

    it('holds the page back while the default workspace is being ensured', () => {
        ensureDefaultWorkspaceSpy.mockReturnValue(new Promise(() => undefined));
        getWorkspaceSpy.mockResolvedValue(buildWorkspace());
        render(createTestComponent());

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByText(/page of/)).not.toBeInTheDocument();
    });

    it('renders an error instead of the page when the default workspace cannot be ensured', async () => {
        ensureDefaultWorkspaceSpy.mockRejectedValue(new Error('failed'));
        getWorkspaceSpy.mockResolvedValue(buildWorkspace());
        render(createTestComponent());

        expect(
            await screen.findByText(/workspaceGate\.error\.title$/),
        ).toBeInTheDocument();
        expect(screen.queryByText(/page of/)).not.toBeInTheDocument();
    });

    it('leaves the persistent registry alone on a demo workspace', async () => {
        mockSearchParams('ws=aragon-demo');
        getWorkspaceSpy.mockResolvedValue(buildWorkspace('aragon-demo'));
        render(createTestComponent());

        expect(
            await screen.findByText('page of aragon-demo'),
        ).toBeInTheDocument();
        expect(ensureDefaultWorkspaceSpy).not.toHaveBeenCalled();
    });

    it('renders an error instead of the page when the workspace fails to load', async () => {
        getWorkspaceSpy.mockRejectedValue(new Error('failed'));
        render(createTestComponent());

        expect(
            await screen.findByText(/workspaceGate\.error\.title$/),
        ).toBeInTheDocument();
        expect(screen.queryByText(/page of/)).not.toBeInTheDocument();
    });

    it('renders the not-found state for an unknown workspace', async () => {
        mockSearchParams(
            'ws=demo&scope=ethereum-sepolia-0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5',
        );
        getWorkspaceSpy.mockRejectedValue(notFoundError);
        render(createTestComponent());

        expect(
            await screen.findByText(/workspaceGateNotFound\.heading$/),
        ).toBeInTheDocument();
        expect(screen.queryByText(/page of/)).not.toBeInTheDocument();
    });
});
