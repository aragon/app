import {
    AddressResolutionProvider,
    addressEntryKey,
    GukModulesProvider,
} from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import {
    generateTokenPluginSettings,
    generateTokenPluginSettingsToken,
    generateTokenVotingMember,
} from '@/plugins/tokenPlugin/testUtils';
import * as daoService from '@/shared/api/daoService';
import { Network } from '@/shared/api/daoService';
import { type DaoRoute, DaoRouteContext } from '@/shared/hooks/useDaoRoute';
import {
    generateDao,
    generateDaoPlugin,
    generateReactQueryResultSuccess,
} from '@/shared/testUtils';
import {
    type ITokenMemberListItemProps,
    TokenMemberListItem,
} from './tokenMemberListItem';

describe('<TokenMemberListItem /> component', () => {
    const useDaoSpy = jest.spyOn(daoService, 'useDao');

    beforeEach(() => {
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: generateDao() }),
        );
    });

    afterEach(() => {
        useDaoSpy.mockReset();
    });

    const createTestComponent = (
        props?: Partial<ITokenMemberListItemProps>,
        route: DaoRoute = { kind: 'dao' },
    ) => {
        const completeProps: ITokenMemberListItemProps = {
            member: generateTokenVotingMember(),
            daoId: 'test-dao-id',
            plugin: generateDaoPlugin({
                settings: generateTokenPluginSettings(),
            }),
            ...props,
        };

        return (
            <GukModulesProvider>
                <DaoRouteContext.Provider value={route}>
                    <TokenMemberListItem {...completeProps} />
                </DaoRouteContext.Provider>
            </GukModulesProvider>
        );
    };

    // The row names the member through the address book, which holds ENS names with the Aragon registry suffix
    // already stripped (see `resolveAddress`).
    const memberAddress = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';
    const renderWithName = (label: string) =>
        render(
            <AddressResolutionProvider
                entries={
                    new Map([
                        [
                            addressEntryKey(memberAddress, 0),
                            [{ label, source: 'ens' as const }],
                        ],
                    ])
                }
            >
                {createTestComponent({
                    member: generateTokenVotingMember({
                        address: memberAddress,
                    }),
                })}
            </AddressResolutionProvider>,
        );

    it('renders the token member with the name of its address', () => {
        renderWithName('tttt.eth');
        expect(screen.getByText('tttt.eth')).toBeInTheDocument();
    });

    it('retrieves the plugin settings to parse the member voting power using the decimals of the governance token', () => {
        const token = generateTokenPluginSettingsToken({ decimals: 6 });
        const pluginSettings = generateTokenPluginSettings({ token });
        const member = generateTokenVotingMember({
            votingPower: '47928374987234',
        });
        const plugin = generateDaoPlugin({ settings: pluginSettings });
        const daoAddress = '0x123';
        const daoNetwork = Network.ETHEREUM_SEPOLIA;
        const dao = generateDao({ address: daoAddress, network: daoNetwork });
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: dao }),
        );

        render(
            createTestComponent({
                member,
                plugin,
                memberSourceId: 'safe/body',
            }),
        );
        expect(
            screen.getByRole('heading', { name: /47.93M Voting Power/ }),
        ).toBeInTheDocument();
        expect(screen.getByRole('link').getAttribute('href')).toEqual(
            `/dao/${daoNetwork}/${daoAddress}/members/${member.address}?members=safe%2Fbody`,
        );
    });
    it('links the member to the workspace member page inside a workspace, on the body of the list', () => {
        const daoAddress = '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419';
        const member = generateTokenVotingMember({
            address: '0x00C51Fad10462780e488B54D413aD92B28b88204',
        });
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateDao({
                    address: daoAddress.toLowerCase(),
                    network: Network.ETHEREUM_SEPOLIA,
                }),
            }),
        );

        render(
            createTestComponent(
                { member, memberSourceId: 'body-tab' },
                { kind: 'workspace', ws: 'abc', scope: 'scope-id' },
            ),
        );

        expect(screen.getByRole('link').getAttribute('href')).toEqual(
            `/account/${Network.ETHEREUM_SEPOLIA}/${daoAddress}/members/${member.address}?ws=abc&scope=scope-id&members=body-tab`,
        );
    });
});
