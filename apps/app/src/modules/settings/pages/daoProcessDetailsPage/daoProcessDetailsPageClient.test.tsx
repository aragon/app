import { render } from '@testing-library/react';
import * as useProposalListDataModule from '@/modules/governance/hooks/useProposalListData';
import * as useWorkspaceAccountBreadcrumbModule from '@/modules/workspace/hooks/useWorkspaceAccountBreadcrumb';
import * as daoService from '@/shared/api/daoService';
import { Network } from '@/shared/api/daoService';
import { Page } from '@/shared/components/page';
import * as useDaoChainModule from '@/shared/hooks/useDaoChain';
import * as useDaoPluginsModule from '@/shared/hooks/useDaoPlugins';
import { type DaoRoute, DaoRouteContext } from '@/shared/hooks/useDaoRoute';
import * as useSlotSingleFunctionModule from '@/shared/hooks/useSlotSingleFunction';
import {
    generateDao,
    generateDaoPlugin,
    generateFilterComponentPlugin,
    generateReactQueryResultLoading,
    generateReactQueryResultSuccess,
} from '@/shared/testUtils';
import { daoProcessDetailsClientUtils } from './daoProcessDetailsClientUtils';
import {
    DaoProcessDetailsPageClient,
    type IDaoProcessDetailsPageClientProps,
} from './daoProcessDetailsPageClient';

