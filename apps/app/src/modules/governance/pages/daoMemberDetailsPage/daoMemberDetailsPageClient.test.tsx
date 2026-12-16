import {
    AddressResolutionProvider,
    addressEntryKey,
    addressUtils,
    DateFormat,
    formatterUtils,
    GukModulesProvider,
} from '@aragon/gov-ui-kit';
import type * as ReactQuery from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import * as wagmi from 'wagmi';
import * as ensModule from '@/modules/ens';
import { ensRecordKeys } from '@/modules/ens';
import { DaoList } from '@/modules/explore/components/daoList';
import * as efpService from '@/modules/governance/api/efpService';
import * as UseWorkspaceAccountBreadcrumb from '@/modules/workspace/hooks/useWorkspaceAccountBreadcrumb';
import * as daoService from '@/shared/api/daoService';
import { PluginInterfaceType } from '@/shared/api/daoService';
import { FeatureFlagsProvider } from '@/shared/components/featureFlagsProvider';
import { type DaoRoute, DaoRouteContext } from '@/shared/hooks/useDaoRoute';
import {
    generateDao,
    generateDaoPlugin,
    generateReactQueryResultError,
    generateReactQueryResultSuccess,
} from '@/shared/testUtils';
import { networkUtils } from '@/shared/utils/networkUtils';
import { timeUtils } from '@/test/utils';
import * as governanceService from '../../api/governanceService';
import * as daoProposalListModule from '../../components/daoProposalList';
import { VoteList } from '../../components/voteList';
import { generateMember } from '../../testUtils';
import {
    DaoMemberDetailsPageClient,
    type IDaoMemberDetailsPageClientProps,
} from './daoMemberDetailsPageClient';

jest.mock('@aragon/gov-ui-kit', () => ({
    ...jest.requireActual<typeof ReactQuery>('@aragon/gov-ui-kit'),
    MemberAvatar: (props: { src: string }) => (
        <div data-src={props.src} data-testid="avatar-mock" />
    ),
}));

jest.mock('@/modules/explore/components/daoList', () => ({
    DaoList: jest.fn(() => <div data-testid="dao-list-mock" />),
}));

jest.mock('@/shared/api/cmsService', () => ({
    useDaoOverrides: () => ({ data: undefined }),
}));

jest.mock('@/modules/governance/components/voteList', () => ({
    VoteList: jest.fn(() => <div data-testid="vote-list-mock" />),
}));

