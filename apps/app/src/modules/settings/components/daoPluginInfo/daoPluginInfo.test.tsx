import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import * as daoService from '@/shared/api/daoService';
import { Network } from '@/shared/api/daoService';
import * as useDaoPluginInfoModule from '@/shared/hooks/useDaoPluginInfo';
import { type DaoRoute, DaoRouteContext } from '@/shared/hooks/useDaoRoute';
import {
    generateDao,
    generateDaoPlugin,
    generateReactQueryResultSuccess,
} from '@/shared/testUtils';
import { PluginType } from '@/shared/types';
import { DaoPluginInfo } from './daoPluginInfo';
import type { IDaoPlugInfoProps } from './daoPluginInfo.api';

describe('<DaoPluginInfo /> component', () => {
    const useDaoSpy = jest.spyOn(daoService, 'useDao');
    const useDaoPluginInfoSpy = jest.spyOn(
        useDaoPluginInfoModule,
        'useDaoPluginInfo',
    );

    const daoAddress = '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419';
    const network = Network.ETHEREUM_MAINNET;

    beforeEach(() => {
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateDao({
                    address: daoAddress.toLowerCase(),
                    network,
                }),
            }),
        );
        useDaoPluginInfoSpy.mockReturnValue([]);
    });

    afterEach(() => {
        useDaoSpy.mockReset();
        useDaoPluginInfoSpy.mockReset();
    });

    const createTestComponent = (
        props?: Partial<IDaoPlugInfoProps>,
        route: DaoRoute = { kind: 'dao' },
    ) => {
        const completeProps: IDaoPlugInfoProps = {
            plugin: generateDaoPlugin({ isProcess: true, slug: 'multisig' }),
            daoId: 'dao-id',
            type: PluginType.PROCESS,
            ...props,
        };

        return (
            <GukModulesProvider>
                <DaoRouteContext.Provider value={route}>
                    <DaoPluginInfo {...completeProps} />
                </DaoRouteContext.Provider>
            </GukModulesProvider>
        );
    };

    const getViewProcessLink = () =>
        screen.getByRole('link', { name: /daoPluginInfo\.viewProcess/ });

    it('links the process to its page on the DAO on a DAO route', () => {
        render(createTestComponent());

        expect(getViewProcessLink()).toHaveAttribute(
            'href',
            `/dao/${network}/${daoAddress.toLowerCase()}/settings/multisig`,
        );
    });

    it('links the process to its page on the workspace account inside a workspace', () => {
        render(
            createTestComponent(undefined, {
                kind: 'workspace',
                ws: 'abc',
                scope: 'scope-id',
            }),
        );

        expect(getViewProcessLink()).toHaveAttribute(
            'href',
            `/account/${network}/${daoAddress}/settings/multisig?ws=abc&scope=scope-id`,
        );
    });

    it('has no process link for a body', () => {
        render(
            createTestComponent({
                plugin: generateDaoPlugin({ isProcess: false, isBody: true }),
            }),
        );
        expect(
            screen.queryByRole('link', { name: /daoPluginInfo\.viewProcess/ }),
        ).not.toBeInTheDocument();
    });

    it('has no process link for a sub-plugin', () => {
        render(
            createTestComponent({
                plugin: generateDaoPlugin({
                    isProcess: true,
                    isSubPlugin: true,
                }),
            }),
        );
        expect(
            screen.queryByRole('link', { name: /daoPluginInfo\.viewProcess/ }),
        ).not.toBeInTheDocument();
    });
});
