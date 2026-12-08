import { GukModulesProvider } from '@aragon/gov-ui-kit';
import * as AppKit from '@reown/appkit/react';
import { QueryClient } from '@tanstack/react-query';
import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import * as NextNavigation from 'next/navigation';
import type { INavigationWizardProps } from '@/modules/application/components/navigations/navigationWizard';
import * as useWalletAccountModule from '@/modules/application/hooks/useWalletAccount';
import * as useWalletConnectedModule from '@/modules/application/hooks/useWalletConnected';
import { Network } from '@/shared/api/daoService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { generateDialogContext, ReactQueryWrapper } from '@/shared/testUtils';
import { plausibleAnalyticsUtils } from '@/shared/utils/plausibleAnalyticsUtils';
import {
    WorkspaceAccountSuggestionRole,
    workspaceQueryService,
} from '../../api/workspaceQueryService';
import {
    type IWorkspace,
    type IWorkspaceAccount,
    WorkspaceAccountType,
    workspaceService,
} from '../../api/workspaceService';
import * as workspaceAccountSelectModule from '../../components/workspaceAccountSelect';
import * as useWorkspaceAccountSuggestionsModule from '../../hooks/useWorkspaceAccountSuggestions';
import * as useWorkspaceCreateAccountDialogModule from '../../hooks/useWorkspaceCreateAccountDialog';
import * as useWorkspaceNameSafesModule from '../../hooks/useWorkspaceNameSafes';
import { workspaceOnboardingUtils } from '../../utils/workspaceOnboardingUtils';
import { workspaceWelcomeUtils } from '../../utils/workspaceWelcomeUtils';
import { WorkspaceGettingStarted } from './workspaceGettingStarted';

jest.mock(
    '@/modules/application/components/navigations/navigationWizard',
    () => ({
        NavigationWizard: (props: INavigationWizardProps) => (
            <a href="/" onClick={props.onExit}>
                close
            </a>
        ),
    }),
);

