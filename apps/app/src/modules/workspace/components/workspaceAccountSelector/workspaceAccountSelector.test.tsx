import {
    AddressResolutionProvider,
    addressEntryKey,
    addressUtils,
    GukModulesProvider,
    IconType,
} from '@aragon/gov-ui-kit';
import { QueryClient } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import * as NextNavigation from 'next/navigation';
import safeWallet from '@/assets/images/safeWallet.png';
import { queryClientConfig } from '@/modules/application/constants/reactQuery';
import { daoService, Network } from '@/shared/api/daoService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import {
    generateDao,
    generateDialogContext,
    ReactQueryWrapper,
} from '@/shared/testUtils';
import { ipfsUtils } from '@/shared/utils/ipfsUtils';
import { workspaceQueryService } from '../../api/workspaceQueryService';
import {
    type IWorkspace,
    type IWorkspaceAccount,
    WorkspaceAccountType,
    workspaceService,
} from '../../api/workspaceService';
import * as useWorkspaceAccountOptionsHook from '../../hooks/useWorkspaceAccountOptions';
import * as useWorkspaceAddAccountsDialogModule from '../../hooks/useWorkspaceAddAccountsDialog';
import {
    type IWorkspaceAccountSelectorProps,
    WorkspaceAccountSelector,
} from './workspaceAccountSelector';

// The test file transform exports images as a bare file name, which has no `src`; mock it as Next.js would.
jest.mock('@/assets/images/safeWallet.png', () => ({
    __esModule: true,
    default: { src: '/assets/safeWallet.png' },
}));

