import {
    AddressResolutionProvider,
    addressEntryKey,
    GukModulesProvider,
} from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import * as wagmi from 'wagmi';
import type { IMember } from '@/modules/governance/api/governanceService';
import * as governanceService from '@/modules/governance/api/governanceService';
import * as useMemberListData from '@/modules/governance/hooks/useMemberListData';
import { generateMember } from '@/modules/governance/testUtils';
import * as daoService from '@/shared/api/daoService';
import { type DaoRoute, DaoRouteContext } from '@/shared/hooks/useDaoRoute';
import {
    generateDao,
    generateDaoPlugin,
    generateReactQueryResultSuccess,
} from '@/shared/testUtils';
import {
    DaoMemberListDefault,
    type IDaoMemberListDefaultProps,
} from './daoMemberListDefault';

describe('<DaoMemberListDefault /> component', () => {
    const useMemberListDataSpy = jest.spyOn(
        useMemberListData,
        'useMemberListData',
    );
    const useDaoSpy = jest.spyOn(daoService, 'useDao');
    const useConnectionSpy = jest.spyOn(wagmi, 'useConnection');
    const useMemberSpy = jest.spyOn(governanceService, 'useMember');
    const useMemberExistsSpy = jest.spyOn(governanceService, 'useMemberExists');

    // Member names come from the address book, so the rows are rendered under a provider that knows them.
    let names: Record<string, string | null> = {};
    const mockNamesByAddress = (entries: Record<string, string | null>) => {
        names = entries;
    };

    beforeEach(() => {
        useMemberListDataSpy.mockReturnValue({
            memberList: undefined,
            onLoadMore: jest.fn(),
            state: 'idle',
            pageSize: 10,
            itemsCount: 0,
            emptyState: { heading: '', description: '' },
            errorState: { heading: '', description: '' },
        });
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: generateDao() }),
        );
        useConnectionSpy.mockReturnValue({
            address: undefined,
        } as unknown as wagmi.UseConnectionReturnType);
        useMemberSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: undefined as unknown as IMember,
            }),
        );
        useMemberExistsSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: { status: false } }),
        );
    });

    afterEach(() => {
        useMemberListDataSpy.mockReset();
        useDaoSpy.mockReset();
        useConnectionSpy.mockReset();
        useMemberSpy.mockReset();
        useMemberExistsSpy.mockReset();
        names = {};
    });

    const createTestComponent = (
        props?: Partial<IDaoMemberListDefaultProps>,
        route: DaoRoute = { kind: 'dao' },
    ) => {
        const completeProps: IDaoMemberListDefaultProps = {
            initialParams: {
                queryParams: { daoId: 'dao-id', pluginAddress: '0x123' },
            },
            plugin: generateDaoPlugin(),
            ...props,
        };

        const entries = new Map(
            Object.entries(names).flatMap(([address, label]) =>
                label == null
                    ? []
                    : [
                          [
                              addressEntryKey(address, 0),
                              [{ label, source: 'ens' as const }],
                          ],
                      ],
            ),
        );

        return (
            <GukModulesProvider>
                <AddressResolutionProvider entries={entries}>
                    <DaoRouteContext.Provider value={route}>
                        <DaoMemberListDefault {...completeProps} />
                    </DaoRouteContext.Provider>
                </AddressResolutionProvider>
            </GukModulesProvider>
        );
    };

    it('fetches and renders the multisig member list', () => {
        const resolvedEns = 'member-1';
        const namedAddress = '0x4560000000000000000000000000000000000456';
        const members = [
            generateMember({ address: '0x123' }),
            generateMember({ address: namedAddress, ens: resolvedEns }),
        ];
        mockNamesByAddress({
            '0x123': null,
            [namedAddress]: resolvedEns,
        });
        useMemberListDataSpy.mockReturnValue({
            memberList: members,
            onLoadMore: jest.fn(),
            state: 'idle',
            pageSize: 10,
            itemsCount: members.length,
            emptyState: { heading: '', description: '' },
            errorState: { heading: '', description: '' },
        });
        render(createTestComponent());
        expect(screen.getByText(members[0].address)).toBeInTheDocument();
        expect(screen.getByText(resolvedEns)).toBeInTheDocument();
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    describe('member links', () => {
        const daoAddress = '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419';
        const memberAddress = '0x00C51Fad10462780e488B54D413aD92B28b88204';
        const network = daoService.Network.ETHEREUM_MAINNET;

        beforeEach(() => {
            useDaoSpy.mockReturnValue(
                generateReactQueryResultSuccess({
                    data: generateDao({
                        address: daoAddress.toLowerCase(),
                        network,
                    }),
                }),
            );
            useMemberListDataSpy.mockReturnValue({
                memberList: [generateMember({ address: memberAddress })],
                onLoadMore: jest.fn(),
                state: 'idle',
                pageSize: 10,
                itemsCount: 1,
                emptyState: { heading: '', description: '' },
                errorState: { heading: '', description: '' },
            });
        });

        it('links a member to the DAO member page on the body of the list on a DAO route', () => {
            render(createTestComponent({ memberSourceId: 'body-tab' }));

            expect(screen.getByRole('link').getAttribute('href')).toBe(
                `/dao/${network}/${daoAddress.toLowerCase()}/members/${memberAddress}?members=body-tab`,
            );
        });

        it('links a member to the workspace member page on the body of the list inside a workspace', () => {
            render(
                createTestComponent(
                    { memberSourceId: 'body-tab' },
                    { kind: 'workspace', ws: 'abc', scope: 'scope-id' },
                ),
            );

            expect(screen.getByRole('link').getAttribute('href')).toBe(
                `/account/${network}/${daoAddress}/members/${memberAddress}?ws=abc&scope=scope-id&members=body-tab`,
            );
        });

        it('renders no member link when a click handler takes over', () => {
            render(createTestComponent({ onMemberClick: jest.fn() }));

            expect(screen.queryByRole('link')).not.toBeInTheDocument();
        });
    });

    it('does not render the data-list pagination when hidePagination is set to true', () => {
        const hidePagination = true;
        useMemberListDataSpy.mockReturnValue({
            memberList: [generateMember()],
            onLoadMore: jest.fn(),
            state: 'idle',
            pageSize: 10,
            itemsCount: 0,
            emptyState: { heading: '', description: '' },
            errorState: { heading: '', description: '' },
        });
        render(createTestComponent({ hidePagination }));
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });

    it('renders the children property', () => {
        const children = 'test-children';
        render(createTestComponent({ children }));
        expect(screen.getByText(children)).toBeInTheDocument();
    });

    it('pins the connected user to the top of the member list', () => {
        const userAddress = '0x1234567890abcdef1234567890abcdef12345678';
        const otherAddress = '0x9999999999999999999999999999999999999999';
        const userMember = generateMember({
            address: userAddress,
            ens: 'you.eth',
        });
        const otherMember = generateMember({
            address: otherAddress,
            ens: 'other.eth',
        });

        useConnectionSpy.mockReturnValue({
            address: userAddress,
        } as unknown as wagmi.UseConnectionReturnType);
        mockNamesByAddress({
            [userAddress]: 'you.eth',
            [otherAddress]: 'other.eth',
        });

        useMemberExistsSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: { status: true } }),
        );

        useMemberListDataSpy.mockReturnValue({
            memberList: [otherMember, userMember],
            onLoadMore: jest.fn(),
            state: 'idle',
            pageSize: 10,
            itemsCount: 2,
            emptyState: { heading: '', description: '' },
            errorState: { heading: '', description: '' },
        });

        useMemberSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: userMember }),
        );

        render(createTestComponent());

        const headings = screen.getAllByRole('heading');
        const memberNames = headings
            .map((h) => h.textContent)
            .filter((t) => t === 'you.eth' || t === 'other.eth');
        expect(memberNames[0]).toBe('you.eth');
        expect(memberNames[1]).toBe('other.eth');
    });

    it('does not pin when user is not a member', () => {
        const userAddress = '0x1234567890abcdef1234567890abcdef12345678';
        const otherMember = generateMember({
            address: '0x9999999999999999999999999999999999999999',
            ens: 'other.eth',
        });

        useConnectionSpy.mockReturnValue({
            address: userAddress,
        } as unknown as wagmi.UseConnectionReturnType);
        mockNamesByAddress({
            [otherMember.address]: 'other.eth',
        });

        useMemberListDataSpy.mockReturnValue({
            memberList: [otherMember],
            onLoadMore: jest.fn(),
            state: 'idle',
            pageSize: 10,
            itemsCount: 1,
            emptyState: { heading: '', description: '' },
            errorState: { heading: '', description: '' },
        });

        useMemberSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: undefined as unknown as IMember,
            }),
        );

        render(createTestComponent());

        const headings = screen.getAllByRole('heading');
        const memberNames = headings
            .map((h) => h.textContent)
            .filter((t) => t === 'other.eth');
        expect(memberNames).toHaveLength(1);
    });

    it('keeps real members visible when the pinned user is missing from the paginated response', () => {
        // Regression for a backend indexer gap: live `/v2/members/:address`
        // returns the connected user, but `/v2/members` doesn't include them
        // yet. The user must be pinned without evicting any real member, and
        // the rendered list grows by one above the API's `itemsCount`.
        const userAddress = '0x1234567890abcdef1234567890abcdef12345678';
        const userMember = generateMember({
            address: userAddress,
            ens: 'you.eth',
        });
        const otherMember = generateMember({
            address: '0x9999999999999999999999999999999999999999',
            ens: 'other.eth',
        });

        useConnectionSpy.mockReturnValue({
            address: userAddress,
        } as unknown as wagmi.UseConnectionReturnType);
        mockNamesByAddress({
            [userAddress]: 'you.eth',
            [otherMember.address]: 'other.eth',
        });

        useMemberExistsSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: { status: true } }),
        );

        useMemberListDataSpy.mockReturnValue({
            memberList: [otherMember],
            onLoadMore: jest.fn(),
            state: 'idle',
            pageSize: 10,
            itemsCount: 1,
            emptyState: { heading: '', description: '' },
            errorState: { heading: '', description: '' },
        });

        useMemberSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: userMember }),
        );

        render(createTestComponent());

        const headings = screen.getAllByRole('heading');
        const memberNames = headings
            .map((h) => h.textContent)
            .filter((t) => t === 'you.eth' || t === 'other.eth');
        expect(memberNames).toHaveLength(2);
        expect(memberNames[0]).toBe('you.eth');
        expect(memberNames[1]).toBe('other.eth');
    });

    it('deduplicates pinned user from the paginated list', () => {
        const userAddress = '0x1234567890abcdef1234567890abcdef12345678';
        const userMember = generateMember({
            address: userAddress,
            ens: 'you.eth',
        });
        const otherMember = generateMember({
            address: '0x9999999999999999999999999999999999999999',
            ens: 'other.eth',
        });

        useConnectionSpy.mockReturnValue({
            address: userAddress,
        } as unknown as wagmi.UseConnectionReturnType);
        mockNamesByAddress({
            [userAddress]: 'you.eth',
            [otherMember.address]: 'other.eth',
        });

        useMemberExistsSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: { status: true } }),
        );

        useMemberListDataSpy.mockReturnValue({
            memberList: [otherMember, userMember],
            onLoadMore: jest.fn(),
            state: 'idle',
            pageSize: 10,
            itemsCount: 2,
            emptyState: { heading: '', description: '' },
            errorState: { heading: '', description: '' },
        });

        useMemberSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: userMember }),
        );

        render(createTestComponent());

        const headings = screen.getAllByRole('heading');
        const youCount = headings.filter(
            (h) => h.textContent === 'you.eth',
        ).length;
        expect(youCount).toBe(1);
    });
});
