import {
    AddressResolutionProvider,
    addressEntryKey,
    GukModulesProvider,
} from '@aragon/gov-ui-kit';
import { QueryClient } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import * as NextNavigation from 'next/navigation';
import {
    type IDaoPlugin,
    Network,
    PluginInterfaceType,
} from '@/shared/api/daoService';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import * as useDaoChainHook from '@/shared/hooks/useDaoChain';
import {
    generateDaoPlugin,
    generatePaginatedResponseMetadata,
    generateReactQueryInfiniteResultSuccess,
    ReactQueryWrapper,
} from '@/shared/testUtils';
import * as workspaceQueryService from '../../api/workspaceQueryService';
import {
    type IWorkspaceAccount,
    WorkspaceAccountType,
} from '../../api/workspaceService';
import {
    generateWorkspaceMember,
    generateWorkspaceMembership,
    generateWorkspaceQueryResponse,
} from '../../testUtils';
import {
    type IWorkspaceAccountPlugins,
    type IWorkspaceMemberListDefaultProps,
    WorkspaceMemberListDefault,
} from './workspaceMemberListDefault';

describe('<WorkspaceMemberListDefault /> component', () => {
    const daoAddress = '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5';
    const safeAddress = '0x5A0b54D5dc17e0AadC383d2db43B0a0D3E029c4c';
    const memberAddress = '0x1234567890123456789012345678901234567890';
    // The account page the rows link to, carrying the workspace selection of the list.
    const accountUrl = `/account/${Network.ETHEREUM_SEPOLIA}/${daoAddress}`;

    // Default governance of `generateWorkspaceMembership`, i.e. the body the links below are expected to name.
    const governanceAddress = '0x0000000000000000000000000000000000000001';
    // A membership-only body: no process of its own, so the rows below name only the body.
    const body = generateDaoPlugin({
        address: governanceAddress,
        isBody: true,
    });
    const bodyId = `${body.address}-${body.slug}`;

    /**
     * The plugin map the list is handed in production, where the bodies of an account are known.
     */
    const buildPlugins = (
        bodies: IDaoPlugin[],
        processes: IDaoPlugin[] = [],
    ): Record<string, IWorkspaceAccountPlugins> => ({
        [daoAccount.id]: { daoAddress, bodies, processes },
    });

    const daoAccount: IWorkspaceAccount = {
        id: `${Network.ETHEREUM_SEPOLIA}-${daoAddress}`,
        type: WorkspaceAccountType.DAO,
        address: daoAddress,
        network: Network.ETHEREUM_SEPOLIA,
    };

    const safeAccount: IWorkspaceAccount = {
        id: `${Network.ETHEREUM_SEPOLIA}-${safeAddress}`,
        type: WorkspaceAccountType.SAFE,
        address: safeAddress,
        network: Network.ETHEREUM_SEPOLIA,
    };

    const useWorkspaceMemberListSpy = jest.spyOn(
        workspaceQueryService,
        'useWorkspaceMemberList',
    );
    const useDaoChainSpy = jest.spyOn(useDaoChainHook, 'useDaoChain');
    const buildEntityUrlMock = jest.fn(
        ({ type, id }: { type: string; id?: string }) =>
            `https://explorer.test/${type}/${id}`,
    );

    const mockMembers = (
        members: workspaceQueryService.IWorkspaceMember[],
        options?: { partial?: boolean },
    ) =>
        useWorkspaceMemberListSpy.mockReturnValue(
            generateReactQueryInfiniteResultSuccess({
                data: {
                    pages: [
                        generateWorkspaceQueryResponse({
                            data: members,
                            partial: options?.partial ?? false,
                            metadata: generatePaginatedResponseMetadata({
                                page: 1,
                                totalPages: 1,
                                totalRecords: members.length,
                            }),
                        }),
                    ],
                    pageParams: [],
                },
            }) as unknown as ReturnType<
                typeof workspaceQueryService.useWorkspaceMemberList
            >,
        );

    const useSearchParamsSpy = jest.spyOn(NextNavigation, 'useSearchParams');

    const mockSearchParams = (query: string) =>
        useSearchParamsSpy.mockReturnValue(
            new URLSearchParams(query) as unknown as ReturnType<
                typeof NextNavigation.useSearchParams
            >,
        );

    beforeEach(() => {
        mockSearchParams('ws=demo');
        mockMembers([]);
        useDaoChainSpy.mockReturnValue({
            buildEntityUrl: buildEntityUrlMock,
        } as unknown as ReturnType<typeof useDaoChainHook.useDaoChain>);
    });

    afterEach(() => {
        useSearchParamsSpy.mockReset();
        useWorkspaceMemberListSpy.mockReset();
        useDaoChainSpy.mockReset();
        buildEntityUrlMock.mockClear();
    });

    // The query client must sit inside the gov-ui-kit provider, which carries a query client of its own that would
    // otherwise shadow this one.
    const createTestComponent = (
        props?: Partial<IWorkspaceMemberListDefaultProps>,
    ) => {
        const completeProps: IWorkspaceMemberListDefaultProps = {
            accounts: [daoAccount, safeAccount],
            pageSize: 18,
            visiblePluginsByAccountId: buildPlugins([body]),
            ...props,
        };

        return (
            <GukModulesProvider>
                <ReactQueryWrapper client={new QueryClient()}>
                    <WorkspaceMemberListDefault {...completeProps} />
                </ReactQueryWrapper>
            </GukModulesProvider>
        );
    };

    it('requests the members of every account, DAOs and Safes alike', () => {
        render(createTestComponent());

        expect(useWorkspaceMemberListSpy).toHaveBeenCalledWith(
            {
                body: {
                    accounts: [
                        {
                            network: Network.ETHEREUM_SEPOLIA,
                            address: daoAddress,
                        },
                        {
                            network: Network.ETHEREUM_SEPOLIA,
                            address: safeAddress,
                        },
                    ],
                    pagination: { pageSize: 18 },
                },
            },
            { enabled: true },
        );
    });

    // The body travels with the link: membership is body-scoped, and the member page would otherwise pick a body of
    // its own, which for a member of two bodies need not be the one the row stood for.
    it('keeps the scope of the list in the member link', () => {
        mockSearchParams(`ws=demo&scope=${daoAccount.id}`);
        mockMembers([
            generateWorkspaceMember({
                network: Network.ETHEREUM_SEPOLIA,
                address: memberAddress,
                memberships: [
                    generateWorkspaceMembership({
                        account: {
                            network: Network.ETHEREUM_SEPOLIA,
                            address: daoAddress,
                        },
                    }),
                ],
            }),
        ]);
        render(createTestComponent());

        expect(screen.getAllByRole('link')[0]).toHaveAttribute(
            'href',
            `${accountUrl}/members/${memberAddress}?ws=demo&scope=${daoAccount.id}&members=${bodyId}`,
        );
    });

    it('links a member to its member page under its first DAO account, naming the body of that membership', () => {
        mockMembers([
            generateWorkspaceMember({
                network: Network.ETHEREUM_SEPOLIA,
                address: memberAddress,
                memberships: [
                    generateWorkspaceMembership({
                        account: {
                            network: Network.ETHEREUM_SEPOLIA,
                            address: daoAddress,
                        },
                    }),
                    generateWorkspaceMembership({
                        account: {
                            network: Network.ETHEREUM_SEPOLIA,
                            address: safeAddress,
                        },
                        governance: { address: safeAddress, type: 'safe' },
                    }),
                ],
            }),
        ]);
        render(createTestComponent());

        expect(screen.getAllByRole('link')[0]).toHaveAttribute(
            'href',
            `${accountUrl}/members/${memberAddress}?ws=demo&members=${bodyId}`,
        );
    });

    // Only a DAO account serves a member page, so a Safe membership is skipped even when the endpoint lists it first.
    it('skips the non-DAO memberships when picking the account to link to', () => {
        mockMembers([
            generateWorkspaceMember({
                address: memberAddress,
                memberships: [
                    generateWorkspaceMembership({
                        account: {
                            network: Network.ETHEREUM_SEPOLIA,
                            address: safeAddress,
                        },
                        governance: { address: safeAddress, type: 'safe' },
                    }),
                    generateWorkspaceMembership({
                        account: {
                            network: Network.ETHEREUM_SEPOLIA,
                            address: daoAddress,
                        },
                    }),
                ],
            }),
        ]);
        render(createTestComponent());

        expect(screen.getAllByRole('link')[0]).toHaveAttribute(
            'href',
            `${accountUrl}/members/${memberAddress}?ws=demo&members=${bodyId}`,
        );
    });

    // A Safe owner that is a member of no DAO has no member page to open inside the workspace: a member page of a
    // Safe account redirects to its members list.
    it('links a member of no DAO account to the address on the block explorer', () => {
        mockMembers([
            generateWorkspaceMember({
                network: Network.ETHEREUM_SEPOLIA,
                address: memberAddress,
                memberships: [
                    generateWorkspaceMembership({
                        account: {
                            network: Network.ETHEREUM_SEPOLIA,
                            address: safeAddress,
                        },
                        governance: { address: safeAddress, type: 'safe' },
                    }),
                ],
            }),
        ]);
        render(createTestComponent());

        expect(useDaoChainSpy).toHaveBeenCalledWith({
            network: Network.ETHEREUM_SEPOLIA,
        });
        expect(buildEntityUrlMock).toHaveBeenCalledWith({
            type: 'address',
            id: memberAddress,
        });

        const link = screen.getAllByRole('link')[0];
        expect(link).toHaveAttribute(
            'href',
            `https://explorer.test/address/${memberAddress}`,
        );
        expect(link).toHaveAttribute('target', '_blank');
        expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    });

    /**
     * Mocks a member owning the Safe account of the workspace, the only membership the backend reports for it.
     */
    const mockSafeOwner = () =>
        mockMembers([
            generateWorkspaceMember({
                network: Network.ETHEREUM_SEPOLIA,
                address: memberAddress,
                memberships: [
                    generateWorkspaceMembership({
                        account: {
                            network: Network.ETHEREUM_SEPOLIA,
                            address: safeAddress,
                        },
                        governance: { address: safeAddress, type: 'safe' },
                    }),
                ],
            }),
        ]);

    const safeBody = generateDaoPlugin({
        address: safeAddress,
        slug: 'safe',
        interfaceType: PluginInterfaceType.SAFE,
        daoAddress,
        isBody: true,
    });
    const safeFilters = {
        network: Network.ETHEREUM_SEPOLIA,
        governanceAddress: safeAddress,
    };

    // The backend reports a Safe's owners under the Safe account only, so under the tab of a DAO's Safe body they come
    // in as Safe-account memberships. There they are members of that body, and open the DAO's member page on it.
    it('links an owner listed under the Safe body tab of a DAO to the member page of that body', () => {
        mockSafeOwner();
        render(
            createTestComponent({
                bodyAccountId: daoAccount.id,
                filters: safeFilters,
                visiblePluginsByAccountId: buildPlugins([body, safeBody]),
            }),
        );

        expect(screen.getAllByRole('link')[0]).toHaveAttribute(
            'href',
            `${accountUrl}/members/${memberAddress}?ws=demo&members=${encodeURIComponent(`${safeAddress}-safe-${daoAddress}`)}`,
        );
    });

    // The Safe account's own tab sends the same filters as the Safe body tab, but lists the owners of a standalone
    // Safe: they keep linking to the block explorer even though a DAO in view holds the same Safe as a body.
    it('links an owner listed under the Safe account tab to the block explorer', () => {
        mockSafeOwner();
        render(
            createTestComponent({
                filters: safeFilters,
                visiblePluginsByAccountId: buildPlugins([body, safeBody]),
            }),
        );

        expect(screen.getAllByRole('link')[0]).toHaveAttribute(
            'href',
            `https://explorer.test/address/${memberAddress}`,
        );
    });

    it('links an owner of a Safe to the block explorer on the group tab', () => {
        mockSafeOwner();
        render(
            createTestComponent({
                visiblePluginsByAccountId: buildPlugins([body, safeBody]),
            }),
        );

        expect(screen.getAllByRole('link')[0]).toHaveAttribute(
            'href',
            `https://explorer.test/address/${memberAddress}`,
        );
    });

    // The DAO member page redirects any non-checksummed address to the `/dao/…` route, which would leave the
    // workspace.
    it('links to the checksummed address of the member', () => {
        const checksummed = '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419';
        mockMembers([
            generateWorkspaceMember({
                address: checksummed.toLowerCase(),
                memberships: [
                    generateWorkspaceMembership({
                        account: {
                            network: Network.ETHEREUM_SEPOLIA,
                            address: daoAddress,
                        },
                    }),
                ],
            }),
        ]);
        render(createTestComponent());

        expect(screen.getAllByRole('link')[0]).toHaveAttribute(
            'href',
            `${accountUrl}/members/${checksummed}?ws=demo&members=${bodyId}`,
        );
    });

    // The row must name the body its tab names, which is what stops a member of a token and a multisig body,
    // clicked on the token tab, from being reported under the multisig one.
    it('names the body the list is filtered by in the member link', () => {
        const tokenBody = generateDaoPlugin({
            address: '0x00000000000000000000000000000000000000Af',
            slug: 'token',
        });
        mockMembers([
            generateWorkspaceMember({
                address: memberAddress,
                memberships: [
                    generateWorkspaceMembership({
                        account: {
                            network: Network.ETHEREUM_SEPOLIA,
                            address: daoAddress,
                        },
                    }),
                    generateWorkspaceMembership({
                        account: {
                            network: Network.ETHEREUM_SEPOLIA,
                            address: daoAddress,
                        },
                        governance: {
                            address: tokenBody.address,
                            type: 'tokenVoting',
                        },
                    }),
                ],
            }),
        ]);
        render(
            createTestComponent({
                filters: {
                    network: Network.ETHEREUM_SEPOLIA,
                    governanceAddress: tokenBody.address,
                },
                visiblePluginsByAccountId: buildPlugins([body, tokenBody]),
            }),
        );

        expect(screen.getAllByRole('link')[0]).toHaveAttribute(
            'href',
            `${accountUrl}/members/${memberAddress}?ws=demo&members=${tokenBody.address}-${tokenBody.slug}`,
        );
    });

    /**
     * Renders a member holding one membership on the DAO account and returns the row's href.
     */
    const renderMemberOfBody = (
        bodyAddress: string,
        plugins: Record<string, IWorkspaceAccountPlugins>,
    ) => {
        mockMembers([
            generateWorkspaceMember({
                network: Network.ETHEREUM_SEPOLIA,
                address: memberAddress,
                memberships: [
                    generateWorkspaceMembership({
                        account: {
                            network: Network.ETHEREUM_SEPOLIA,
                            address: daoAddress,
                        },
                        governance: { address: bodyAddress, type: 'multisig' },
                    }),
                ],
            }),
        ]);
        render(createTestComponent({ visiblePluginsByAccountId: plugins }));

        return screen.getAllByRole('link')[0];
    };

    // The proposals of the member page are filtered by process, so the row names the process the body acts through
    // as well: a DAO whose single plugin is both the body and the process names the very same governance twice.
    it('names the body as the process when the body is one', () => {
        const basicBody = generateDaoPlugin({
            address: '0x00000000000000000000000000000000000000B0',
            slug: 'multisig',
            isBody: true,
            isProcess: true,
        });
        const id = `${basicBody.address}-${basicBody.slug}`;

        expect(
            renderMemberOfBody(
                basicBody.address,
                buildPlugins([basicBody], [basicBody]),
            ),
        ).toHaveAttribute(
            'href',
            `${accountUrl}/members/${memberAddress}?ws=demo&members=${id}&proposals=${id}`,
        );
    });

    // A body nested in a process — a stage body of an SPP process — votes in its own right but creates proposals
    // through its parent, which is the process the member page must open its proposals on.
    it('names the parent process of a body nested in one', () => {
        const process = generateDaoPlugin({
            address: '0x00000000000000000000000000000000000000C0',
            slug: 'spp',
            isProcess: true,
        });
        const stageBody = generateDaoPlugin({
            address: '0x00000000000000000000000000000000000000C1',
            slug: 'stage-multisig',
            isBody: true,
            isSubPlugin: true,
            parentPlugin: process.address,
        });

        expect(
            renderMemberOfBody(
                stageBody.address,
                buildPlugins([stageBody], [process]),
            ),
        ).toHaveAttribute(
            'href',
            `${accountUrl}/members/${memberAddress}?ws=demo&members=${stageBody.address}-${stageBody.slug}&proposals=${process.address}-${process.slug}`,
        );
    });

    // The same nesting, expressed on the parent instead of the child — the backend does not guarantee which end of
    // the link it fills, and the row must name the process either way.
    it('names the process that lists the body among its sub-plugins', () => {
        const process = generateDaoPlugin({
            address: '0x00000000000000000000000000000000000000D0',
            slug: 'spp',
            isProcess: true,
            subPlugins: [
                {
                    addresses: ['0x00000000000000000000000000000000000000D1'],
                    stageIndex: 0,
                },
            ],
        });
        const stageBody = generateDaoPlugin({
            address: '0x00000000000000000000000000000000000000D1',
            slug: 'stage-multisig',
            isBody: true,
            isSubPlugin: true,
        });

        expect(
            renderMemberOfBody(
                stageBody.address,
                buildPlugins([stageBody], [process]),
            ),
        ).toHaveAttribute(
            'href',
            `${accountUrl}/members/${memberAddress}?ws=demo&members=${stageBody.address}-${stageBody.slug}&proposals=${process.address}-${process.slug}`,
        );
    });

    // "In no process" and "not read yet" are different answers, and the row must only act on the first: naming a
    // process it cannot yet resolve is impossible, so the parameter is simply left off until it can.
    it('names no process while the processes of the account are unknown', () => {
        expect(
            renderMemberOfBody(governanceAddress, {
                [daoAccount.id]: { daoAddress, bodies: [body] },
            }),
        ).toHaveAttribute(
            'href',
            `${accountUrl}/members/${memberAddress}?ws=demo&members=${bodyId}`,
        );
    });

    // A membership-only plugin is in no process, so there is no process to open the proposals on and the row says
    // nothing about them.
    it('names no process for a body that is in none', () => {
        expect(
            renderMemberOfBody(governanceAddress, buildPlugins([body])),
        ).toHaveAttribute(
            'href',
            `${accountUrl}/members/${memberAddress}?ws=demo&members=${bodyId}`,
        );
    });

    // The vote and proposal lists of the member page carry `getPluginTabId` values, which name a Safe by its DAO
    // too: a row writing anything else is rejected by the list and opens on the first body of the DAO instead.
    it('links a Safe body member with the tab ID of the Safe', () => {
        const safeBody = generateDaoPlugin({
            address: '0x00000000000000000000000000000000000000E0',
            slug: 'safe',
            interfaceType: PluginInterfaceType.SAFE,
            daoAddress,
            isBody: true,
            isProcess: true,
        });
        const id = encodeURIComponent(
            `${safeBody.address}-${safeBody.slug}-${daoAddress}`,
        );

        expect(
            renderMemberOfBody(
                safeBody.address,
                buildPlugins([safeBody], [safeBody]),
            ),
        ).toHaveAttribute(
            'href',
            `${accountUrl}/members/${memberAddress}?ws=demo&members=${id}&proposals=${id}`,
        );
    });

    // A Safe plugin the backend returns without its DAO is named by the account the membership belongs to, as the
    // lists of the member page name it by the DAO they render.
    it('names a Safe body without a DAO address by the DAO of the account', () => {
        const safeBody = generateDaoPlugin({
            address: '0x00000000000000000000000000000000000000E1',
            slug: 'safe',
            interfaceType: PluginInterfaceType.SAFE,
            isBody: true,
        });

        expect(
            renderMemberOfBody(safeBody.address, buildPlugins([safeBody])),
        ).toHaveAttribute(
            'href',
            `${accountUrl}/members/${memberAddress}?ws=demo&members=${safeBody.address}-${safeBody.slug}-${daoAddress}`,
        );
    });

    // The lists of the member page build their tab IDs from the address of the DAO they read and match them
    // case-sensitively, so a row naming the Safe by the workspace casing of the account would be rejected and the
    // page would open on the first body of the DAO.
    it('names a Safe body without a DAO address by the address of the resolved DAO', () => {
        const resolvedDaoAddress = daoAddress.toLowerCase();
        const safeBody = generateDaoPlugin({
            address: '0x00000000000000000000000000000000000000E3',
            slug: 'safe',
            interfaceType: PluginInterfaceType.SAFE,
            isBody: true,
        });

        expect(
            renderMemberOfBody(safeBody.address, {
                [daoAccount.id]: {
                    daoAddress: resolvedDaoAddress,
                    bodies: [safeBody],
                    processes: [],
                },
            }),
        ).toHaveAttribute(
            'href',
            `${accountUrl}/members/${memberAddress}?ws=demo&members=${safeBody.address}-${safeBody.slug}-${resolvedDaoAddress}`,
        );
    });

    it('links other bodies with their address and slug', () => {
        const tokenBody = generateDaoPlugin({
            address: '0x00000000000000000000000000000000000000E2',
            slug: 'token-voting',
            interfaceType: PluginInterfaceType.TOKEN_VOTING,
            daoAddress,
            isBody: true,
        });

        expect(
            renderMemberOfBody(tokenBody.address, buildPlugins([tokenBody])),
        ).toHaveAttribute(
            'href',
            `${accountUrl}/members/${memberAddress}?ws=demo&members=${tokenBody.address}-token-voting`,
        );
    });

    // A hidden body reports no voting power and no balance on the member page, so a membership held only on one is
    // no reason to link there — the member page would report a body the member is not in.
    it('links a member of hidden bodies only to the address on the block explorer', () => {
        mockMembers([
            generateWorkspaceMember({
                network: Network.ETHEREUM_SEPOLIA,
                address: memberAddress,
                memberships: [
                    generateWorkspaceMembership({
                        account: {
                            network: Network.ETHEREUM_SEPOLIA,
                            address: daoAddress,
                        },
                    }),
                ],
            }),
        ]);
        render(
            createTestComponent({
                visiblePluginsByAccountId: buildPlugins([
                    generateDaoPlugin({
                        address: '0x00000000000000000000000000000000000000Af',
                    }),
                ]),
            }),
        );

        expect(screen.getAllByRole('link')[0]).toHaveAttribute(
            'href',
            `https://explorer.test/address/${memberAddress}`,
        );
    });

    // An account whose bodies could not be read is absent from the map. Reading that as "no visible body" would turn
    // every one of its members into a link out of the workspace; the row links bare instead, and the member page
    // resolves a body for itself as it did before.
    it('links the members of an account whose bodies are unknown without naming a body', () => {
        mockMembers([
            generateWorkspaceMember({
                network: Network.ETHEREUM_SEPOLIA,
                address: memberAddress,
                memberships: [
                    generateWorkspaceMembership({
                        account: {
                            network: Network.ETHEREUM_SEPOLIA,
                            address: daoAddress,
                        },
                    }),
                ],
            }),
        ]);
        render(createTestComponent({ visiblePluginsByAccountId: {} }));

        expect(screen.getAllByRole('link')[0]).toHaveAttribute(
            'href',
            `${accountUrl}/members/${memberAddress}?ws=demo`,
        );
    });

    // Resolved through the ENS module, not read off the endpoint, so a member reads the same here and on the account
    // members page — the Aragon registry suffix included.
    it('displays the name the address book gives the member, not the stale ENS of the API', () => {
        mockMembers([
            generateWorkspaceMember({
                address: memberAddress,
                ens: 'stale.eth',
            }),
        ]);
        render(
            <AddressResolutionProvider
                entries={
                    new Map([
                        [
                            addressEntryKey(memberAddress, 0),
                            [{ label: 'member.eth', source: 'ens' as const }],
                        ],
                    ])
                }
            >
                {createTestComponent()}
            </AddressResolutionProvider>,
        );

        expect(screen.getByText('member.eth')).toBeInTheDocument();
        expect(screen.queryByText('stale.eth')).not.toBeInTheDocument();
    });

    it('names each member on its own network: a name saved for another network carries a warning', () => {
        mockMembers([
            generateWorkspaceMember({
                network: Network.POLYGON_MAINNET,
                address: memberAddress,
            }),
            generateWorkspaceMember({
                network: Network.ETHEREUM_SEPOLIA,
                address: memberAddress,
            }),
        ]);
        render(
            <AddressResolutionProvider
                entries={
                    new Map([
                        [
                            addressEntryKey(
                                memberAddress,
                                networkDefinitions[Network.POLYGON_MAINNET].id,
                            ),
                            [
                                {
                                    label: 'Polygon signer',
                                    source: 'workspace' as const,
                                },
                            ],
                        ],
                    ])
                }
            >
                {createTestComponent()}
            </AddressResolutionProvider>,
        );

        // Both rows find the name by address; only the Sepolia row warns that it was saved for another network.
        expect(screen.getAllByText('Polygon signer')).toHaveLength(2);
        expect(
            screen.getAllByRole('img', {
                name: /saved for another network/,
            }),
        ).toHaveLength(1);
    });

    it('warns that the list is incomplete when an account could not be read', () => {
        mockMembers([generateWorkspaceMember()], { partial: true });
        render(createTestComponent());

        expect(
            screen.getByText(/workspaceMemberList\.partial$/),
        ).toBeInTheDocument();
    });

    it('renders the empty state and disables the request when the workspace has no account', () => {
        render(createTestComponent({ accounts: [] }));

        expect(useWorkspaceMemberListSpy).toHaveBeenCalledWith(
            expect.anything(),
            { enabled: false },
        );
        expect(
            screen.getByText(/workspaceMemberList\.emptyState\.heading$/),
        ).toBeInTheDocument();
    });

    // Same empty selection as above, so what is asserted is that `isPending` wins over it: an empty selection that
    // is still being resolved is not an empty selection yet.
    it('stays in its loading state while the accounts are still being resolved', () => {
        render(createTestComponent({ accounts: [], isPending: true }));

        expect(
            screen.queryByText(/workspaceMemberList\.emptyState\.heading$/),
        ).not.toBeInTheDocument();
    });

    it('narrows the request to the given filters', () => {
        const filters = {
            network: Network.ETHEREUM_SEPOLIA,
            governanceAddress: '0xBody',
        };
        render(createTestComponent({ filters }));

        expect(useWorkspaceMemberListSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                body: expect.objectContaining({ filters }),
            }),
            { enabled: true },
        );
    });

    // The aside card builds the same body to share the request, and the query key is the body: an empty `filters`
    // key on the unfiltered list would split the two into separate requests.
    it('omits the filters key entirely when no filters are given', () => {
        render(createTestComponent());

        expect(useWorkspaceMemberListSpy).toHaveBeenCalledWith(
            {
                body: {
                    accounts: [
                        {
                            network: Network.ETHEREUM_SEPOLIA,
                            address: daoAddress,
                        },
                        {
                            network: Network.ETHEREUM_SEPOLIA,
                            address: safeAddress,
                        },
                    ],
                    pagination: { pageSize: 18 },
                },
            },
            { enabled: true },
        );
    });

    it('renders the data-list pagination by default', () => {
        mockMembers([generateWorkspaceMember()]);
        render(createTestComponent());

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    it('does not render the data-list pagination when hidePagination is set to true', () => {
        mockMembers([generateWorkspaceMember()]);
        render(createTestComponent({ hidePagination: true }));

        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });
});
