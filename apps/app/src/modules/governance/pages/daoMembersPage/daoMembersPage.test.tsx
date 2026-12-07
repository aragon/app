import type * as ReactQuery from '@tanstack/react-query';
import { QueryClient } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';
import {
    daoOptions,
    Network,
    PluginInterfaceType,
} from '@/shared/api/daoService';
import { generateDao, generateDaoPlugin } from '@/shared/testUtils';
import { PluginType } from '@/shared/types';
import { daoUtils } from '@/shared/utils/daoUtils';
import {
    buildTokenVotingMembershipParams,
    memberListOptions,
} from '../../api/governanceService';
import { tokenVotingMembershipOptions } from '../../api/tokenVotingMembershipService';
import {
    DaoMembersPage,
    daoMembersCount,
    type IDaoMembersPageProps,
} from './daoMembersPage';

jest.mock('@tanstack/react-query', () => ({
    ...jest.requireActual<typeof ReactQuery>('@tanstack/react-query'),
    HydrationBoundary: (props: { children: ReactNode; state?: unknown }) => (
        <div
            data-state={JSON.stringify(props.state)}
            data-testid="hydration-mock"
        >
            {props.children}
        </div>
    ),
}));

jest.mock('./daoMembersPageClient', () => ({
    DaoMembersPageClient: () => <div data-testid="page-client-mock" />,
}));

describe('<DaoMembersPage /> component', () => {
    const fetchQuerySpy = jest.spyOn(QueryClient.prototype, 'fetchQuery');
    const prefetchQuerySpy = jest.spyOn(QueryClient.prototype, 'prefetchQuery');
    const getDaoPluginsSpy = jest.spyOn(daoUtils, 'getDaoPlugins');
    const prefetchInfiniteQuerySpy = jest.spyOn(
        QueryClient.prototype,
        'prefetchInfiniteQuery',
    );
    const resolveDaoIdSpy = jest.spyOn(daoUtils, 'resolveDaoId');

    beforeEach(() => {
        fetchQuerySpy
            .mockResolvedValueOnce(generateDao())
            .mockResolvedValue({});
        prefetchQuerySpy.mockImplementation(jest.fn());
        prefetchInfiniteQuerySpy.mockImplementation(jest.fn());
        getDaoPluginsSpy.mockReturnValue([generateDaoPlugin()]);
        resolveDaoIdSpy.mockResolvedValue('test-dao-id');
    });

    afterEach(() => {
        fetchQuerySpy.mockReset();
        prefetchQuerySpy.mockReset();
        prefetchInfiniteQuerySpy.mockReset();
        getDaoPluginsSpy.mockReset();
        resolveDaoIdSpy.mockReset();
    });

    const createTestComponent = async (
        props?: Partial<IDaoMembersPageProps>,
    ) => {
        const completeProps: IDaoMembersPageProps = {
            params: Promise.resolve({
                addressOrEns: 'test.dao.eth',
                network: Network.ETHEREUM_MAINNET,
            }),
            ...props,
        };
        const Component = await DaoMembersPage(completeProps);

        return Component;
    };

    it('prefetches the DAO member list of the first DAO body plugin', async () => {
        const expectedDaoId = 'test-dao-id';
        const dao = generateDao();
        const bodyPlugin = generateDaoPlugin({ address: '0x123' });
        resolveDaoIdSpy.mockResolvedValue(expectedDaoId);
        fetchQuerySpy.mockResolvedValue(dao);
        getDaoPluginsSpy.mockReturnValue([bodyPlugin]);

        render(await createTestComponent());

        expect(fetchQuerySpy.mock.calls[0][0].queryKey).toEqual(
            daoOptions({ urlParams: { id: expectedDaoId } }).queryKey,
        );
        expect(getDaoPluginsSpy).toHaveBeenCalledWith(dao, {
            type: PluginType.BODY,
            includeSubPlugins: true,
            includeLinkedAccounts: true,
        });

        const memberListParams = {
            daoId: expectedDaoId,
            pageSize: daoMembersCount,
            pluginAddress: bodyPlugin.address,
        };
        expect(prefetchInfiniteQuerySpy.mock.calls[0][0].queryKey).toEqual(
            memberListOptions({ queryParams: memberListParams }).queryKey,
        );
    });

    it('prefetches the token-voting membership query for token-voting body plugins', async () => {
        const expectedDaoId = 'test-dao-id';
        const dao = generateDao({ network: Network.ETHEREUM_MAINNET });
        const bodyPlugin = generateDaoPlugin({
            address: '0x123',
            interfaceType: PluginInterfaceType.TOKEN_VOTING,
        });
        resolveDaoIdSpy.mockResolvedValue(expectedDaoId);
        fetchQuerySpy.mockResolvedValue(dao);
        getDaoPluginsSpy.mockReturnValue([bodyPlugin]);

        render(await createTestComponent());

        const expectedParams = buildTokenVotingMembershipParams(
            {
                queryParams: {
                    daoId: expectedDaoId,
                    pluginAddress: bodyPlugin.address,
                    pageSize: daoMembersCount,
                },
            },
            bodyPlugin,
            dao,
        );
        expect(prefetchInfiniteQuerySpy.mock.calls[0][0].queryKey).toEqual(
            tokenVotingMembershipOptions(expectedParams).queryKey,
        );
    });

    it('prefetches Safe owners when a Safe is a DAO body', async () => {
        const expectedDaoId = 'test-dao-id';
        const safeAddress = '0x1234567890123456789012345678901234567890';
        const safePlugin = generateDaoPlugin({
            address: safeAddress,
            interfaceType: PluginInterfaceType.SAFE,
            isBody: true,
        });
        const dao = generateDao({ plugins: [safePlugin] });
        resolveDaoIdSpy.mockResolvedValue(expectedDaoId);
        fetchQuerySpy.mockResolvedValue(dao);
        getDaoPluginsSpy.mockReturnValue([safePlugin]);

        render(await createTestComponent());

        expect(prefetchInfiniteQuerySpy.mock.calls[0][0].queryKey).toEqual(
            memberListOptions({
                queryParams: {
                    daoId: expectedDaoId,
                    pageSize: daoMembersCount,
                    pluginAddress: safeAddress,
                },
            }).queryKey,
        );
    });

    it('renders the page client component', async () => {
        render(await createTestComponent());
        expect(screen.getByTestId('page-client-mock')).toBeInTheDocument();
    });
    describe('without a visible body', () => {
        const getRedirectUrl = (element: unknown) =>
            (element as ReactElement<{ url: string }>).props.url;

        beforeEach(() => {
            getDaoPluginsSpy.mockReturnValue([]);
        });

        it('redirects to the DAO dashboard', async () => {
            const dao = generateDao();
            fetchQuerySpy.mockReset();
            fetchQuerySpy.mockResolvedValueOnce(dao).mockResolvedValue({});

            const element = await createTestComponent();

            expect(getRedirectUrl(element)).toEqual(
                daoUtils.getDaoUrl(dao, 'dashboard'),
            );
        });

        it('redirects to the overview of the scope inside a workspace', async () => {
            const element = await createTestComponent({
                route: {
                    kind: 'workspace',
                    ws: 'workspace-id',
                    scope: 'scope-id',
                },
            });

            expect(getRedirectUrl(element)).toEqual(
                '/overview?ws=workspace-id&scope=scope-id',
            );
        });
    });
});
