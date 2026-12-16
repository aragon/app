import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { QueryClient } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import type { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import * as NextNavigation from 'next/navigation';
import { useEffect } from 'react';
import { AragonBackendServiceError } from '@/shared/api/aragonBackendService';
import { Network } from '@/shared/api/daoService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import {
    generateDialogContext,
    generateResponse,
    ReactQueryWrapper,
} from '@/shared/testUtils';
import {
    analyticsUtils,
    type IAnalyticsActivityBody,
} from '@/shared/utils/analyticsUtils';
import {
    type IWorkspaceAccountInfo,
    WorkspaceAccountInfoStatus,
    WorkspaceAccountInfoType,
    workspaceQueryService,
} from '../../api/workspaceQueryService';
import {
    type IWorkspace,
    WorkspaceAccountType,
    workspaceService,
} from '../../api/workspaceService';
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
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    const useRouterSpy = jest.spyOn(NextNavigation, 'useRouter');
    const usePathnameSpy = jest.spyOn(NextNavigation, 'usePathname');
    const replaceMock = jest.fn();

    const getAccountsSpy = jest.spyOn(workspaceQueryService, 'getAccounts');
    const trackAccountsSpy = jest.spyOn(workspaceQueryService, 'trackAccounts');

    const scopeAddress = '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5';
    const scope = `ethereum-sepolia-${scopeAddress}`;

    const buildAccountInfo = (
        values?: Partial<IWorkspaceAccountInfo>,
    ): IWorkspaceAccountInfo => ({
        network: Network.ETHEREUM_SEPOLIA,
        address: scopeAddress,
        type: WorkspaceAccountInfoType.UNKNOWN,
        status: WorkspaceAccountInfoStatus.AVAILABLE,
        indexed: false,
        ...values,
    });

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
        useDialogContextSpy.mockReturnValue(generateDialogContext());
        ensureDefaultWorkspaceSpy.mockResolvedValue({
            workspace: buildWorkspace('default'),
            isCreated: false,
        });
        useParamsSpy.mockReturnValue({});
        mockSearchParams('ws=demo');
        useRouterSpy.mockReturnValue({
            replace: replaceMock,
        } as unknown as AppRouterInstance);
        usePathnameSpy.mockReturnValue('/proposals');
    });

    afterEach(() => {
        useDialogContextSpy.mockReset();
        getWorkspaceSpy.mockReset();
        ensureDefaultWorkspaceSpy.mockReset();
        useParamsSpy.mockReset();
        useSearchParamsSpy.mockReset();
        useRouterSpy.mockReset();
        usePathnameSpy.mockReset();
        replaceMock.mockReset();
        getAccountsSpy.mockReset();
        trackAccountsSpy.mockReset();
        localStorage.clear();
    });

    const createQueryClient = () =>
        new QueryClient({ defaultOptions: { queries: { retry: false } } });

    const createTestComponent = (
        props?: Partial<IWorkspaceGateProps>,
        queryClient = createQueryClient(),
    ) => {
        const completeProps: IWorkspaceGateProps = {
            children: <CurrentWorkspace />,
            ...props,
        };

        return (
            <GukModulesProvider>
                <ReactQueryWrapper client={queryClient}>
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

    it('asks to track the Safes of the loaded workspace and renders the page even when that fails', async () => {
        const safeAddress = '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419';
        const safe = {
            id: `${Network.ETHEREUM_SEPOLIA}-${safeAddress}`,
            type: WorkspaceAccountType.SAFE,
            network: Network.ETHEREUM_SEPOLIA,
            address: safeAddress,
        };
        const dao = {
            ...safe,
            id: `${Network.ETHEREUM_SEPOLIA}-${scopeAddress}`,
            type: WorkspaceAccountType.DAO,
            address: scopeAddress,
        };
        getWorkspaceSpy.mockResolvedValue({
            ...buildWorkspace(),
            accounts: [dao, safe],
        });
        trackAccountsSpy.mockRejectedValue(new Error('Not found'));
        render(createTestComponent());

        expect(await screen.findByText('page of demo')).toBeInTheDocument();
        await waitFor(() =>
            expect(trackAccountsSpy).toHaveBeenCalledWith({
                body: {
                    accounts: [
                        {
                            network: Network.ETHEREUM_SEPOLIA,
                            address: safeAddress,
                        },
                    ],
                },
            }),
        );
        expect(screen.getByText('page of demo')).toBeInTheDocument();
    });

    it('does not ask to track anything for a workspace without Safes', async () => {
        getWorkspaceSpy.mockResolvedValue(buildWorkspace());
        render(createTestComponent());

        expect(await screen.findByText('page of demo')).toBeInTheDocument();
        expect(trackAccountsSpy).not.toHaveBeenCalled();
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

    it('owes Getting started when it creates the default workspace, and still renders the page', async () => {
        ensureDefaultWorkspaceSpy.mockResolvedValue({
            workspace: buildWorkspace(),
            isCreated: true,
        });
        getWorkspaceSpy.mockResolvedValue(buildWorkspace());
        render(createTestComponent());

        expect(await screen.findByText('page of demo')).toBeInTheDocument();
        expect(workspaceOnboardingUtils.isOnboardingPending()).toBe(true);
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

    it('renders the not-found state for an unknown workspace on the path of a workspace page', async () => {
        useParamsSpy.mockReturnValue({ workspaceId: 'demo' });
        usePathnameSpy.mockReturnValue('/workspace/demo/settings');
        mockSearchParams(`scope=${scope}`);
        getWorkspaceSpy.mockRejectedValue(notFoundError);
        render(createTestComponent());

        expect(
            await screen.findByText(/workspaceGateNotFound\.heading$/),
        ).toBeInTheDocument();
        expect(screen.queryByText(/page of/)).not.toBeInTheDocument();
        expect(replaceMock).not.toHaveBeenCalled();
    });

    // A shared link names a workspace this device may not have: the page opens in the default workspace instead.
    it('drops an unknown ws from the URL, keeping the page and its other parameters', async () => {
        mockSearchParams(`ws=demo&scope=${scope}&proposals=active`);
        getWorkspaceSpy.mockRejectedValue(notFoundError);
        render(createTestComponent());

        await waitFor(() =>
            expect(replaceMock).toHaveBeenCalledWith(
                `/proposals?proposals=active&scope=${scope}`,
            ),
        );
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(
            screen.queryByText(/workspaceGateNotFound\.heading$/),
        ).not.toBeInTheDocument();
    });

    it('drops a scope that names no account from the URL, keeping ws', async () => {
        mockSearchParams('ws=demo&scope=not-an-account&page=2');
        getWorkspaceSpy.mockResolvedValue(buildWorkspace());
        render(createTestComponent());

        await waitFor(() =>
            expect(replaceMock).toHaveBeenCalledWith(
                '/proposals?page=2&ws=demo',
            ),
        );
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByText(/page of/)).not.toBeInTheDocument();
    });

    it('leaves a URL with a scope the workspace holds as it is, without a lookup', async () => {
        mockSearchParams(`ws=demo&scope=${scope}`);
        getWorkspaceSpy.mockResolvedValue({
            ...buildWorkspace(),
            accounts: [
                {
                    id: scope,
                    type: WorkspaceAccountType.DAO,
                    network: Network.ETHEREUM_SEPOLIA,
                    address: scopeAddress,
                },
            ],
        });
        render(createTestComponent());

        expect(await screen.findByText('page of demo')).toBeInTheDocument();
        expect(getAccountsSpy).not.toHaveBeenCalled();
        expect(replaceMock).not.toHaveBeenCalled();
    });

    it('leaves a URL with an external scope the accounts API places as it is', async () => {
        mockSearchParams(`ws=demo&scope=${scope}`);
        getWorkspaceSpy.mockResolvedValue(buildWorkspace());
        getAccountsSpy.mockResolvedValue([
            buildAccountInfo({
                type: WorkspaceAccountInfoType.SAFE,
                status: WorkspaceAccountInfoStatus.AVAILABLE,
            }),
        ]);
        render(createTestComponent());

        expect(await screen.findByText('page of demo')).toBeInTheDocument();
        await waitFor(() => expect(getAccountsSpy).toHaveBeenCalled());
        expect(replaceMock).not.toHaveBeenCalled();
    });

    // Not the case of the malformed scope: the page renders while the lookup runs, so a valid one never waits.
    it('drops an external scope the accounts API does not place, keeping the page rendered', async () => {
        mockSearchParams(`ws=demo&scope=${scope}&page=2`);
        getWorkspaceSpy.mockResolvedValue(buildWorkspace());
        getAccountsSpy.mockResolvedValue([
            buildAccountInfo({
                status: WorkspaceAccountInfoStatus.UNSUPPORTED,
            }),
        ]);
        render(createTestComponent());

        expect(await screen.findByText('page of demo')).toBeInTheDocument();
        await waitFor(() =>
            expect(replaceMock).toHaveBeenCalledWith(
                '/proposals?page=2&ws=demo',
            ),
        );
        expect(getAccountsSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                body: {
                    accounts: [
                        {
                            network: Network.ETHEREUM_SEPOLIA,
                            address: scopeAddress,
                        },
                    ],
                },
            }),
        );
    });

    it('keeps an external scope when the lookup fails', async () => {
        mockSearchParams(`ws=demo&scope=${scope}`);
        getWorkspaceSpy.mockResolvedValue(buildWorkspace());
        // Settles once the lookup has failed, so the assertion below sees its outcome.
        const lookup = Promise.reject(new Error('failed'));
        lookup.catch(() => undefined);
        getAccountsSpy.mockReturnValue(lookup);
        render(createTestComponent());

        expect(await screen.findByText('page of demo')).toBeInTheDocument();
        await waitFor(() => expect(getAccountsSpy).toHaveBeenCalled());
        await act(async () => {
            await lookup.catch(() => undefined);
        });
        expect(replaceMock).not.toHaveBeenCalled();
    });

    it('sets the workspace and the scope in the analytics context and clears them on unmount', () => {
        const setContextSpy = jest
            .spyOn(analyticsUtils, 'setContext')
            .mockImplementation(() => undefined);
        mockSearchParams(`ws=demo&scope=${scope}`);
        getWorkspaceSpy.mockResolvedValue(buildWorkspace());
        const { unmount } = render(createTestComponent());

        expect(setContextSpy).toHaveBeenCalledWith({
            workspaceId: 'demo',
            selectedAccount: scope,
        });

        unmount();
        expect(setContextSpy).toHaveBeenLastCalledWith({
            workspaceId: undefined,
            selectedAccount: undefined,
        });
        setContextSpy.mockRestore();
    });

    // A wizard opened from a loaded workspace mounts together with its gate and tracks its start on mount.
    it('sets the analytics context before the page below sends its first events', async () => {
        const setContextSpy = jest
            .spyOn(analyticsUtils, 'setContext')
            .mockImplementation(() => undefined);
        const contextsOnMount: unknown[] = [];
        const TrackOnMount: React.FC = () => {
            useEffect(() => {
                contextsOnMount.push(setContextSpy.mock.lastCall?.[0]);
            }, []);

            return null;
        };
        getWorkspaceSpy.mockResolvedValue(buildWorkspace());
        const queryClient = createQueryClient();
        const { unmount } = render(createTestComponent({}, queryClient));
        expect(await screen.findByText('page of demo')).toBeInTheDocument();
        unmount();

        render(
            createTestComponent({ children: <TrackOnMount /> }, queryClient),
        );

        expect(contextsOnMount).toEqual([
            { workspaceId: 'demo', selectedAccount: undefined },
        ]);
        setContextSpy.mockRestore();
    });

    it('holds the events while the default workspace resolves and sends them with it', async () => {
        const originalEnv = process.env;
        process.env = {
            ...originalEnv,
            NEXT_PUBLIC_ANALYTICS_EVENTS_ENABLED: 'true',
        };
        const fetchSpy = jest
            .spyOn(global, 'fetch')
            .mockResolvedValue(generateResponse());
        let resolveDefault: (value: {
            workspace: IWorkspace;
            isCreated: boolean;
        }) => void = () => undefined;
        ensureDefaultWorkspaceSpy.mockReturnValue(
            new Promise((resolve) => {
                resolveDefault = resolve;
            }),
        );
        mockSearchParams('');
        getWorkspaceSpy.mockResolvedValue(buildWorkspace('default'));
        render(createTestComponent());

        analyticsUtils.trackStoreEvent('page_view');
        expect(fetchSpy).not.toHaveBeenCalled();

        resolveDefault({
            workspace: buildWorkspace('default'),
            isCreated: false,
        });
        await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(1));
        const [, options] = fetchSpy.mock.calls[0];
        expect(
            (JSON.parse(options?.body as string) as IAnalyticsActivityBody)
                .context.workspaceId,
        ).toBe('default');

        fetchSpy.mockRestore();
        process.env = originalEnv;
    });
});