describe('<DaoMemberDetailsPageClient /> component', () => {
    const useDaoSpy = jest.spyOn(daoService, 'useDao');
    const useMemberSpy = jest.spyOn(governanceService, 'useMember');
    const useEfpStatsSpy = jest.spyOn(efpService, 'useEfpStats');
    const useBlockSpy = jest.spyOn(wagmi, 'useBlock');
    const useEnsNameSpy = jest.spyOn(ensModule, 'useEnsName');
    const useEnsProfileRecordsSpy = jest.spyOn(
        ensModule,
        'useEnsProfileRecords',
    );
    const useWorkspaceAccountBreadcrumbSpy = jest.spyOn(
        UseWorkspaceAccountBreadcrumb,
        'useWorkspaceAccountBreadcrumb',
    );
    const daoProposalListSpy = jest.spyOn(
        daoProposalListModule,
        'DaoProposalList',
    );

    const defaultPlugin = generateDaoPlugin({
        interfaceType: PluginInterfaceType.MULTISIG,
        isBody: true,
    });

    beforeEach(() => {
        useWorkspaceAccountBreadcrumbSpy.mockReturnValue(undefined);
        daoProposalListSpy.mockReturnValue(
            <div data-testid="proposal-list-mock" />,
        );
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateDao({ plugins: [defaultPlugin] }),
            }),
        );
        useMemberSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: generateMember() }),
        );
        useEfpStatsSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: { followers_count: 1, following_count: 2 },
            }),
        );
        useBlockSpy.mockReturnValue({} as wagmi.UseBlockReturnType);
        useEnsNameSpy.mockReturnValue({
            data: null,
            isLoading: false,
        } as ReturnType<typeof ensModule.useEnsName>);
        useEnsProfileRecordsSpy.mockReturnValue({
            data: {},
            isLoading: false,
        } as ReturnType<typeof ensModule.useEnsProfileRecords>);
    });

    afterEach(() => {
        useDaoSpy.mockReset();
        useMemberSpy.mockReset();
        useEfpStatsSpy.mockReset();
        useBlockSpy.mockReset();
        useEnsNameSpy.mockReset();
        useEnsProfileRecordsSpy.mockReset();
        useWorkspaceAccountBreadcrumbSpy.mockReset();
        daoProposalListSpy.mockReset();
        (DaoList as jest.Mock).mockClear();
    });

    // The page reads its route from `route`; the member's name comes from the address book: `name` is what it holds for the member's address.
    const createTestComponent = (
        props?: Partial<IDaoMemberDetailsPageClientProps>,
        route: DaoRoute = { kind: 'dao' },
        name?: string,
    ) => {
        const completeProps: IDaoMemberDetailsPageClientProps = {
            daoId: 'dao-id',
            address: '0x1234567890123456789012345678901234567890',
            pluginAddress: defaultPlugin.address,
            ...props,
        };
        const entries = new Map(
            name == null
                ? []
                : [
                      [
                          addressEntryKey(completeProps.address, 0),
                          [{ label: name, source: 'ens' as const }],
                      ],
                  ],
        );

        return (
            <GukModulesProvider>
                <AddressResolutionProvider entries={entries}>
                    <FeatureFlagsProvider>
                        <DaoRouteContext.Provider value={route}>
                            <DaoMemberDetailsPageClient {...completeProps} />
                        </DaoRouteContext.Provider>
                    </FeatureFlagsProvider>
                </AddressResolutionProvider>
            </GukModulesProvider>
        );
    };

    it('fetches and renders the member ens and avatar', () => {
        const plugin = generateDaoPlugin({
            address: 'plugin-address',
            interfaceType: PluginInterfaceType.MULTISIG,
            isBody: true,
        });
        const dao = generateDao({
            address: 'dao-id',
            plugins: [plugin],
        });
        const address = '0x1234567890123456789012345678901234567890';
        const ens = 'member.eth';
        const member = generateMember({ address });
        useMemberSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: member }),
        );
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: dao }),
        );
        useEnsNameSpy.mockReturnValue({
            data: ens,
            isLoading: false,
        } as ReturnType<typeof ensModule.useEnsName>);

        render(
            createTestComponent(
                {
                    address,
                    daoId: dao.id,
                    pluginAddress: plugin.address,
                },
                undefined,
                ens,
            ),
        );

        expect(useMemberSpy).toHaveBeenCalledWith({
            urlParams: { address },
            queryParams: {
                daoId: dao.id,
                pluginAddress: plugin.address,
            },
        });
        const ensHeading = screen.getByRole('heading', { level: 1, name: ens });
        expect(ensHeading).toBeInTheDocument();

        const avatar = screen.getByTestId('avatar-mock');
        expect(avatar).toBeInTheDocument();
    });

    it('renders the page with a fallback member when useMember has no data', () => {
        const address = '0x1234567890123456789012345678901234567890';
        useMemberSpy.mockReturnValue(
            generateReactQueryResultError({ error: new Error() }),
        );
        render(createTestComponent({ address }));
        expect(
            screen.getByRole('heading', {
                level: 1,
                name: addressUtils.truncateAddress(address),
            }),
        ).toBeInTheDocument();
    });

    it('renders the member information', () => {
        const address = '0x1234567890123456789012345678901234567890';
        const member = generateMember({ address });
        useMemberSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: member }),
        );
        render(createTestComponent({ address }));

        expect(
            screen.getByText(/daoMemberDetailsPage.aside.details.title/),
        ).toBeInTheDocument();

        expect(
            screen.getByText(/daoMemberDetailsPage.aside.details.address/),
        ).toBeInTheDocument();
        const memberAddressLink = screen.getByRole('link', {
            name: addressUtils.truncateAddress(member.address),
        });

        expect(memberAddressLink).toBeInTheDocument();
        expect(memberAddressLink).toHaveAttribute(
            'href',
            expect.stringMatching(member.address),
        );

        expect(
            screen.getByText(
                /daoMemberDetailsPage.aside.details.firstActivity/,
            ),
        ).toBeInTheDocument();
    });

    it('links the members breadcrumb to the members of the DAO on the body of the member', () => {
        const dao = generateDao({ plugins: [defaultPlugin] });
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: dao }),
        );

        render(createTestComponent({ memberSourceId: 'multisig' }));

        const membersLink = screen.getByRole('link', {
            name: /daoMemberDetailsPage.header.breadcrumb.members/,
        });
        expect(membersLink.getAttribute('href')).toEqual(
            `/dao/${dao.network}/${dao.address}/members?members=multisig`,
        );
    });

    it('links the members breadcrumb to the workspace members of the unchanged selection inside a workspace', () => {
        const dao = generateDao({ plugins: [defaultPlugin] });
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: dao }),
        );

        render(
            createTestComponent(
                { memberSourceId: 'multisig' },
                { kind: 'workspace', ws: 'workspace-id' },
            ),
        );

        const membersLink = screen.getByRole('link', {
            name: /daoMemberDetailsPage.header.breadcrumb.members/,
        });
        expect(membersLink.getAttribute('href')).toEqual(
            '/members?ws=workspace-id',
        );
        expect(useWorkspaceAccountBreadcrumbSpy).toHaveBeenCalledWith({ dao });
    });

    it('leads the breadcrumbs with the account breadcrumb of the workspace when set', () => {
        const accountBreadcrumb = {
            label: 'Aragon X Treasury',
            href: '/overview?scope=ethereum-mainnet-0x123',
        };
        useWorkspaceAccountBreadcrumbSpy.mockReturnValue(accountBreadcrumb);

        render(createTestComponent(undefined, { kind: 'workspace' }));

        const links = within(screen.getByRole('navigation')).getAllByRole(
            'link',
        );
        expect(links).toHaveLength(2);
        expect(links[0]).toHaveTextContent(accountBreadcrumb.label);
        expect(links[0].getAttribute('href')).toEqual(accountBreadcrumb.href);
        expect(links[1].getAttribute('href')).toEqual('/members');
    });

    it('renders the latestActivity in the aside details', () => {
        render(createTestComponent());
        expect(
            screen.getByText(
                /daoMemberDetailsPage.aside.details.latestActivity/,
            ),
        ).toBeInTheDocument();
    });

    it('never shows a name read from a reverse record alone, which the address may not own', () => {
        const address = '0x1234567890123456789012345678901234567890';
        useMemberSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateMember({ address }),
            }),
        );
        // The page never shows a name taken from the reverse record.
        useEnsNameSpy.mockReturnValue({
            data: 'vitalik.eth',
            isLoading: false,
        } as ReturnType<typeof ensModule.useEnsName>);

        render(createTestComponent({ address }));

        expect(screen.queryByText(/vitalik\.eth/)).not.toBeInTheDocument();
        expect(
            screen.queryByText(/daoMemberDetailsPage\.aside\.details\.ens/),
        ).not.toBeInTheDocument();
    });

    it('shows the shortened aragon name in the header, and the address in the aside', () => {
        const address = '0x1234567890123456789012345678901234567890';
        useMemberSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateMember({ address }),
            }),
        );
        // The address book holds the name with the suffix stripped (see `resolveAddress`); the aside reads the full
        // ENS name itself.
        useEnsNameSpy.mockReturnValue({
            data: 'alice.aragon.eth',
            isLoading: false,
        } as ReturnType<typeof ensModule.useEnsName>);

        render(createTestComponent({ address }, undefined, 'alice'));

        expect(
            screen.getByRole('heading', { level: 1, name: 'alice' }),
        ).toBeInTheDocument();
        expect(screen.queryByText('alice.aragon.eth')).not.toBeInTheDocument();
    });

    it('renders bio and ENS links when records are present', () => {
        useEnsNameSpy.mockReturnValue({
            data: 'member.eth',
            isLoading: false,
        } as ReturnType<typeof ensModule.useEnsName>);
        useEnsProfileRecordsSpy.mockReturnValue({
            data: {
                [ensRecordKeys.description]: 'Delegate bio',
                [ensRecordKeys.url]: 'example.com',
                [ensRecordKeys.twitter]: 'member_handle',
                [ensRecordKeys.github]: 'member-dev',
            },
            isLoading: false,
        } as unknown as ReturnType<typeof ensModule.useEnsProfileRecords>);

        render(createTestComponent());

        expect(screen.getByText('Delegate bio')).toBeInTheDocument();
        expect(
            screen.getByText(/daoMemberDetailsPage.aside.links.title/),
        ).toBeInTheDocument();
        expect(
            screen.getByRole('link', {
                name: /daoMemberDetailsPage.aside.links.website/,
            }),
        ).toHaveAttribute('href', 'https://example.com/');
        expect(
            screen.getByRole('link', {
                name: /daoMemberDetailsPage.aside.links.twitter/,
            }),
        ).toHaveAttribute('href', 'https://x.com/member_handle');
        expect(
            screen.getByRole('link', {
                name: /daoMemberDetailsPage.aside.links.github/,
            }),
        ).toHaveAttribute('href', 'https://github.com/member-dev');
    });

    it('does not render the links card when no ENS links are available', () => {
        useEnsNameSpy.mockReturnValue({
            data: 'member.eth',
            isLoading: false,
        } as ReturnType<typeof ensModule.useEnsName>);
        useEnsProfileRecordsSpy.mockReturnValue({
            data: {
                [ensRecordKeys.description]: 'Delegate bio',
                [ensRecordKeys.url]: null,
                [ensRecordKeys.twitter]: null,
                [ensRecordKeys.github]: null,
            },
            isLoading: false,
        } as unknown as ReturnType<typeof ensModule.useEnsProfileRecords>);

        render(createTestComponent());

        expect(screen.getByText('Delegate bio')).toBeInTheDocument();
        expect(
            screen.queryByText(/daoMemberDetailsPage.aside.links.title/),
        ).not.toBeInTheDocument();
    });

    it('passes the correct params to the DaoList component', () => {
        const plugin = generateDaoPlugin({
            address: 'plugin-address',
            interfaceType: PluginInterfaceType.MULTISIG,
            isBody: true,
        });
        const dao = generateDao({
            address: 'dao-id',
            plugins: [plugin],
        });
        const address = '0x1234567890123456789012345678901234567890';
        const member = generateMember({ address });
        const pageSize = 3;
        const excludeDaoId = dao.id;

        useMemberSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: member }),
        );
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: dao }),
        );
        useEnsNameSpy.mockReturnValue({
            data: 'member.eth',
            isLoading: false,
        } as ReturnType<typeof ensModule.useEnsName>);

        render(
            createTestComponent({
                address,
                daoId: dao.id,
                pluginAddress: plugin.address,
            }),
        );
        const expectedParams = {
            urlParams: { address },
            queryParams: {
                pageSize,
                excludeDaoId,
                sort: 'blockTimestamp',
                networks: networkUtils.getSupportedNetworks(),
            },
        };
        expect(DaoList).toHaveBeenCalledWith(
            expect.objectContaining({ memberParams: expectedParams }),
            undefined,
        );
    });

    it('renders fallback of `-` when lastActive is null', () => {
        useBlockSpy
            .mockReturnValueOnce({
                data: { timestamp: 3_204_230_420 },
            } as unknown as wagmi.UseBlockReturnType)
            .mockReturnValueOnce({
                data: { timestamp: null },
            } as unknown as wagmi.UseBlockReturnType);
        useMemberSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateMember({
                    firstActive: 1_723_472_877,
                    lastActive: null,
                }),
            }),
        );

        render(createTestComponent());
        expect(screen.getByText('-')).toBeInTheDocument();
    });

    it('renders the correct last activity date', () => {
        timeUtils.setTime('2025-08-10T09:30:00');
        const lastActive = 1_754_559_000;
        useBlockSpy.mockReturnValue({
            data: { timestamp: lastActive },
        } as unknown as wagmi.UseBlockReturnType);
        useMemberSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateMember({ lastActive }),
            }),
        );

        render(createTestComponent());

        expect(
            screen.getByText(
                /3.*daoMemberDetailsPage.aside.details.latestActivityUnit \(unit=days\)/,
            ),
        ).toBeInTheDocument();
    });

    it('renders fallback of `-` when firstActive is null', () => {
        const lastActive = 1_723_472_877;
        useBlockSpy
            .mockReturnValueOnce({
                data: { timestamp: null },
            } as unknown as wagmi.UseBlockReturnType)
            .mockReturnValueOnce({
                data: { timestamp: lastActive },
            } as unknown as wagmi.UseBlockReturnType);
        useMemberSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateMember({ lastActive }),
            }),
        );

        render(createTestComponent());
        expect(screen.getByText('-')).toBeInTheDocument();
    });

    it('renders the correct first activity date', () => {
        const firstActive = 1_723_472_877;
        useBlockSpy.mockReturnValue({
            data: { timestamp: firstActive },
        } as unknown as wagmi.UseBlockReturnType);
        useMemberSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateMember({ firstActive }),
            }),
        );

        render(createTestComponent());

        const firstActivityDate = formatterUtils.formatDate(
            firstActive * 1000,
            {
                format: DateFormat.YEAR_MONTH_DAY,
            },
        );
        expect(screen.getByText(firstActivityDate!)).toBeInTheDocument();
    });

    it('opens the vote list on the body of the member', () => {
        (VoteList as jest.Mock).mockClear();
        useMemberSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: generateMember() }),
        );

        render(createTestComponent({ memberSourceId: 'x' }));

        expect(VoteList).toHaveBeenCalledWith(
            expect.objectContaining({ defaultPluginId: 'x' }),
            undefined,
        );
    });
    it('leaves the route to the lists, which read it themselves inside a workspace', () => {
        (VoteList as jest.Mock).mockClear();

        render(
            createTestComponent(undefined, {
                kind: 'workspace',
                ws: 'workspace-id',
                scope: 'scope-id',
            }),
        );

        expect(VoteList).toHaveBeenCalledWith(
            expect.not.objectContaining({
                workspaceParams: expect.anything(),
            }),
            undefined,
        );
    });
});
