import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { QueryClient } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import * as NextNavigation from 'next/navigation';
import { Network } from '@/shared/api/daoService';
import { ReactQueryWrapper } from '@/shared/testUtils';
import { plausibleAnalyticsUtils } from '@/shared/utils/plausibleAnalyticsUtils';
import {
    type IWorkspaceAccountInfo,
    WorkspaceAccountInfoStatus,
    WorkspaceAccountInfoType,
    workspaceQueryService,
} from '../../api/workspaceQueryService';
import {
    type IWorkspace,
    type IWorkspaceAccount,
    WorkspaceAccountType,
    workspaceService,
    workspaceServiceKeys,
} from '../../api/workspaceService';
import { CurrentWorkspaceIdContext } from '../../hooks/useCurrentWorkspaceId';
import * as useWorkspaceNameSafesModule from '../../hooks/useWorkspaceNameSafes';
import { WorkspaceExternalAccountBanner } from './workspaceExternalAccountBanner';

describe('<WorkspaceExternalAccountBanner /> component', () => {
    const getWorkspaceListSpy = jest.spyOn(
        workspaceService,
        'getWorkspaceList',
    );
    const getWorkspaceSpy = jest.spyOn(workspaceService, 'getWorkspace');
    const addWorkspaceAccountSpy = jest.spyOn(
        workspaceService,
        'addWorkspaceAccount',
    );
    const getAccountsSpy = jest.spyOn(workspaceQueryService, 'getAccounts');
    const useParamsSpy = jest.spyOn(NextNavigation, 'useParams');
    const useRouterSpy = jest.spyOn(NextNavigation, 'useRouter');
    const usePathnameSpy = jest.spyOn(NextNavigation, 'usePathname');
    const useSearchParamsSpy = jest.spyOn(NextNavigation, 'useSearchParams');
    const pushMock = jest.fn();
    const nameSafesMock = jest.fn();
    const useWorkspaceNameSafesSpy = jest.spyOn(
        useWorkspaceNameSafesModule,
        'useWorkspaceNameSafes',
    );

    const externalAddress = '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5';
    const heldAddress = '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419';

    const externalAccount: IWorkspaceAccount = {
        id: `${Network.ETHEREUM_SEPOLIA}-${externalAddress}`,
        type: WorkspaceAccountType.DAO,
        address: externalAddress,
        network: Network.ETHEREUM_SEPOLIA,
    };

    const heldAccount: IWorkspaceAccount = {
        id: `${Network.ETHEREUM_SEPOLIA}-${heldAddress}`,
        type: WorkspaceAccountType.SAFE,
        address: heldAddress,
        network: Network.ETHEREUM_SEPOLIA,
    };

    const buildWorkspace = (workspace?: Partial<IWorkspace>): IWorkspace => ({
        id: 'current',
        name: 'Current Workspace',
        description: '',
        avatar: null,
        links: [],
        accounts: [heldAccount],
        targets: [],
        ...workspace,
    });

    const currentWorkspace = buildWorkspace();
    const otherWorkspace = buildWorkspace({
        id: 'other',
        name: 'Other Workspace',
        accounts: [],
    });
    // Already holds the account, so it is not a target.
    const holdingWorkspace = buildWorkspace({
        id: 'holding',
        name: 'Holding Workspace',
        accounts: [externalAccount],
    });

    const buildAccountInfo = (
        accountInfo?: Partial<IWorkspaceAccountInfo>,
    ): IWorkspaceAccountInfo => ({
        network: Network.ETHEREUM_SEPOLIA,
        address: externalAddress,
        type: WorkspaceAccountInfoType.DAO,
        status: WorkspaceAccountInfoStatus.AVAILABLE,
        indexed: true,
        name: 'External DAO',
        ...accountInfo,
    });

    const mockSearchParams = (query: string) =>
        useSearchParamsSpy.mockReturnValue(
            new URLSearchParams(query) as unknown as ReturnType<
                typeof NextNavigation.useSearchParams
            >,
        );

    beforeEach(() => {
        getWorkspaceListSpy.mockResolvedValue([
            currentWorkspace,
            otherWorkspace,
            holdingWorkspace,
        ]);
        getWorkspaceSpy.mockResolvedValue(currentWorkspace);
        getAccountsSpy.mockResolvedValue([buildAccountInfo()]);
        addWorkspaceAccountSpy.mockImplementation(({ urlParams }) =>
            Promise.resolve(buildWorkspace({ id: urlParams.id })),
        );
        useWorkspaceNameSafesSpy.mockReturnValue(nameSafesMock);
        useParamsSpy.mockReturnValue({});
        useRouterSpy.mockReturnValue({
            push: pushMock,
        } as unknown as AppRouterInstance);
        usePathnameSpy.mockReturnValue('/assets');
        mockSearchParams(
            `ws=${currentWorkspace.id}&scope=${externalAccount.id}&page=2`,
        );
    });

    afterEach(() => {
        getWorkspaceListSpy.mockReset();
        getWorkspaceSpy.mockReset();
        getAccountsSpy.mockReset();
        addWorkspaceAccountSpy.mockReset();
        useWorkspaceNameSafesSpy.mockReset();
        nameSafesMock.mockReset();
        useParamsSpy.mockReset();
        useRouterSpy.mockReset();
        usePathnameSpy.mockReset();
        useSearchParamsSpy.mockReset();
        pushMock.mockReset();
    });

    const createTestComponent = (queryClient = new QueryClient()) => (
        <GukModulesProvider>
            <ReactQueryWrapper client={queryClient}>
                <CurrentWorkspaceIdContext.Provider value={currentWorkspace.id}>
                    <WorkspaceExternalAccountBanner />
                </CurrentWorkspaceIdContext.Provider>
            </ReactQueryWrapper>
        </GukModulesProvider>
    );

    const getAddToCurrentButton = () =>
        screen.findByRole('button', { name: /addToCurrent$/ });

    const message =
        'app.workspace.workspaceExternalAccountBanner.message (account=External DAO,workspace=Current Workspace)';

    it('names the account in scope and the workspace it is not part of', async () => {
        render(createTestComponent());

        expect(await screen.findByText(message)).toBeInTheDocument();
        expect(getAccountsSpy).toHaveBeenCalledWith({
            body: {
                accounts: [
                    {
                        network: Network.ETHEREUM_SEPOLIA,
                        address: externalAddress,
                    },
                ],
            },
        });
    });

    // On an account page the banner is about the page account, whatever the selector is scoped to.
    it('reads the page account rather than the scope on an account page', async () => {
        useParamsSpy.mockReturnValue({
            network: Network.ETHEREUM_SEPOLIA,
            address: externalAddress,
        });
        mockSearchParams(`ws=${currentWorkspace.id}`);
        render(createTestComponent());

        expect(await screen.findByText(message)).toBeInTheDocument();
    });

    it('renders nothing for a page account the workspace holds, even with an external scope', async () => {
        useParamsSpy.mockReturnValue({
            network: Network.ETHEREUM_SEPOLIA,
            address: heldAddress,
        });
        const { container } = render(createTestComponent());

        await waitFor(() => expect(getWorkspaceSpy).toHaveBeenCalled());
        expect(container).toBeEmptyDOMElement();
        expect(getAccountsSpy).not.toHaveBeenCalled();
    });

    it.each([
        { network: Network.ETHEREUM_SEPOLIA, address: '0x1234' },
        { network: 'notanet', address: externalAddress },
    ])(
        'renders nothing and looks nothing up for a page account that names no account (%o)',
        async (params) => {
            useParamsSpy.mockReturnValue(params);
            mockSearchParams(
                `ws=${currentWorkspace.id}&scope=${externalAccount.id}`,
            );
            const { container } = render(createTestComponent());

            await waitFor(() => expect(getWorkspaceSpy).toHaveBeenCalled());
            expect(container).toBeEmptyDOMElement();
            expect(getAccountsSpy).not.toHaveBeenCalled();
        },
    );

    it('renders nothing for a scope the workspace holds', async () => {
        mockSearchParams(`ws=${currentWorkspace.id}&scope=${heldAccount.id}`);
        const { container } = render(createTestComponent());

        await waitFor(() => expect(getWorkspaceSpy).toHaveBeenCalled());
        expect(container).toBeEmptyDOMElement();
        expect(getAccountsSpy).not.toHaveBeenCalled();
    });

    it.each(['', 'scope=not-an-account'])(
        'renders nothing without an account to look at (%s)',
        async (query) => {
            mockSearchParams(query);
            const { container } = render(createTestComponent());

            await waitFor(() => expect(getWorkspaceSpy).toHaveBeenCalled());
            expect(container).toBeEmptyDOMElement();
            expect(getAccountsSpy).not.toHaveBeenCalled();
        },
    );

    // The workspace is loaded by the gate, while the list only feeds the other workspaces and may still be loading.
    it('names the current workspace and offers to add to it before the list loads', async () => {
        getWorkspaceListSpy.mockReturnValue(new Promise(() => undefined));
        render(createTestComponent());

        expect(await screen.findByText(message)).toBeInTheDocument();
        expect(await getAddToCurrentButton()).toBeEnabled();
    });

    it('appends the account to the current workspace and stays on the page', async () => {
        const queryClient = new QueryClient();
        const invalidateQueriesSpy = jest.spyOn(
            queryClient,
            'invalidateQueries',
        );
        render(createTestComponent(queryClient));

        await userEvent.click(await getAddToCurrentButton());

        await waitFor(() =>
            expect(invalidateQueriesSpy).toHaveBeenCalledWith({
                queryKey: workspaceServiceKeys.workspace({
                    urlParams: { id: currentWorkspace.id },
                }),
            }),
        );
        expect(addWorkspaceAccountSpy).toHaveBeenCalledWith({
            urlParams: { id: currentWorkspace.id },
            body: { account: externalAccount },
        });
        expect(invalidateQueriesSpy).toHaveBeenCalledWith({
            queryKey: workspaceServiceKeys.workspaceList(),
        });
        expect(pushMock).not.toHaveBeenCalled();
    });

    it('hands the added account to the name flow of the workspace it joined', async () => {
        render(createTestComponent());

        await userEvent.click(await getAddToCurrentButton());

        await waitFor(() =>
            expect(nameSafesMock).toHaveBeenCalledWith(currentWorkspace.id, [
                externalAccount,
            ]),
        );
    });

    it('offers only the other workspaces that do not hold the account', async () => {
        render(createTestComponent());

        await userEvent.click(
            await screen.findByRole('button', { name: /addToOther$/ }),
        );

        const items = await screen.findAllByRole('menuitem');
        expect(items).toHaveLength(1);
        expect(items[0]).toHaveTextContent(otherWorkspace.name);
    });

    const addToOtherWorkspace = async () => {
        await userEvent.click(
            await screen.findByRole('button', { name: /addToOther$/ }),
        );
        await userEvent.click(
            await screen.findByRole('menuitem', { name: otherWorkspace.name }),
        );
    };

    it('appends the account to another workspace and opens the same page there', async () => {
        render(createTestComponent());

        await addToOtherWorkspace();

        await waitFor(() =>
            expect(pushMock).toHaveBeenCalledWith(
                `/assets?page=2&ws=${otherWorkspace.id}&scope=${externalAccount.id}`,
            ),
        );
        expect(addWorkspaceAccountSpy).toHaveBeenCalledWith({
            urlParams: { id: otherWorkspace.id },
            body: { account: externalAccount },
        });
    });

    it('opens the settings page of the other workspace from a workspace settings page', async () => {
        useParamsSpy.mockReturnValue({ workspaceId: currentWorkspace.id });
        usePathnameSpy.mockReturnValue(
            `/workspace/${currentWorkspace.id}/settings`,
        );
        mockSearchParams(`scope=${externalAccount.id}`);
        render(createTestComponent());

        await addToOtherWorkspace();

        await waitFor(() =>
            expect(pushMock).toHaveBeenCalledWith(
                `/workspace/${otherWorkspace.id}/settings?scope=${externalAccount.id}`,
            ),
        );
    });

    it('hides the other workspaces when there is none to add to', async () => {
        getWorkspaceListSpy.mockResolvedValue([currentWorkspace]);
        render(createTestComponent());

        await getAddToCurrentButton();
        expect(
            screen.queryByRole('button', { name: /addToOther$/ }),
        ).not.toBeInTheDocument();
    });

    it('says so when the account cannot be added', async () => {
        addWorkspaceAccountSpy.mockRejectedValue(
            new Error('QuotaExceededError'),
        );
        render(createTestComponent());

        await userEvent.click(await getAddToCurrentButton());

        expect(
            await screen.findByText(
                'app.workspace.workspaceExternalAccountBanner.error',
            ),
        ).toBeInTheDocument();
        expect(pushMock).not.toHaveBeenCalled();
    });

    // The account is only known once the accounts API has placed the address as a DAO or a Safe, so the banner
    // never shows actions it cannot enable.
    it('renders nothing while the lookup is pending', async () => {
        getAccountsSpy.mockReturnValue(new Promise(() => undefined));
        const { container } = render(createTestComponent());

        await waitFor(() => expect(getAccountsSpy).toHaveBeenCalled());
        expect(container).toBeEmptyDOMElement();
    });

    it.each([
        {
            case: 'the address is neither a DAO nor a Safe',
            info: { status: WorkspaceAccountInfoStatus.UNSUPPORTED },
        },
        {
            case: 'the lookup is unavailable',
            info: { status: WorkspaceAccountInfoStatus.UNAVAILABLE },
        },
        {
            case: 'the type is unknown',
            info: { type: WorkspaceAccountInfoType.UNKNOWN },
        },
    ])('renders nothing because $case', async ({ info }) => {
        getAccountsSpy.mockResolvedValue([buildAccountInfo(info)]);
        const { container } = render(createTestComponent());

        await waitFor(() => expect(getAccountsSpy).toHaveBeenCalled());
        expect(container).toBeEmptyDOMElement();
    });

    it('renders nothing when the lookup placed nothing', async () => {
        getAccountsSpy.mockResolvedValue([]);
        const { container } = render(createTestComponent());

        await waitFor(() => expect(getAccountsSpy).toHaveBeenCalled());
        expect(container).toBeEmptyDOMElement();
    });

    describe('analytics', () => {
        const trackSpy = jest.spyOn(plausibleAnalyticsUtils, 'track');

        beforeEach(() => {
            trackSpy.mockClear().mockImplementation(() => undefined);
        });

        afterEach(() => {
            trackSpy.mockReset();
        });

        it.each([
            {
                target: 'the current workspace',
                add: async () => userEvent.click(await getAddToCurrentButton()),
                workspaceId: 'current',
            },
            {
                target: 'another workspace',
                add: addToOtherWorkspace,
                workspaceId: 'other',
            },
        ])(
            'tracks the account added to $target as external, with that workspace',
            async ({ add, workspaceId }) => {
                render(createTestComponent());

                await add();
                await waitFor(() => expect(trackSpy).toHaveBeenCalledTimes(2));

                expect(trackSpy.mock.calls).toEqual([
                    ['account_add_start', { method: 'external', count: 1 }],
                    [
                        'account_add_success',
                        {
                            method: 'external',
                            accountType: 'dao',
                            network: Network.ETHEREUM_SEPOLIA,
                        },
                        {
                            targetNetwork: Network.ETHEREUM_SEPOLIA,
                            targetAddress: externalAddress,
                            targetWorkspaceId: workspaceId,
                        },
                    ],
                ]);
            },
        );

        it('tracks no success when the account cannot be added', async () => {
            addWorkspaceAccountSpy.mockRejectedValue(new Error('storage'));
            render(createTestComponent());

            await userEvent.click(await getAddToCurrentButton());
            await screen.findByText(
                'app.workspace.workspaceExternalAccountBanner.error',
            );

            expect(trackSpy.mock.calls).toEqual([
                ['account_add_start', { method: 'external', count: 1 }],
            ]);
        });
    });
});
