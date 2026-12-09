import { QueryClient } from '@tanstack/react-query';
import type { ReactElement } from 'react';
import { daoService, Network } from '@/shared/api/daoService';
import type { DaoRoute } from '@/shared/hooks/useDaoRoute';
import { generateDao, generateDaoPlugin } from '@/shared/testUtils';
import { daoUtils } from '@/shared/utils/daoUtils';
import { daoVisibilityUtils } from '@/shared/utils/daoVisibilityUtils';
import {
    DaoProcessDetailsPage,
    type IDaoProcessDetailsPageProps,
} from './daoProcessDetailsPage';

jest.mock('./daoProcessDetailsPageClient', () => ({
    DaoProcessDetailsPageClient: () => <div data-testid="page-client-mock" />,
}));

describe('<DaoProcessDetailsPage /> component', () => {
    const resolveDaoIdSpy = jest.spyOn(daoUtils, 'resolveDaoId');
    const getDaoSpy = jest.spyOn(daoService, 'getDao');
    const fetchQuerySpy = jest.spyOn(QueryClient.prototype, 'fetchQuery');
    const getDaoPluginsSpy = jest.spyOn(daoUtils, 'getDaoPlugins');
    const filterHiddenPluginsSpy = jest.spyOn(
        daoVisibilityUtils,
        'filterHiddenPlugins',
    );

    const network = Network.ETHEREUM_SEPOLIA;
    const address = '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419';
    const workspaceRoute: DaoRoute = {
        kind: 'workspace',
        ws: 'abc',
        scope: 'scope-id',
    };
    const workspaceSettingsUrl = `/account/${network}/${address}/settings?ws=abc&scope=scope-id`;

    beforeEach(() => {
        resolveDaoIdSpy.mockResolvedValue('dao-id');
        getDaoSpy.mockResolvedValue(generateDao());
        // The DAO overrides of the CMS: none.
        fetchQuerySpy.mockResolvedValue({});
        getDaoPluginsSpy.mockReturnValue([generateDaoPlugin()]);
        filterHiddenPluginsSpy.mockImplementation((plugins) => plugins ?? []);
    });

    afterEach(() => {
        resolveDaoIdSpy.mockReset();
        getDaoSpy.mockReset();
        fetchQuerySpy.mockReset();
        getDaoPluginsSpy.mockReset();
        filterHiddenPluginsSpy.mockReset();
    });

    const createTestComponent = async (
        props?: Partial<IDaoProcessDetailsPageProps>,
    ) => {
        const completeProps: IDaoProcessDetailsPageProps = {
            params: Promise.resolve({
                network,
                addressOrEns: address.toLowerCase(),
                slug: 'multisig',
            }),
            ...props,
        };

        // An async server component: its element is inspected rather than rendered.
        return (await DaoProcessDetailsPage(completeProps)) as ReactElement<
            Record<string, unknown>
        >;
    };

    describe('a hidden process', () => {
        beforeEach(() => {
            filterHiddenPluginsSpy.mockReturnValue([]);
        });

        it('redirects to the settings of the DAO', async () => {
            const element = await createTestComponent();

            expect(element.props.url).toEqual(
                `/dao/${network}/${address.toLowerCase()}/settings`,
            );
        });

        it('redirects to the settings of the workspace account inside a workspace', async () => {
            const element = await createTestComponent({
                route: workspaceRoute,
            });

            expect(element.props.url).toEqual(workspaceSettingsUrl);
        });
    });

    describe('an unknown process', () => {
        beforeEach(() => {
            getDaoPluginsSpy.mockReturnValue([]);
        });

        it('links its error back to the settings of the DAO', async () => {
            const element = await createTestComponent();

            expect(element.props.actionLink).toEqual(
                `/dao/${network}/${address.toLowerCase()}/settings`,
            );
        });

        it('links its error back to the settings of the workspace account inside a workspace', async () => {
            const element = await createTestComponent({
                route: workspaceRoute,
            });

            expect(element.props.actionLink).toEqual(workspaceSettingsUrl);
        });
    });

    it('renders the details of a visible process', async () => {
        const element = await createTestComponent();

        expect(element.props.actionLink).toBeUndefined();
        expect(element.props.url).toBeUndefined();
    });
});