describe('<WorkspaceAccountSelector /> component', () => {
    // The avatar only mounts its image once the browser reports it as loaded, which jsdom never does.
    const imageSpies: jest.SpyInstance[] = [];
    const stubImageLoading = () => {
        imageSpies.push(
            jest
                .spyOn(HTMLImageElement.prototype, 'complete', 'get')
                .mockReturnValue(true),
            jest
                .spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get')
                .mockReturnValue(1),
        );
    };

    const daoAddress = '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5';

    const getWorkspaceSpy = jest.spyOn(workspaceService, 'getWorkspace');
    const getDaoSpy = jest.spyOn(daoService, 'getDao');
    const getMemberListSpy = jest.spyOn(workspaceQueryService, 'getMemberList');
    const cidToSrcSpy = jest.spyOn(ipfsUtils, 'cidToSrc');
    const useWorkspaceAccountOptionsSpy = jest.spyOn(
        useWorkspaceAccountOptionsHook,
        'useWorkspaceAccountOptions',
    );
    const usePathnameSpy = jest.spyOn(NextNavigation, 'usePathname');

    const daoAccount: IWorkspaceAccount = {
        id: `${Network.ETHEREUM_SEPOLIA}-${daoAddress}`,
        type: WorkspaceAccountType.DAO,
        address: daoAddress,
        network: Network.ETHEREUM_SEPOLIA,
    };

    const workspace: IWorkspace = {
        id: 'test-workspace',
        name: 'Test Workspace',
        description: '',
        avatar: 'workspace-cid',
        links: [],
        accounts: [daoAccount],
        targets: [],
    };

    const allAccountsOption: useWorkspaceAccountOptionsHook.IWorkspaceAccountOption =
        {
            id: 'all',
            label: 'All accounts',
            isAllAccounts: true,
            isExternal: false,
        };

    const daoOption: useWorkspaceAccountOptionsHook.IWorkspaceAccountOption = {
        id: daoAccount.id,
        label: 'Demo DAO',
        hasName: true,
        account: daoAccount,
        isAllAccounts: false,
        isExternal: false,
    };

    const safeAddress = '0x1234567890123456789012345678901234567890';

    const safeAccount: IWorkspaceAccount = {
        id: `${Network.ETHEREUM_SEPOLIA}-${safeAddress}`,
        type: WorkspaceAccountType.SAFE,
        address: safeAddress,
        network: Network.ETHEREUM_SEPOLIA,
    };

    const safeOption: useWorkspaceAccountOptionsHook.IWorkspaceAccountOption = {
        id: safeAccount.id,
        label: 'Treasury Safe',
        hasName: true,
        account: safeAccount,
        isAllAccounts: false,
        isExternal: false,
    };

    const mockAccountOptions = (
        result?: Partial<useWorkspaceAccountOptionsHook.IUseWorkspaceAccountOptionsResult>,
    ) =>
        useWorkspaceAccountOptionsSpy.mockReturnValue({
            options: [allAccountsOption, daoOption],
            accountId: allAccountsOption.id,
            activeOption: allAccountsOption,
            isAllAccounts: true,
            scopedAccounts: [],
            isPending: false,
            ...result,
        });

    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');

    beforeEach(() => {
        useDialogContextSpy.mockReturnValue(generateDialogContext());
        getWorkspaceSpy.mockResolvedValue(workspace);
        getDaoSpy.mockResolvedValue(
            generateDao({ id: daoAccount.id, avatar: 'dao-cid' }),
        );
        cidToSrcSpy.mockImplementation((cid) =>
            cid != null ? `https://ipfs/${cid}` : undefined,
        );
        usePathnameSpy.mockReturnValue(
            '/workspace/test-workspace/all/proposals',
        );
        mockAccountOptions();
    });

    afterEach(() => {
        imageSpies.splice(0).forEach((spy) => spy.mockRestore());
        useDialogContextSpy.mockReset();
        getWorkspaceSpy.mockReset();
        getDaoSpy.mockReset();
        getMemberListSpy.mockReset();
        cidToSrcSpy.mockReset();
        useWorkspaceAccountOptionsSpy.mockReset();
        usePathnameSpy.mockReset();
    });

    const createTestComponent = (
        props?: Partial<IWorkspaceAccountSelectorProps>,
    ) => {
        const completeProps: IWorkspaceAccountSelectorProps = {
            workspaceId: workspace.id,
            ...props,
        };

        return (
            <GukModulesProvider>
                <ReactQueryWrapper client={new QueryClient(queryClientConfig)}>
                    <WorkspaceAccountSelector {...completeProps} />
                </ReactQueryWrapper>
            </GukModulesProvider>
        );
    };

    it('displays the name of the active option on the trigger', () => {
        render(createTestComponent());

        expect(
            screen.getByRole('button', { name: /All accounts/ }),
        ).toBeInTheDocument();
    });

    it('summarizes account avatars beyond the first two on the aggregated trigger', () => {
        mockAccountOptions({
            options: [
                allAccountsOption,
                daoOption,
                safeOption,
                {
                    ...safeOption,
                    id: 'operations-safe',
                    label: 'Operations Safe',
                },
                {
                    ...safeOption,
                    id: 'reserve-safe',
                    label: 'Reserve Safe',
                },
            ],
        });
        render(createTestComponent());

        expect(screen.getByText('+2')).toBeInTheDocument();
    });

    it('displays the address of the active account under its name', () => {
        mockAccountOptions({ activeOption: daoOption, isAllAccounts: false });
        render(createTestComponent());

        expect(
            screen.getByText(addressUtils.truncateAddress(daoAddress)),
        ).toBeInTheDocument();
    });

    it('shows an unnamed account by its address, once', () => {
        const unnamed = { ...daoOption, hasName: false };
        mockAccountOptions({ activeOption: unnamed, isAllAccounts: false });
        render(createTestComponent());

        expect(
            screen.getAllByText(addressUtils.truncateAddress(daoAddress)),
        ).toHaveLength(1);
    });

    it('shows the address book name of an unnamed account', () => {
        const unnamed = { ...daoOption, hasName: false };
        mockAccountOptions({ activeOption: unnamed, isAllAccounts: false });
        render(
            <AddressResolutionProvider
                entries={
                    new Map([
                        [
                            addressEntryKey(
                                daoAddress,
                                networkDefinitions[Network.ETHEREUM_SEPOLIA].id,
                            ),
                            [{ label: 'Ops wallet', source: 'workspace' }],
                        ],
                    ])
                }
            >
                {createTestComponent()}
            </AddressResolutionProvider>,
        );

        expect(screen.getByText('Ops wallet')).toBeInTheDocument();
        expect(
            screen.queryByText(addressUtils.truncateAddress(daoAddress)),
        ).not.toBeInTheDocument();
    });

    it('shows a named account once, with the plain short address below, in the trigger and the menu', async () => {
        // The account is also named by the workspace (an account of the workspace) and by ENS for the same address.
        const chainId = networkDefinitions[Network.ETHEREUM_SEPOLIA].id;
        mockAccountOptions({ activeOption: daoOption, isAllAccounts: false });
        render(
            <AddressResolutionProvider
                entries={
                    new Map([
                        [
                            addressEntryKey(daoAddress, chainId),
                            [
                                {
                                    label: 'Demo DAO',
                                    source: 'workspace' as const,
                                },
                            ],
                        ],
                    ])
                }
                resolve={() =>
                    Promise.resolve([{ label: 'demo.eth', source: 'ens' }])
                }
            >
                {createTestComponent()}
            </AddressResolutionProvider>,
        );

        const trigger = screen.getByRole('button');
        expect(within(trigger).getAllByText('Demo DAO')).toHaveLength(1);
        expect(
            within(trigger).getByText(addressUtils.truncateAddress(daoAddress)),
        ).toBeInTheDocument();

        await userEvent.click(trigger);
        const item = await screen.findByRole('menuitem', { name: /Demo DAO/ });
        expect(within(item).getAllByText('Demo DAO')).toHaveLength(1);
        expect(
            within(item).getByText(addressUtils.truncateAddress(daoAddress)),
        ).toBeInTheDocument();
        expect(screen.queryByText('demo.eth')).not.toBeInTheDocument();
    });

    it('lists every option with its avatar, using the account avatars for the aggregated option, then the add account item', async () => {
        stubImageLoading();
        mockAccountOptions({
            options: [allAccountsOption, daoOption, safeOption],
        });
        render(createTestComponent());

        await waitFor(() =>
            expect(cidToSrcSpy).toHaveBeenCalledWith('dao-cid'),
        );
        await userEvent.click(screen.getByRole('button'));

        const items = await screen.findAllByRole('menuitem');
        expect(items).toHaveLength(4);
        expect(items[0]).toHaveTextContent('All accounts');
        expect(items[1]).toHaveTextContent('Demo DAO');
        expect(items[2]).toHaveTextContent('Treasury Safe');
        expect(items[3]).toHaveTextContent(
            /workspaceAccountSelector\.addAccount$/,
        );
        await waitFor(() =>
            expect(
                within(items[0])
                    .getAllByRole('img', { hidden: true })
                    .map((avatar) => avatar.getAttribute('src')),
            ).toEqual(['https://ipfs/dao-cid', safeWallet.src]),
        );
    });

    it('sizes a single-account stack like the account rows in the menu, keeping md on the trigger', async () => {
        stubImageLoading();
        mockAccountOptions({ options: [allAccountsOption, daoOption] });
        render(createTestComponent());

        const trigger = screen.getByRole('button');
        await userEvent.click(trigger);

        const allAccountsItem = await screen.findByRole('menuitem', {
            name: 'All accounts',
        });
        const menuAvatar = await within(allAccountsItem).findByRole('img', {
            hidden: true,
        });
        const triggerAvatar = within(trigger).getByRole('img', {
            hidden: true,
        });
        // Avatar slots: `size-6` is sm, `size-8` is md.
        expect(menuAvatar.closest('.size-6')).not.toBeNull();
        expect(triggerAvatar.closest('.size-8')).not.toBeNull();
    });

    it('opens the add accounts dialog from the add account item', async () => {
        const openAddAccounts = jest.fn();
        jest.spyOn(
            useWorkspaceAddAccountsDialogModule,
            'useWorkspaceAddAccountsDialog',
        ).mockReturnValue(openAddAccounts);
        render(createTestComponent());

        await userEvent.click(screen.getByRole('button'));
        await userEvent.click(
            await screen.findByRole('menuitem', {
                name: /workspaceAccountSelector\.addAccount$/,
            }),
        );

        expect(
            useWorkspaceAddAccountsDialogModule.useWorkspaceAddAccountsDialog,
        ).toHaveBeenCalledWith('test-workspace');
        expect(openAddAccounts).toHaveBeenCalled();
    });

    it.each([
        {
            section: 'proposals',
            allSection: 'proposals',
            safeSection: 'overview',
        },
        {
            section: 'permissions',
            allSection: 'overview',
            safeSection: 'overview',
        },
        {
            section: 'settings',
            allSection: 'overview',
            safeSection: 'settings',
        },
    ])(
        'links the options without $section to their overview',
        async ({ section, allSection, safeSection }) => {
            usePathnameSpy.mockReturnValue(
                `/workspace/test-workspace/${daoAccount.id}/${section}`,
            );
            mockAccountOptions({
                options: [allAccountsOption, daoOption, safeOption],
                activeOption: daoOption,
                isAllAccounts: false,
            });
            render(createTestComponent());

            await userEvent.click(screen.getByRole('button'));

            const [all, dao, safe] = await screen.findAllByRole('menuitem');
            expect(all).toHaveAttribute(
                'href',
                `/workspace/test-workspace/all/${allSection}`,
            );
            expect(dao).toHaveAttribute(
                'href',
                `/workspace/test-workspace/${daoAccount.id}/${section}`,
            );
            expect(safe).toHaveAttribute(
                'href',
                `/workspace/test-workspace/${safeAccount.id}/${safeSection}`,
            );
        },
    );

    // A segment the app has no route for renders the section-not-found page under every scope, so it is carried over
    // as is rather than read as a restricted section.
    it('keeps a section the app has no route for on every option', async () => {
        usePathnameSpy.mockReturnValue(
            `/workspace/test-workspace/${daoAccount.id}/unknown`,
        );
        mockAccountOptions({
            options: [allAccountsOption, daoOption, safeOption],
            activeOption: daoOption,
            isAllAccounts: false,
        });
        render(createTestComponent());

        await userEvent.click(screen.getByRole('button'));

        const [all, dao, safe] = await screen.findAllByRole('menuitem');
        expect(all).toHaveAttribute(
            'href',
            '/workspace/test-workspace/all/unknown',
        );
        expect(dao).toHaveAttribute(
            'href',
            `/workspace/test-workspace/${daoAccount.id}/unknown`,
        );
        expect(safe).toHaveAttribute(
            'href',
            `/workspace/test-workspace/${safeAccount.id}/unknown`,
        );
    });

    it('renders every option as a link to the current section of its own account scope', async () => {
        render(createTestComponent());

        await userEvent.click(screen.getByRole('button'));

        const items = await screen.findAllByRole('menuitem');
        expect(items[0]).toHaveAttribute(
            'href',
            '/workspace/test-workspace/all/proposals',
        );
        expect(items[1]).toHaveAttribute(
            'href',
            `/workspace/test-workspace/${daoAccount.id}/proposals`,
        );
    });

    it('links to the overview when the current URL names no section', async () => {
        usePathnameSpy.mockReturnValue('/workspace/test-workspace');
        render(createTestComponent());

        await userEvent.click(screen.getByRole('button'));

        expect(
            await screen.findByRole('menuitem', { name: /Demo DAO/ }),
        ).toHaveAttribute(
            'href',
            `/workspace/test-workspace/${daoAccount.id}/overview`,
        );
    });

    // A member page names a record below the section, and only the section is carried over: switching account
    // links to the members page of each account, not that member under it.
    it('links a member page to the members page of each account', async () => {
        const memberAddress = '0x1234567890123456789012345678901234567890';
        usePathnameSpy.mockReturnValue(
            `/workspace/test-workspace/${daoAccount.id}/members/${memberAddress}`,
        );
        render(createTestComponent());

        await userEvent.click(screen.getByRole('button'));

        expect(
            await screen.findByRole('menuitem', { name: /Demo DAO/ }),
        ).toHaveAttribute(
            'href',
            `/workspace/test-workspace/${daoAccount.id}/members`,
        );
        // Switching account must cost no lookup of its own.
        expect(getMemberListSpy).not.toHaveBeenCalled();
    });

    it('checks only the option named by the URL and shows each account address below its name', async () => {
        mockAccountOptions({
            accountId: daoOption.id,
            activeOption: daoOption,
            isAllAccounts: false,
        });
        render(createTestComponent());

        await userEvent.click(screen.getByRole('button'));

        const items = await screen.findAllByRole('menuitem');
        expect(
            within(items[1] as HTMLElement).getByTestId(IconType.CHECKMARK),
        ).toBeInTheDocument();
        expect(
            within(items[0] as HTMLElement).queryByTestId(
                IconType.CHEVRON_RIGHT,
            ),
        ).not.toBeInTheDocument();
        expect(
            within(items[1] as HTMLElement).getByText(
                addressUtils.truncateAddress(daoOption.account!.address),
            ),
        ).toBeInTheDocument();
    });

    it('renders nothing until the workspace is read', () => {
        getWorkspaceSpy.mockReturnValue(new Promise(() => undefined));
        mockAccountOptions({ options: [allAccountsOption] });
        const { container } = render(createTestComponent());

        expect(container).toBeEmptyDOMElement();
    });

    it('offers to add an account to a workspace holding none', async () => {
        stubImageLoading();
        getWorkspaceSpy.mockResolvedValue({ ...workspace, accounts: [] });
        mockAccountOptions({ options: [allAccountsOption] });
        render(createTestComponent());

        await userEvent.click(await screen.findByRole('button'));

        const items = await screen.findAllByRole('menuitem');
        expect(items).toHaveLength(2);
        expect(within(items[0]).getByText('All accounts')).toBeInTheDocument();
        expect(
            await within(items[0]).findByRole('img', { hidden: true }),
        ).toHaveAttribute('src', 'https://ipfs/workspace-cid');
        expect(items[1]).toHaveTextContent(
            /workspaceAccountSelector\.addAccount$/,
        );
    });

    it('badges each account option with its network, not the aggregated one', async () => {
        stubImageLoading();
        mockAccountOptions({ options: [allAccountsOption, safeOption] });
        render(createTestComponent());

        await userEvent.click(screen.getByRole('button'));

        const { name, logo } = networkDefinitions[Network.ETHEREUM_SEPOLIA];
        const item = await screen.findByRole('menuitem', {
            name: /Treasury Safe/,
        });
        expect(await within(item).findByRole('img', { name })).toHaveAttribute(
            'src',
            logo,
        );
        const allItem = screen.getByRole('menuitem', { name: /All accounts/ });
        expect(
            within(allItem).queryByRole('img', { name }),
        ).not.toBeInTheDocument();
    });

    it('renders a Safe option with the Safe wallet avatar', async () => {
        stubImageLoading();
        mockAccountOptions({ options: [allAccountsOption, safeOption] });
        render(createTestComponent());

        await userEvent.click(screen.getByRole('button'));

        const item = await screen.findByRole('menuitem', {
            name: /Treasury Safe/,
        });
        expect(
            await within(item).findByRole('img', {
                name: /workspaceAccountAvatar\.safe/,
            }),
        ).toHaveAttribute('src', safeWallet.src);
    });

    it('shows the avatar your workspace keeps for a Safe option', async () => {
        stubImageLoading();
        getWorkspaceSpy.mockResolvedValue({
            ...workspace,
            aliases: [
                {
                    address: safeAddress,
                    network: Network.ETHEREUM_SEPOLIA,
                    name: 'Treasury Safe',
                    avatar: 'safe-cid',
                    updatedAt: 1,
                },
            ],
        });
        mockAccountOptions({ options: [allAccountsOption, safeOption] });
        render(createTestComponent());

        await userEvent.click(screen.getByRole('button'));

        const item = await screen.findByRole('menuitem', {
            name: /Treasury Safe/,
        });
        expect(
            await within(item).findByRole('img', {
                name: /workspaceAccountAvatar\.safe/,
            }),
        ).toHaveAttribute('src', 'https://ipfs/safe-cid');
    });

    it('renders the selector for a workspace holding one Safe, with the Safe avatar on the trigger', async () => {
        stubImageLoading();
        mockAccountOptions({
            options: [allAccountsOption, safeOption],
            accountId: safeOption.id,
            activeOption: safeOption,
            isAllAccounts: false,
        });
        render(createTestComponent());

        const trigger = screen.getByRole('button', { name: /Treasury Safe/ });
        expect(await within(trigger).findByRole('img')).toHaveAttribute(
            'src',
            safeWallet.src,
        );
        // No network badge.
        expect(within(trigger).getAllByRole('img')).toHaveLength(1);
    });

    describe('external option', () => {
        const externalAddress = '0x1111111111111111111111111111111111111111';

        const externalAccount: IWorkspaceAccount = {
            id: `${Network.ETHEREUM_SEPOLIA}-${externalAddress}`,
            type: WorkspaceAccountType.DAO,
            address: externalAddress,
            network: Network.ETHEREUM_SEPOLIA,
        };

        const externalOption: useWorkspaceAccountOptionsHook.IWorkspaceAccountOption =
            {
                id: externalAccount.id,
                label: 'External DAO',
                hasName: true,
                account: externalAccount,
                isAllAccounts: false,
                isExternal: true,
            };

        beforeEach(() => {
            mockAccountOptions({
                options: [allAccountsOption, daoOption, externalOption],
                accountId: externalOption.id,
                activeOption: externalOption,
                isAllAccounts: false,
            });
        });

        it('shows the initials of an external option not resolved yet', async () => {
            const unplacedOption = { ...externalOption, account: undefined };
            mockAccountOptions({
                options: [allAccountsOption, daoOption, unplacedOption],
                accountId: unplacedOption.id,
                activeOption: unplacedOption,
                isAllAccounts: false,
            });
            render(createTestComponent());

            await userEvent.click(screen.getByRole('button'));

            const externalItem = await screen.findByRole('menuitem', {
                name: /External DAO/,
            });
            expect(within(externalItem).getByText('ED')).toBeInTheDocument();
        });

        it('marks only the external option as not part of the workspace', async () => {
            render(createTestComponent());

            await userEvent.click(screen.getByRole('button'));

            const externalItem = await screen.findByRole('menuitem', {
                name: /External DAO/,
            });
            expect(
                within(externalItem).getByText(/notInWorkspace$/),
            ).toBeInTheDocument();
            expect(externalItem).toHaveAttribute(
                'href',
                `/workspace/test-workspace/${externalAccount.id}/proposals`,
            );
            expect(
                within(
                    screen.getByRole('menuitem', { name: /Demo DAO/ }),
                ).queryByText(/notInWorkspace$/),
            ).not.toBeInTheDocument();
        });

        it('reads the avatar of an external DAO account', async () => {
            stubImageLoading();
            getDaoSpy.mockImplementation(({ urlParams }) =>
                Promise.resolve(
                    generateDao({
                        id: urlParams.id,
                        avatar:
                            urlParams.id === externalAccount.id
                                ? 'external-cid'
                                : 'dao-cid',
                    }),
                ),
            );
            render(createTestComponent());

            await userEvent.click(screen.getByRole('button'));

            const externalItem = await screen.findByRole('menuitem', {
                name: /External DAO/,
            });
            expect(
                await within(externalItem).findByRole('img', {
                    name: 'avatar',
                }),
            ).toHaveAttribute('src', 'https://ipfs/external-cid');
        });

        it('excludes the external account avatar from All accounts', async () => {
            stubImageLoading();
            render(createTestComponent());

            await userEvent.click(screen.getByRole('button'));

            const allAccountsItem = await screen.findByRole('menuitem', {
                name: 'All accounts',
            });
            await waitFor(() =>
                expect(
                    within(allAccountsItem)
                        .getAllByRole('img', { hidden: true })
                        .map((avatar) => avatar.getAttribute('src')),
                ).toEqual(['https://ipfs/dao-cid']),
            );
        });

        it('uses the workspace avatar for All accounts when only an external account exists', async () => {
            stubImageLoading();
            getWorkspaceSpy.mockResolvedValue({ ...workspace, accounts: [] });
            mockAccountOptions({
                options: [allAccountsOption, externalOption],
                accountId: externalOption.id,
                activeOption: externalOption,
                isAllAccounts: false,
            });
            render(createTestComponent());

            await userEvent.click(screen.getByRole('button'));

            const allAccountsItem = await screen.findByRole('menuitem', {
                name: 'All accounts',
            });
            expect(
                await within(allAccountsItem).findByRole('img', {
                    hidden: true,
                }),
            ).toHaveAttribute('src', 'https://ipfs/workspace-cid');
        });
    });
});
