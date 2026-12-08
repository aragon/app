import { render, screen } from '@testing-library/react';
import {
    generateSetupBodyFormExisting,
    generateSetupBodyFormNew,
} from '@/modules/createDao/testUtils';
import * as useTokenVotingMembershipDataModule from '@/modules/governance/hooks/useTokenVotingMembershipData';
import * as daoService from '@/shared/api/daoService';
import { Network } from '@/shared/api/daoService';
import * as useDaoChainModule from '@/shared/hooks/useDaoChain';
import * as useDaoPluginInfoModule from '@/shared/hooks/useDaoPluginInfo';
import { type DaoRoute, DaoRouteContext } from '@/shared/hooks/useDaoRoute';
import {
    generateDao,
    generateReactQueryResultSuccess,
} from '@/shared/testUtils';
import { DaoTokenVotingMode } from '../../types';
import {
    type ITokenProcessBodyFieldProps,
    TokenProcessBodyField,
} from './tokenProcessBodyField';

describe('<TokenProcessBodyField /> component', () => {
    const useDaoSpy = jest.spyOn(daoService, 'useDao');
    const useTokenVotingMembershipDataSpy = jest.spyOn(
        useTokenVotingMembershipDataModule,
        'useTokenVotingMembershipData',
    );
    const useDaoChainSpy = jest.spyOn(useDaoChainModule, 'useDaoChain');
    const useDaoPluginInfoSpy = jest.spyOn(
        useDaoPluginInfoModule,
        'useDaoPluginInfo',
    );

    const governance = {
        votingMode: DaoTokenVotingMode.STANDARD,
        supportThreshold: 50,
        minParticipation: 10,
        minDuration: 86_400,
        minProposerVotingPower: '0',
    };
    const membership = {
        members: [],
        token: {
            address: '0xToken',
            name: 'Token',
            symbol: 'TKN',
            decimals: 18,
            totalSupply: '1000000000000000000000',
        },
    };

    const buildExistingBody = () =>
        generateSetupBodyFormExisting({
            governance,
            membership,
        }) as ITokenProcessBodyFieldProps['body'];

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
        useTokenVotingMembershipDataSpy.mockReturnValue({
            itemsCount: 3,
        } as ReturnType<
            typeof useTokenVotingMembershipDataModule.useTokenVotingMembershipData
        >);
        useDaoChainSpy.mockReturnValue({
            buildEntityUrl: () => 'https://explorer.test/token',
        } as unknown as ReturnType<typeof useDaoChainModule.useDaoChain>);
        useDaoPluginInfoSpy.mockReturnValue([]);
    });

    afterEach(() => {
        useDaoSpy.mockReset();
        useTokenVotingMembershipDataSpy.mockReset();
        useDaoChainSpy.mockReset();
        useDaoPluginInfoSpy.mockReset();
    });

    const createTestComponent = (
        props?: Partial<ITokenProcessBodyFieldProps>,
        route: DaoRoute = { kind: 'dao' },
    ) => {
        const completeProps: ITokenProcessBodyFieldProps = {
            body: buildExistingBody(),
            daoId: 'dao-id',
            ...props,
        };

        return (
            <DaoRouteContext.Provider value={route}>
                <TokenProcessBodyField {...completeProps} />
            </DaoRouteContext.Provider>
        );
    };

    it('renders the token of the body', () => {
        render(createTestComponent());

        expect(screen.getByText('0xToken')).toBeInTheDocument();
    });

    it('links the holders of an existing body to the members of the DAO on a DAO route', () => {
        render(createTestComponent());

        expect(getMembersLink()).toHaveAttribute(
            'href',
            `/dao/${Network.ETHEREUM_MAINNET}/kestrel.dao.eth/members`,
        );
    });

    it('links the holders of an existing body to the members of the workspace selection inside a workspace', () => {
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

    it('does not link the holders of a new body', () => {
        const body = generateSetupBodyFormNew({
            governance,
            membership: {
                ...membership,
                members: [{ address: '0xMember' }],
            },
        }) as ITokenProcessBodyFieldProps['body'];

        render(createTestComponent({ body }));

        expect(getMembersLink()).toBeUndefined();
    });
});
