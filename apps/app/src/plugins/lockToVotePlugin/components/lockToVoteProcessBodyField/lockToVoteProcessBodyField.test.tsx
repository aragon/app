import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import { generateSetupBodyFormExisting } from '@/modules/createDao/testUtils';
import * as governanceService from '@/modules/governance/api/governanceService';
import * as daoService from '@/shared/api/daoService';
import { Network } from '@/shared/api/daoService';
import * as useDaoChainModule from '@/shared/hooks/useDaoChain';
import * as useDaoPluginInfoModule from '@/shared/hooks/useDaoPluginInfo';
import { type DaoRoute, DaoRouteContext } from '@/shared/hooks/useDaoRoute';
import * as useTokenTotalSupplyModule from '@/shared/hooks/useTokenTotalSupply';
import {
    generateDao,
    generatePaginatedResponse,
    generateReactQueryInfiniteResultSuccess,
    generateReactQueryResultSuccess,
} from '@/shared/testUtils';
import { AddressBookWrapper } from '@/shared/testUtils/addressBookTestUtils';
import { DaoLockToVoteVotingMode } from '../../types';
import {
    type ILockToVoteProcessBodyFieldProps,
    LockToVoteProcessBodyField,
} from './lockToVoteProcessBodyField';

describe('<LockToVoteProcessBodyField /> component', () => {
    const useDaoSpy = jest.spyOn(daoService, 'useDao');
    const useMemberListSpy = jest.spyOn(governanceService, 'useMemberList');
    const useDaoChainSpy = jest.spyOn(useDaoChainModule, 'useDaoChain');
    const useDaoPluginInfoSpy = jest.spyOn(
        useDaoPluginInfoModule,
        'useDaoPluginInfo',
    );
    const useTokenTotalSupplySpy = jest.spyOn(
        useTokenTotalSupplyModule,
        'useTokenTotalSupply',
    );

    const tokenAddress = '0x1F01e6fe406295c9fe42189A2ef999636a04132a';

    const governance = {
        votingMode: DaoLockToVoteVotingMode.STANDARD,
        supportThreshold: 50,
        minParticipation: 10,
        minDuration: 86_400,
        minProposerVotingPower: '0',
    };
    const membership = {
        members: [{ address: '0xMember', tokenAmount: 1 }],
        token: {
            address: tokenAddress,
            name: 'Token',
            symbol: 'TKN',
            decimals: 18,
            totalSupply: '1000000000000000000000',
        },
    };

    const getMembersLink = () =>
        screen
            .queryAllByRole('link')
            .find((link) => link.getAttribute('href')?.includes('/members'));

    beforeEach(() => {
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateDao({
                    network: Network.ETHEREUM_MAINNET,
                    address: '0xDao',
                    ens: 'kestrel.dao.eth',
                }),
            }),
        );
        useMemberListSpy.mockReturnValue(
            generateReactQueryInfiniteResultSuccess({
                data: {
                    pages: [
                        generatePaginatedResponse({
                            data: [],
                            metadata: {
                                page: 1,
                                pageSize: 10,
                                totalPages: 1,
                                totalRecords: 3,
                            },
                        }),
                    ],
                    pageParams: [],
                },
            }),
        );
        useDaoChainSpy.mockReturnValue({
            buildEntityUrl: ({ id }: { id: string }) =>
                `https://explorer/${id}`,
            chainId: 1,
        } as unknown as ReturnType<typeof useDaoChainModule.useDaoChain>);
        useDaoPluginInfoSpy.mockReturnValue([]);
        useTokenTotalSupplySpy.mockReturnValue({
            data: undefined,
            isLoading: false,
        } as unknown as ReturnType<
            typeof useTokenTotalSupplyModule.useTokenTotalSupply
        >);
    });

    afterEach(() => {
        useDaoSpy.mockReset();
        useMemberListSpy.mockReset();
        useDaoChainSpy.mockReset();
        useDaoPluginInfoSpy.mockReset();
        useTokenTotalSupplySpy.mockReset();
    });

    // The field reads its route from `route`; `names` is what the address book holds.
    const createTestComponent = (
        props?: Partial<ILockToVoteProcessBodyFieldProps>,
        route: DaoRoute = { kind: 'dao' },
        names: Record<string, string> = {},
    ) => {
        const completeProps: ILockToVoteProcessBodyFieldProps = {
            body: generateSetupBodyFormExisting({
                governance,
                membership,
            }) as ILockToVoteProcessBodyFieldProps['body'],
            daoId: 'dao-id',
            readOnly: true,
            ...props,
        };

        return (
            <GukModulesProvider>
                <AddressBookWrapper names={names}>
                    <DaoRouteContext.Provider value={route}>
                        <LockToVoteProcessBodyField {...completeProps} />
                    </DaoRouteContext.Provider>
                </AddressBookWrapper>
            </GukModulesProvider>
        );
    };

    it('renders the token name and symbol of an editable body', () => {
        render(createTestComponent({ readOnly: false }));

        expect(screen.getByText('Token (TKN)')).toBeInTheDocument();
    });

    it('shows the token through the address widget when read-only, its symbol as its name, unless you named it', () => {
        const { rerender } = render(createTestComponent());

        expect(screen.getByRole('link', { name: /TKN/ })).toHaveAttribute(
            'href',
            `https://explorer/${tokenAddress}`,
        );
        expect(
            screen.getByText(/lockToVoteProcessBodyField\.tokenNameAndSymbol/),
        ).toBeInTheDocument();

        rerender(
            createTestComponent(undefined, undefined, {
                [tokenAddress]: 'Our token',
            }),
        );

        expect(screen.getByText('Our token')).toBeInTheDocument();
    });

    it('links the holders of a read-only body to the members of the DAO on a DAO route', () => {
        render(createTestComponent());

        expect(getMembersLink()).toHaveAttribute(
            'href',
            `/dao/${Network.ETHEREUM_MAINNET}/kestrel.dao.eth/members`,
        );
    });

    it('links the holders of a read-only body to the members of the workspace selection inside a workspace', () => {
        render(
            createTestComponent(undefined, {
                kind: 'workspace',
                ws: 'abc',
                scope: 'scope-id',
            }),
        );

        expect(getMembersLink()).toHaveAttribute(
            'href',
            '/members?ws=abc&scope=scope-id',
        );
    });

    it('does not link the holders of an editable body', () => {
        render(createTestComponent({ readOnly: false }));

        expect(getMembersLink()).toBeUndefined();
    });
});
