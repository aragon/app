import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import * as useWorkspaceAccountBreadcrumbModule from '@/modules/workspace/hooks/useWorkspaceAccountBreadcrumb';
import * as daoService from '@/shared/api/daoService';
import {
    type IDaoPolicy,
    Network,
    PolicyInterfaceType,
    PolicyStrategyType,
} from '@/shared/api/daoService';
import { Page } from '@/shared/components/page';
import * as useDaoChainModule from '@/shared/hooks/useDaoChain';
import { type DaoRoute, DaoRouteContext } from '@/shared/hooks/useDaoRoute';
import {
    generateDao,
    generateReactQueryResultSuccess,
} from '@/shared/testUtils';
import * as daoPolicyDetailsInfoModule from '../../components/daoPolicyDetailsInfo/daoPolicyDetailsInfo';
import { daoPolicyDetailsClientUtils } from './daoPolicyDetailsClientUtils';
import {
    DaoPolicyDetailsPageClient,
    type IDaoPolicyDetailsPageClientProps,
} from './daoPolicyDetailsPageClient';

describe('<DaoPolicyDetailsPageClient /> component', () => {
    const useDaoSpy = jest.spyOn(daoService, 'useDao');
    const useDaoChainSpy = jest.spyOn(useDaoChainModule, 'useDaoChain');
    const useDaoPoliciesSpy = jest.spyOn(daoService, 'useDaoPolicies');
    const pageHeaderSpy = jest.spyOn(Page, 'Header');
    const useWorkspaceAccountBreadcrumbSpy = jest.spyOn(
        useWorkspaceAccountBreadcrumbModule,
        'useWorkspaceAccountBreadcrumb',
    );
    const daoPolicyDetailsInfoSpy = jest.spyOn(
        daoPolicyDetailsInfoModule,
        'DaoPolicyDetailsInfo',
    );
    const getPolicyNameSpy = jest.spyOn(
        daoPolicyDetailsClientUtils,
        'getPolicyName',
    );
    const getPolicySettingsForCardSpy = jest.spyOn(
        daoPolicyDetailsClientUtils,
        'getPolicySettingsForCard',
    );

    const daoAddress = '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419';
    const network = Network.ETHEREUM_MAINNET;
    const workspaceRoute: DaoRoute = {
        kind: 'workspace',
        ws: 'abc',
        scope: 'scope-id',
    };

    const generatePolicy = (policy?: Partial<IDaoPolicy>): IDaoPolicy => ({
        address: '0x0000000000000000000000000000000000000001',
        interfaceType: PolicyInterfaceType.ROUTER,
        strategy: { type: PolicyStrategyType.ROUTER },
        release: '1',
        build: '1',
        blockTimestamp: 0,
        transactionHash: '0x1',
        ...policy,
    });

    const subRouter = generatePolicy({
        address: '0x0000000000000000000000000000000000000002',
    });
    // A multi-dispatch policy lists its sub-routers, each linked to its own page.
    const policy = generatePolicy({
        strategy: {
            type: PolicyStrategyType.MULTI_DISPATCH,
            subRouters: [subRouter.address],
        },
    });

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
        useDaoPoliciesSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: [policy, subRouter] }),
        );
        pageHeaderSpy.mockReturnValue(<div>page-header</div>);
        useWorkspaceAccountBreadcrumbSpy.mockReturnValue(undefined);
        daoPolicyDetailsInfoSpy.mockReturnValue(<div>policy-info</div>);
        getPolicyNameSpy.mockReturnValue('Router');
        getPolicySettingsForCardSpy.mockReturnValue([]);
    });

    afterEach(() => {
        useDaoChainSpy.mockReset();
        useDaoSpy.mockReset();
        useDaoPoliciesSpy.mockReset();
        pageHeaderSpy.mockReset();
        useWorkspaceAccountBreadcrumbSpy.mockReset();
        daoPolicyDetailsInfoSpy.mockReset();
        getPolicyNameSpy.mockReset();
        getPolicySettingsForCardSpy.mockReset();
    });

    const createTestComponent = (route: DaoRoute = { kind: 'dao' }) => {
        const props: IDaoPolicyDetailsPageClientProps = {
            address: policy.address,
            daoId: 'dao-id',
        };

        return (
            <GukModulesProvider>
                <DaoRouteContext.Provider value={route}>
                    <DaoPolicyDetailsPageClient {...props} />
                </DaoRouteContext.Provider>
            </GukModulesProvider>
        );
    };

    const getSettingsBreadcrumb = () =>
        pageHeaderSpy.mock.calls.at(-1)?.[0].breadcrumbs?.[0];

    it('leads the breadcrumb and the sub-routers to the DAO pages on a DAO route', () => {
        const legacyBase = `/dao/${network}/${daoAddress.toLowerCase()}`;
        render(createTestComponent());

        expect(getSettingsBreadcrumb()?.href).toEqual(`${legacyBase}/settings`);
        expect(screen.getByRole('link')).toHaveAttribute(
            'href',
            `${legacyBase}/settings/automations/${subRouter.address}`,
        );
    });

    it('leads the breadcrumb and the sub-routers to the workspace account pages inside a workspace', () => {
        const workspaceBase = `/account/${network}/${daoAddress}`;
        render(createTestComponent(workspaceRoute));

        expect(getSettingsBreadcrumb()?.href).toEqual(
            `${workspaceBase}/settings?ws=abc&scope=scope-id`,
        );
        expect(screen.getByRole('link')).toHaveAttribute(
            'href',
            `${workspaceBase}/settings/automations/${subRouter.address}?ws=abc&scope=scope-id`,
        );
    });

    it('leads the breadcrumb with the account of the policy on All accounts', () => {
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