describe('<WorkspaceGettingStarted /> component', () => {
    const buildAccount = (address: string): IWorkspaceAccount => ({
        id: `${Network.ETHEREUM_MAINNET}-${address}`,
        type: WorkspaceAccountType.DAO,
        address,
        network: Network.ETHEREUM_MAINNET,
    });

    const first = buildAccount('0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5');
    const second = buildAccount('0x1F01e6fe406295c9fe42189A2ef999636a04132a');

    const workspace: IWorkspace = {
        id: '6f1c2b9e-0d3a-4c8e-9b7a-2f5d4e3c1a0b',
        name: 'My workspace',
        description: '',
        avatar: null,
        links: [],
        accounts: [],
        targets: [],
    };

    const addWorkspaceAccountsSpy = jest.spyOn(
        workspaceService,
        'addWorkspaceAccounts',
    );
    const selectSpy = jest.spyOn(
        workspaceAccountSelectModule,
        'WorkspaceAccountSelect',
    );
    const useRouterSpy = jest.spyOn(NextNavigation, 'useRouter');
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    const useDisconnectSpy = jest.spyOn(AppKit, 'useDisconnect');
    const useWalletConnectedSpy = jest.spyOn(
        useWalletConnectedModule,
        'useWalletConnected',
    );
    const useWalletAccountSpy = jest.spyOn(
        useWalletAccountModule,
        'useWalletAccount',
    );
    // Kept before the spy replaces it, for the test that reads the suggestions for real.
    const { useWorkspaceAccountSuggestions } =
        useWorkspaceAccountSuggestionsModule;
    const useSuggestionsSpy = jest.spyOn(
        useWorkspaceAccountSuggestionsModule,
        'useWorkspaceAccountSuggestions',
    );
    const useCreateAccountDialogSpy = jest.spyOn(
        useWorkspaceCreateAccountDialogModule,
        'useWorkspaceCreateAccountDialog',
    );
    const openCreateAccountMock = jest.fn();

    const replaceMock = jest.fn();
    const pushMock = jest.fn();
    const prefetchMock = jest.fn();
    const openMock = jest.fn();
    const disconnectMock = jest.fn();

    const wallet = '0x5dcD623bf6E792bfBDbf8d643f6478153df4A8D2';
    const otherWallet = '0x069f5b3F048726CC62D518F8B7D1F8a64B29EFA4';

    const mockWalletAddress = (address?: string) =>
        useWalletAccountSpy.mockReturnValue({
            address,
        } as unknown as ReturnType<
            typeof useWalletAccountModule.useWalletAccount
        >);

    const mockSuggestions = (
        result: Partial<
            ReturnType<
                typeof useWorkspaceAccountSuggestionsModule.useWorkspaceAccountSuggestions
            >
        > = {},
    ) =>
        useSuggestionsSpy.mockReturnValue({
            suggestions: [
                { account: first, role: WorkspaceAccountSuggestionRole.MEMBER },
            ],
            isPending: false,
            isError: false,
            isIncomplete: false,
            refetch: jest.fn(),
            ...result,
        });

    beforeEach(() => {
        addWorkspaceAccountsSpy.mockResolvedValue(workspace);
        // Stands in for the selector: one button per selection it can report.
        selectSpy.mockImplementation(({ onChange, onModeChange }) => (
            <div>
                <button onClick={() => onChange([first])} type="button">
                    pick one
                </button>
                <button onClick={() => onChange([first, second])} type="button">
                    pick two
                </button>
                <button onClick={() => onModeChange?.('list')} type="button">
                    back to list
                </button>
            </div>
        ));
        useRouterSpy.mockReturnValue({
            replace: replaceMock,
            push: pushMock,
            prefetch: prefetchMock,
        } as unknown as AppRouterInstance);
        useDialogContextSpy.mockReturnValue(
            generateDialogContext({ open: openMock }),
        );
        useDisconnectSpy.mockReturnValue({
            disconnect: disconnectMock,
        } as unknown as ReturnType<typeof AppKit.useDisconnect>);
        useWalletConnectedSpy.mockReturnValue(true);
        mockWalletAddress(wallet);
        mockSuggestions();
        useCreateAccountDialogSpy.mockReturnValue(openCreateAccountMock);
    });

    afterEach(() => {
        addWorkspaceAccountsSpy.mockReset();
        selectSpy.mockReset();
        useRouterSpy.mockReset();
        useDialogContextSpy.mockReset();
        useDisconnectSpy.mockReset();
        useWalletConnectedSpy.mockReset();
        useWalletAccountSpy.mockReset();
        useSuggestionsSpy.mockReset();
        useCreateAccountDialogSpy.mockReset();
        openCreateAccountMock.mockReset();
        replaceMock.mockReset();
        pushMock.mockReset();
        prefetchMock.mockReset();
        openMock.mockReset();
        localStorage.clear();
        disconnectMock.mockReset();
    });

    // The kit provider brings its own query client, so the app's one goes inside it.
    const createTestComponent = (queryClient?: QueryClient) => (
        <GukModulesProvider>
            <ReactQueryWrapper client={queryClient}>
                <WorkspaceGettingStarted workspaceId={workspace.id} />
            </ReactQueryWrapper>
        </GukModulesProvider>
    );

    const getAddButton = () =>
        screen.getByRole('button', {
            name: /workspaceGettingStarted.action.add/,
        });
    const getLaterButton = () =>
        screen.getByRole('button', {
            name: /workspaceGettingStarted.action.later/,
        });

    it('adds no account when later, ends the onboarding, owes the welcome dialog and opens the workspace', async () => {
        workspaceOnboardingUtils.markOnboardingPending();
        render(createTestComponent());

        await userEvent.click(getLaterButton());

        await waitFor(() =>
            expect(replaceMock).toHaveBeenCalledWith('/overview'),
        );
        expect(addWorkspaceAccountsSpy).toHaveBeenCalledWith({
            urlParams: { id: workspace.id },
            body: { accounts: [], details: {} },
        });
        expect(workspaceOnboardingUtils.isOnboardingPending()).toBe(false);
        expect(workspaceWelcomeUtils.isWelcomePending()).toBe(true);
    });

    it('adds the selected accounts to the default workspace', async () => {
        render(createTestComponent());

        await userEvent.click(screen.getByText('pick two'));
        expect(getAddButton()).toHaveTextContent(
            'app.workspace.workspaceGettingStarted.action.addMany (count=2)',
        );
        await userEvent.click(getAddButton());

        await waitFor(() => expect(replaceMock).toHaveBeenCalled());
        expect(addWorkspaceAccountsSpy).toHaveBeenCalledWith({
            urlParams: { id: workspace.id },
            body: { accounts: [first, second], details: {} },
        });
    });

    it('disables adding until an account is picked', async () => {
        render(createTestComponent());

        expect(getAddButton()).toBeDisabled();
        expect(getAddButton()).toHaveTextContent(
            'app.workspace.workspaceGettingStarted.action.add',
        );

        await userEvent.click(screen.getByText('pick one'));
        expect(getAddButton()).toHaveTextContent(
            'app.workspace.workspaceGettingStarted.action.addOne',
        );
    });

    it('writes only once on a double click', async () => {
        addWorkspaceAccountsSpy.mockReturnValue(new Promise(() => undefined));
        render(createTestComponent());

        fireEvent.click(getLaterButton());
        fireEvent.click(getLaterButton());

        await waitFor(() => expect(addWorkspaceAccountsSpy).toHaveBeenCalled());
        expect(addWorkspaceAccountsSpy).toHaveBeenCalledTimes(1);
    });

    it('shows an error, keeps the selection and the onboarding when the accounts cannot be added', async () => {
        workspaceOnboardingUtils.markOnboardingPending();
        addWorkspaceAccountsSpy.mockRejectedValueOnce(new Error('storage'));
        render(createTestComponent());

        await userEvent.click(screen.getByText('pick one'));
        await userEvent.click(getAddButton());

        expect(
            await screen.findByText(
                'app.workspace.workspaceGettingStarted.error',
            ),
        ).toBeInTheDocument();
        expect(replaceMock).not.toHaveBeenCalled();
        expect(workspaceOnboardingUtils.isOnboardingPending()).toBe(true);
        expect(getAddButton()).toBeEnabled();
        expect(selectSpy).toHaveBeenLastCalledWith(
            expect.objectContaining({ value: [first] }),
            undefined,
        );

        await userEvent.click(getAddButton());
        await waitFor(() => expect(replaceMock).toHaveBeenCalled());
    });

    it('opens the create account dialog and selects the account it creates', async () => {
        const created = buildAccount(
            '0x9cE7B2b1F8a1A7d2dF0E43a4f7C2B1a3E5d6C7b8',
        );
        render(createTestComponent());

        await userEvent.click(screen.getByText('pick one'));
        const createButton = screen.getByRole('button', {
            name: 'app.workspace.workspaceGettingStarted.action.createAccount',
        });
        expect(createButton).toHaveClass('bg-accent-default-inverse');
        await userEvent.click(createButton);

        expect(openCreateAccountMock).toHaveBeenCalledWith({
            onCreated: expect.any(Function),
        });
        const [{ onCreated }] = openCreateAccountMock.mock.calls[0];
        act(() => onCreated(created));

        expect(selectSpy).toHaveBeenLastCalledWith(
            expect.objectContaining({ value: [first, created] }),
            undefined,
        );
        expect(pushMock).not.toHaveBeenCalled();
    });

    it('names the accounts not created here in the new workspace, and goes to it only once they are named', async () => {
        const nameSafesMock = jest.fn();
        const useWorkspaceNameSafesSpy = jest
            .spyOn(useWorkspaceNameSafesModule, 'useWorkspaceNameSafes')
            .mockReturnValue(nameSafesMock);
        const created = buildAccount(
            '0x9cE7B2b1F8a1A7d2dF0E43a4f7C2B1a3E5d6C7b8',
        );
        render(createTestComponent());

        await userEvent.click(screen.getByText('pick one'));
        await userEvent.click(
            screen.getByRole('button', {
                name: 'app.workspace.workspaceGettingStarted.action.createAccount',
            }),
        );
        const [{ onCreated }] = openCreateAccountMock.mock.calls[0];
        act(() => onCreated(created, { name: 'Ops Safe' }));
        await userEvent.click(getAddButton());

        await waitFor(() =>
            expect(nameSafesMock).toHaveBeenCalledWith(
                workspace.id,
                [first],
                expect.any(Function),
            ),
        );
        expect(replaceMock).not.toHaveBeenCalled();

        const [, , onDone] = nameSafesMock.mock.calls[0];
        act(() => onDone());
        expect(replaceMock).toHaveBeenCalled();
        useWorkspaceNameSafesSpy.mockRestore();
    });

    it('adds an account it created with its name, saved as its alias', async () => {
        const created = buildAccount(
            '0x9cE7B2b1F8a1A7d2dF0E43a4f7C2B1a3E5d6C7b8',
        );
        render(createTestComponent());

        await userEvent.click(
            screen.getByRole('button', {
                name: 'app.workspace.workspaceGettingStarted.action.createAccount',
            }),
        );
        const [{ onCreated }] = openCreateAccountMock.mock.calls[0];
        act(() => onCreated(created, { name: 'Ops Safe' }));
        await userEvent.click(getAddButton());

        await waitFor(() =>
            expect(addWorkspaceAccountsSpy).toHaveBeenCalledWith({
                urlParams: { id: workspace.id },
                body: {
                    accounts: [created],
                    details: { [created.id]: { name: 'Ops Safe' } },
                },
            }),
        );
    });

    it('tells how far the scan of the networks is while suggestions load', () => {
        mockSuggestions({ isPending: true });
        render(createTestComponent());

        expect(screen.getByRole('status')).toHaveTextContent(
            /workspaceGettingStarted.scanning.*found=1/,
        );
    });

    it('does not show the scan status while the suggestions are read again in the background', async () => {
        useSuggestionsSpy
            .mockReset()
            .mockImplementation(useWorkspaceAccountSuggestions);
        const getAccountSuggestionsSpy = jest
            .spyOn(workspaceQueryService, 'getAccountSuggestions')
            .mockResolvedValueOnce({
                data: [
                    {
                        account: first,
                        role: WorkspaceAccountSuggestionRole.MEMBER,
                    },
                ],
                metadata: {
                    page: 1,
                    pageSize: 1,
                    totalPages: 1,
                    totalRecords: 1,
                },
                isIncomplete: false,
            })
            .mockReturnValueOnce(new Promise(() => undefined));
        const queryClient = new QueryClient();
        render(createTestComponent(queryClient));
        expect(await screen.findByRole('status')).toBeInTheDocument();
        await waitFor(() =>
            expect(screen.queryByRole('status')).not.toBeInTheDocument(),
        );

        act(() => void queryClient.invalidateQueries());

        await waitFor(() =>
            expect(getAccountSuggestionsSpy).toHaveBeenCalledTimes(2),
        );
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
        getAccountSuggestionsSpy.mockRestore();
    });

    it('warns outside the selector when accounts could not be loaded, and retries', async () => {
        const refetch = jest.fn();
        mockSuggestions({ isIncomplete: true, refetch });
        render(createTestComponent());

        expect(
            screen.getByText('app.workspace.workspaceAccountSelect.incomplete'),
        ).toBeInTheDocument();
        await userEvent.click(
            screen.getByRole('button', {
                name: 'app.workspace.workspaceAccountSelect.retry',
            }),
        );
        expect(refetch).toHaveBeenCalled();
    });

    it('shows only an empty card when the wallet has no accounts', () => {
        mockSuggestions({ suggestions: [] });
        render(createTestComponent());

        expect(
            screen.getByText(
                'app.workspace.workspaceGettingStarted.emptyState.heading',
            ),
        ).toBeInTheDocument();
        expect(selectSpy).not.toHaveBeenCalled();
        expect(
            screen.queryByRole('button', {
                name: /workspaceGettingStarted.action.later/,
            }),
        ).not.toBeInTheDocument();
    });

    it('selects the account created from the empty card, which gives way to the selector', async () => {
        mockSuggestions({ suggestions: [] });
        render(createTestComponent());

        await userEvent.click(
            screen.getByRole('button', {
                name: 'app.workspace.workspaceGettingStarted.action.createAccount',
            }),
        );

        const [{ onCreated }] = openCreateAccountMock.mock.calls[0];
        act(() => onCreated(first));
        // Already selected: not added twice.
        act(() => onCreated(first));

        expect(
            screen.queryByText(
                'app.workspace.workspaceGettingStarted.emptyState.heading',
            ),
        ).not.toBeInTheDocument();
        expect(selectSpy).toHaveBeenLastCalledWith(
            expect.objectContaining({ value: [first] }),
            undefined,
        );
        expect(getAddButton()).toBeEnabled();
    });

    it('keeps the selector once an account was created from the empty card, even unchecked', async () => {
        mockSuggestions({ suggestions: [] });
        render(createTestComponent());
        await userEvent.click(
            screen.getByRole('button', {
                name: 'app.workspace.workspaceGettingStarted.action.createAccount',
            }),
        );

        const [{ onCreated }] = openCreateAccountMock.mock.calls[0];
        act(() => onCreated(first));
        act(() => selectSpy.mock.lastCall?.[0].onChange([]));

        expect(
            screen.queryByText(
                'app.workspace.workspaceGettingStarted.emptyState.heading',
            ),
        ).not.toBeInTheDocument();
        expect(selectSpy).toHaveBeenLastCalledWith(
            expect.objectContaining({ value: [] }),
            undefined,
        );
    });

    it('opens the selector on its address view from the empty card', async () => {
        mockSuggestions({ suggestions: [] });
        render(createTestComponent());

        await userEvent.click(
            screen.getByRole('button', {
                name: 'app.workspace.workspaceGettingStarted.emptyState.addByAddress',
            }),
        );

        expect(selectSpy).toHaveBeenLastCalledWith(
            expect.objectContaining({ initialMode: 'address' }),
            undefined,
        );
        expect(
            screen.queryByText(
                'app.workspace.workspaceGettingStarted.emptyState.heading',
            ),
        ).not.toBeInTheDocument();
        expect(getLaterButton()).toBeInTheDocument();
        expect(
            screen.getByRole('button', {
                name: 'app.workspace.workspaceGettingStarted.action.createAccount',
            }),
        ).toHaveClass('bg-accent-default');
    });

    it('brings the empty card back when the address view closes with nothing added', async () => {
        mockSuggestions({ suggestions: [] });
        render(createTestComponent());
        await userEvent.click(
            screen.getByRole('button', {
                name: 'app.workspace.workspaceGettingStarted.emptyState.addByAddress',
            }),
        );

        await userEvent.click(screen.getByText('back to list'));

        expect(
            screen.getByText(
                'app.workspace.workspaceGettingStarted.emptyState.heading',
            ),
        ).toBeInTheDocument();
    });

    it('keeps the selector once an account was added by address, even unchecked', async () => {
        mockSuggestions({ suggestions: [] });
        render(createTestComponent());
        await userEvent.click(
            screen.getByRole('button', {
                name: 'app.workspace.workspaceGettingStarted.emptyState.addByAddress',
            }),
        );

        await userEvent.click(screen.getByText('pick one'));
        await userEvent.click(screen.getByText('back to list'));
        act(() => selectSpy.mock.lastCall?.[0].onChange([]));

        expect(await screen.findByText('back to list')).toBeInTheDocument();
        expect(
            screen.queryByText(
                'app.workspace.workspaceGettingStarted.emptyState.heading',
            ),
        ).not.toBeInTheDocument();
    });

    it('shows the empty card to a switched wallet with no accounts, whatever the last one picked', async () => {
        const { rerender } = render(createTestComponent());
        await userEvent.click(screen.getByText('pick one'));

        mockWalletAddress(otherWallet);
        mockSuggestions({ suggestions: [] });
        rerender(createTestComponent());

        expect(
            screen.getByText(
                'app.workspace.workspaceGettingStarted.emptyState.heading',
            ),
        ).toBeInTheDocument();
    });

    it('keeps the selector, with creating primary, when an incomplete scan found nothing', () => {
        mockSuggestions({ suggestions: [], isIncomplete: true });
        render(createTestComponent());

        expect(
            screen.queryByText(
                'app.workspace.workspaceGettingStarted.emptyState.heading',
            ),
        ).not.toBeInTheDocument();
        expect(screen.getByText('pick one')).toBeInTheDocument();
        expect(
            screen.getByRole('button', {
                name: 'app.workspace.workspaceGettingStarted.action.createAccount',
            }),
        ).toHaveClass('bg-accent-default');
    });

    it('keeps the selection reachable, with creating secondary, when the suggestions are read again with none left', async () => {
        const { rerender } = render(createTestComponent());
        await userEvent.click(screen.getByText('pick one'));

        mockSuggestions({ suggestions: [] });
        rerender(createTestComponent());

        expect(
            screen.queryByText(
                'app.workspace.workspaceGettingStarted.emptyState.heading',
            ),
        ).not.toBeInTheDocument();
        expect(
            screen.getByRole('button', {
                name: /workspaceGettingStarted.action.addOne/,
            }),
        ).toBeEnabled();
        expect(
            screen.getByRole('button', {
                name: 'app.workspace.workspaceGettingStarted.action.createAccount',
            }),
        ).toHaveClass('bg-accent-default-inverse');
    });

    it('shows the empty card to a switched wallet with no accounts, even after an account was added by address', async () => {
        mockSuggestions({ suggestions: [] });
        const { rerender } = render(createTestComponent());
        await userEvent.click(
            screen.getByRole('button', {
                name: 'app.workspace.workspaceGettingStarted.emptyState.addByAddress',
            }),
        );
        await userEvent.click(screen.getByText('pick one'));
        await userEvent.click(screen.getByText('back to list'));

        mockWalletAddress(otherWallet);
        rerender(createTestComponent());

        expect(
            screen.getByText(
                'app.workspace.workspaceGettingStarted.emptyState.heading',
            ),
        ).toBeInTheDocument();
    });

    it('opens a switched wallet on the list, even from the address view', async () => {
        mockSuggestions({ suggestions: [] });
        const { rerender } = render(createTestComponent());
        await userEvent.click(
            screen.getByRole('button', {
                name: 'app.workspace.workspaceGettingStarted.emptyState.addByAddress',
            }),
        );

        mockSuggestions();
        mockWalletAddress(otherWallet);
        rerender(createTestComponent());

        expect(selectSpy).toHaveBeenLastCalledWith(
            expect.objectContaining({ initialMode: 'list' }),
            undefined,
        );
    });

    it('prefetches the landing page on mount', () => {
        render(createTestComponent());

        expect(prefetchMock).toHaveBeenCalledWith('/');
    });

    it('returns to the landing page without prompting to reconnect when the wallet disconnects', () => {
        const openWalletModalSpy = jest.spyOn(AppKit.modal!, 'open');
        const { rerender } = render(createTestComponent());
        expect(replaceMock).not.toHaveBeenCalled();

        useWalletConnectedSpy.mockReturnValue(false);
        rerender(createTestComponent());

        expect(replaceMock).toHaveBeenCalledWith('/');
        expect(openWalletModalSpy).not.toHaveBeenCalled();
        openWalletModalSpy.mockReset();
    });

    it('renders nothing once the wallet disconnects, so no wallet-less state shows before the landing page', () => {
        const { container, rerender } = render(createTestComponent());

        useWalletConnectedSpy.mockReturnValue(false);
        rerender(createTestComponent());

        expect(container).toBeEmptyDOMElement();
    });

    it('disconnects on close and lands on the landing page once disconnected', async () => {
        const { rerender } = render(createTestComponent());

        const isNotPrevented = fireEvent.click(
            screen.getByRole('link', { name: 'close' }),
        );

        expect(isNotPrevented).toBe(false);
        await waitFor(() => expect(disconnectMock).toHaveBeenCalled());
        expect(replaceMock).not.toHaveBeenCalled();

        useWalletConnectedSpy.mockReturnValue(false);
        rerender(createTestComponent());

        expect(prefetchMock).toHaveBeenCalledWith('/');
        expect(replaceMock).toHaveBeenCalledTimes(1);
        expect(replaceMock).toHaveBeenCalledWith('/');
    });

    it('leaves for the landing page on close even when the disconnect fails', async () => {
        disconnectMock.mockRejectedValue(new Error('disconnect'));
        render(createTestComponent());

        await userEvent.click(screen.getByRole('link', { name: 'close' }));

        await waitFor(() => expect(replaceMock).toHaveBeenCalledWith('/'));
    });

    it('clears the selection when the wallet switches to another account', async () => {
        const { rerender } = render(createTestComponent());
        await userEvent.click(screen.getByText('pick one'));
        expect(selectSpy).toHaveBeenLastCalledWith(
            expect.objectContaining({ value: [first] }),
            undefined,
        );

        mockWalletAddress(otherWallet);
        rerender(createTestComponent());

        expect(selectSpy).toHaveBeenLastCalledWith(
            expect.objectContaining({ value: [] }),
            undefined,
        );
    });

    describe('analytics', () => {
        const trackSpy = jest.spyOn(plausibleAnalyticsUtils, 'track');

        beforeEach(() => {
            trackSpy.mockClear().mockImplementation(() => undefined);
        });

        afterEach(() => {
            trackSpy.mockReset();
        });

        it('tracks each account added, then the success with the account count, all with the workspace', async () => {
            const created = {
                ...buildAccount('0x9cE7B2b1F8a1A7d2dF0E43a4f7C2B1a3E5d6C7b8'),
                type: WorkspaceAccountType.SAFE,
            };
            render(createTestComponent());

            await userEvent.click(screen.getByText('pick one'));
            await userEvent.click(
                screen.getByRole('button', {
                    name: 'app.workspace.workspaceGettingStarted.action.createAccount',
                }),
            );
            const [{ onCreated }] = openCreateAccountMock.mock.calls[0];
            act(() => onCreated(created, { name: 'Ops Safe' }));
            await userEvent.click(getAddButton());
            await waitFor(() =>
                expect(trackSpy).toHaveBeenCalledWith(
                    'getting_started_success',
                    { accountCount: 2 },
                    { targetWorkspaceId: workspace.id },
                ),
            );

            // The created account started its adding in the create dialog.
            expect(trackSpy).toHaveBeenCalledWith('account_add_start', {
                method: 'existing',
                count: 1,
            });
            expect(trackSpy).toHaveBeenCalledWith(
                'account_add_success',
                {
                    method: 'existing',
                    accountType: 'dao',
                    network: Network.ETHEREUM_MAINNET,
                },
                {
                    targetNetwork: Network.ETHEREUM_MAINNET,
                    targetAddress: first.address,
                    targetWorkspaceId: workspace.id,
                },
            );
            expect(trackSpy).toHaveBeenCalledWith(
                'account_add_success',
                {
                    method: 'create',
                    accountType: 'safe',
                    network: Network.ETHEREUM_MAINNET,
                },
                {
                    targetNetwork: Network.ETHEREUM_MAINNET,
                    targetAddress: created.address,
                    targetWorkspaceId: workspace.id,
                },
            );
            expect(trackSpy.mock.calls.map(([event]) => event)).toEqual([
                'getting_started_start',
                'account_add_start',
                'account_add_success',
                'account_add_success',
                'getting_started_success',
            ]);
        });

        it('tracks a success with no account and no adding when added later', async () => {
            render(createTestComponent());

            await userEvent.click(getLaterButton());
            await waitFor(() =>
                expect(trackSpy).toHaveBeenCalledWith(
                    'getting_started_success',
                    { accountCount: 0 },
                    { targetWorkspaceId: workspace.id },
                ),
            );

            expect(trackSpy.mock.calls.map(([event]) => event)).toEqual([
                'getting_started_start',
                'getting_started_success',
            ]);
        });

        it('tracks no success when the accounts cannot be added', async () => {
            addWorkspaceAccountsSpy.mockRejectedValueOnce(new Error('storage'));
            render(createTestComponent());

            await userEvent.click(screen.getByText('pick one'));
            await userEvent.click(getAddButton());
            await screen.findByText(
                'app.workspace.workspaceGettingStarted.error',
            );

            expect(trackSpy.mock.calls.map(([event]) => event)).toEqual([
                'getting_started_start',
                'account_add_start',
            ]);
        });
    });
});