// Covers the breadcrumb only: the page body renders the read-only governance form, the allowed actions and the
// details aside, each tested on its own, so `Page.Content` is left out here.
describe('<DaoProcessDetailsPageClient /> component', () => {
    const useDaoSpy = jest.spyOn(daoService, 'useDao');
    const useDaoChainSpy = jest.spyOn(useDaoChainModule, 'useDaoChain');
    const useDaoPluginsSpy = jest.spyOn(useDaoPluginsModule, 'useDaoPlugins');
    const useProposalListDataSpy = jest.spyOn(
        useProposalListDataModule,
        'useProposalListData',
    );
    const useSlotSingleFunctionSpy = jest.spyOn(
        useSlotSingleFunctionModule,
        'useSlotSingleFunction',
    );
    const pluginToProcessFormDataSpy = jest.spyOn(
        daoProcessDetailsClientUtils,
        'pluginToProcessFormData',
    );
    const pageHeaderSpy = jest.spyOn(Page, 'Header');
    const useWorkspaceAccountBreadcrumbSpy = jest.spyOn(
        useWorkspaceAccountBreadcrumbModule,
        'useWorkspaceAccountBreadcrumb',
    );
    const pageContentSpy = jest.spyOn(Page, 'Content');

    const daoAddress = '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419';
    const network = Network.ETHEREUM_MAINNET;

    beforeEach(() => {
        useDaoChainSpy.mockReturnValue({
            buildEntityUrl: () => undefined,
        } as unknown as ReturnType<typeof useDaoChainModule.useDaoChain>);
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateDao({
                    address: daoAddress.toLowerCase(),
                    network,
                }),
            }),
        );
        useDaoPluginsSpy.mockReturnValue([
            generateFilterComponentPlugin({
                meta: generateDaoPlugin({ slug: 'multisig' }),
            }),
        ]);
        useProposalListDataSpy.mockReturnValue({
            proposalList: [],
            itemsCount: 0,
        } as unknown as ReturnType<
            typeof useProposalListDataModule.useProposalListData
        >);
        useSlotSingleFunctionSpy.mockReturnValue(undefined);
        pluginToProcessFormDataSpy.mockReturnValue(
            {} as ReturnType<
                typeof daoProcessDetailsClientUtils.pluginToProcessFormData
            >,
        );
        pageHeaderSpy.mockReturnValue(<div>page-header</div>);
        useWorkspaceAccountBreadcrumbSpy.mockReturnValue(undefined);
        pageContentSpy.mockReturnValue(null);
    });

    afterEach(() => {
        useDaoChainSpy.mockReset();
        useDaoSpy.mockReset();
        useDaoPluginsSpy.mockReset();
        useProposalListDataSpy.mockReset();
        useSlotSingleFunctionSpy.mockReset();
        pluginToProcessFormDataSpy.mockReset();
        pageHeaderSpy.mockReset();
        useWorkspaceAccountBreadcrumbSpy.mockReset();
        pageContentSpy.mockReset();
    });

    const createTestComponent = (route: DaoRoute = { kind: 'dao' }) => {
        const props: IDaoProcessDetailsPageClientProps = {
            slug: 'multisig',
            daoId: 'dao-id',
        };

        return (
            <DaoRouteContext.Provider value={route}>
                <DaoProcessDetailsPageClient {...props} />
            </DaoRouteContext.Provider>
        );
    };

    const getSettingsBreadcrumb = () =>
        pageHeaderSpy.mock.calls.at(-1)?.[0].breadcrumbs?.[0];

    it('renders nothing while the DAO is not loaded yet', () => {
        useDaoSpy.mockReturnValue(
            generateReactQueryResultLoading() as ReturnType<
                typeof daoService.useDao
            >,
        );
        useDaoPluginsSpy.mockReturnValue([]);
        const { container } = render(createTestComponent());

        expect(container).toBeEmptyDOMElement();
        expect(pageHeaderSpy).not.toHaveBeenCalled();
    });

    it('renders nothing while the process plugin is not resolved yet', () => {
        useDaoPluginsSpy.mockReturnValue([]);
        const { container } = render(createTestComponent());

        expect(container).toBeEmptyDOMElement();
        expect(pageHeaderSpy).not.toHaveBeenCalled();
    });

    it('creates the form with the values of the plugin once the DAO loads', () => {
        useDaoSpy.mockReturnValue(
            generateReactQueryResultLoading() as ReturnType<
                typeof daoService.useDao
            >,
        );
        useDaoPluginsSpy.mockReturnValue([]);
        const { rerender } = render(createTestComponent());
        expect(pluginToProcessFormDataSpy).not.toHaveBeenCalled();

        const dao = generateDao({ address: daoAddress, network });
        const plugin = generateDaoPlugin({ slug: 'multisig' });
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: dao }),
        );
        useDaoPluginsSpy.mockReturnValue([
            generateFilterComponentPlugin({ meta: plugin }),
        ]);
        rerender(createTestComponent());

        expect(pluginToProcessFormDataSpy).toHaveBeenCalledWith(
            plugin,
            dao.plugins,
        );
        expect(pageHeaderSpy).toHaveBeenCalled();
    });

    it('leads the breadcrumb to the settings of the DAO on a DAO route', () => {
        render(createTestComponent());

        expect(getSettingsBreadcrumb()?.href).toEqual(
            `/dao/${network}/${daoAddress.toLowerCase()}/settings`,
        );
    });

    it('leads the breadcrumb to the settings of the workspace account inside a workspace', () => {
        render(
            createTestComponent({
                kind: 'workspace',
                ws: 'abc',
                scope: 'scope-id',
            }),
        );

        expect(getSettingsBreadcrumb()?.href).toEqual(
            `/account/${network}/${daoAddress}/settings?ws=abc&scope=scope-id`,
        );
    });

    it('leads the breadcrumb with the account of the process on All accounts', () => {
        const accountBreadcrumb = { label: 'Treasury', href: '/overview' };
        useWorkspaceAccountBreadcrumbSpy.mockReturnValue(accountBreadcrumb);
        render(createTestComponent({ kind: 'workspace', ws: 'abc' }));

        const breadcrumbs = pageHeaderSpy.mock.calls.at(-1)?.[0].breadcrumbs;
        expect(breadcrumbs?.[0]).toEqual(accountBreadcrumb);
        expect(breadcrumbs?.[1]?.href).toEqual(
            `/account/${network}/${daoAddress}/settings?ws=abc`,
        );
    });
});
