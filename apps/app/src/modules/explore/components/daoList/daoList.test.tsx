import { AddressResolutionProvider } from '@aragon/gov-ui-kit';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Network } from '@/shared/api/daoService';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { type DaoRoute, DaoRouteContext } from '@/shared/hooks/useDaoRoute';
import {
    generateDao,
    generatePaginatedResponse,
    generateReactQueryInfiniteResultSuccess,
} from '@/shared/testUtils';
import { testLogger } from '@/test/utils';
import * as daoExplorerService from '../../api/daoExplorerService';
import { DaoList, type IDaoListProps } from './daoList';

describe('<DaoList /> component', () => {
    const useDaoListSpy = jest.spyOn(daoExplorerService, 'useDaoList');
    const useDaoListByMemberAddressSpy = jest.spyOn(
        daoExplorerService,
        'useDaoListByMemberAddress',
    );

    beforeEach(() => {
        useDaoListSpy.mockReturnValue(
            generateReactQueryInfiniteResultSuccess({
                data: { pages: [], pageParams: [] },
            }),
        );
        useDaoListByMemberAddressSpy.mockReturnValue(
            generateReactQueryInfiniteResultSuccess({
                data: { pages: [], pageParams: [] },
            }),
        );
    });

    afterEach(() => {
        useDaoListSpy.mockReset();
        useDaoListByMemberAddressSpy.mockReset();
    });

    const createTestComponent = (
        props?: Partial<IDaoListProps>,
        route: DaoRoute = { kind: 'dao' },
    ) => {
        const completeProps: IDaoListProps = {
            initialParams: {
                queryParams: { networks: [Network.ETHEREUM_MAINNET] },
            },
            ...props,
        };

        return (
            <DaoRouteContext.Provider value={route}>
                <DaoList {...completeProps} />
            </DaoRouteContext.Provider>
        );
    };

    it('renders a list of DAOs using the parameters set on the initialParams prop', () => {
        const daos = [
            generateDao({ id: '1', name: 'DAO 1' }),
            generateDao({ id: '2', name: 'DAO 2' }),
        ];
        const queryResult = generateReactQueryInfiniteResultSuccess({
            data: {
                pages: [generatePaginatedResponse({ data: daos })],
                pageParams: [],
            },
        });
        const initialParams = {
            queryParams: { networks: [Network.ETHEREUM_MAINNET], pageSize: 20 },
        };

        useDaoListSpy.mockReturnValue(queryResult);
        render(createTestComponent({ initialParams, memberParams: undefined }));

        expect(useDaoListSpy).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({ enabled: true }),
        );
        expect(useDaoListByMemberAddressSpy).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({ enabled: false }),
        );
        expect(screen.getAllByRole('link')).toHaveLength(daos.length);
        expect(screen.getByText(daos[0].name)).toBeInTheDocument();
        expect(screen.getByText(daos[1].name)).toBeInTheDocument();
    });

    it('renders a list of DAOs by member address using the parameters set on the memberParams prop', () => {
        const daos = [
            generateDao({ id: '1', name: 'DAO 1' }),
            generateDao({ id: '2', name: 'DAO 2' }),
        ];
        const queryResult = generateReactQueryInfiniteResultSuccess({
            data: {
                pages: [generatePaginatedResponse({ data: daos })],
                pageParams: [],
            },
        });
        const initialParams = {
            queryParams: { networks: [Network.ETHEREUM_MAINNET], pageSize: 20 },
        };
        const memberParams = {
            urlParams: { address: 'testAddress' },
            queryParams: {},
        };

        useDaoListByMemberAddressSpy.mockReturnValue(queryResult);
        render(createTestComponent({ initialParams, memberParams }));

        expect(useDaoListSpy).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({ enabled: false }),
        );
        expect(useDaoListByMemberAddressSpy).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({ enabled: true }),
        );
        expect(screen.getAllByRole('link')).toHaveLength(daos.length);
        expect(screen.getByText(daos[0].name)).toBeInTheDocument();
        expect(screen.getByText(daos[1].name)).toBeInTheDocument();
    });

    describe('DAO links', () => {
        const address = '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419';
        const dao = generateDao({
            id: '1',
            name: 'DAO 1',
            network: Network.ETHEREUM_MAINNET,
            address: address.toLowerCase(),
            ens: 'kestrel.dao.eth',
        });

        beforeEach(() => {
            useDaoListSpy.mockReturnValue(
                generateReactQueryInfiniteResultSuccess({
                    data: {
                        pages: [generatePaginatedResponse({ data: [dao] })],
                        pageParams: [],
                    },
                }),
            );
        });

        it('links a DAO to its dashboard on a DAO route', () => {
            render(createTestComponent());

            expect(screen.getByRole('link')).toHaveAttribute(
                'href',
                `/dao/${Network.ETHEREUM_MAINNET}/kestrel.dao.eth/dashboard`,
            );
        });

        it('opens a DAO as an account of the workspace inside a workspace', () => {
            render(
                createTestComponent(undefined, {
                    kind: 'workspace',
                    ws: 'abc',
                    scope: 'other-scope',
                }),
            );

            expect(screen.getByRole('link')).toHaveAttribute(
                'href',
                `/overview?ws=abc&scope=${Network.ETHEREUM_MAINNET}-${address}`,
            );
        });
    });

    // The explore page has no network in its route: each DAO names its own, even when the list mixes networks.
    it('links the address popover of each DAO to the explorer of its own network', async () => {
        const user = userEvent.setup();
        const daos = [
            generateDao({
                id: '1',
                network: Network.POLYGON_MAINNET,
                address: '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419',
                ens: 'kestrel.dao.eth',
            }),
            generateDao({
                id: '2',
                network: Network.BASE_MAINNET,
                address: '0x5A0b54D5dc17e0AadC383d2db43B0a0D3E029c4c',
                ens: 'osprey.dao.eth',
            }),
        ];
        useDaoListSpy.mockReturnValue(
            generateReactQueryInfiniteResultSuccess({
                data: {
                    pages: [generatePaginatedResponse({ data: daos })],
                    pageParams: [],
                },
            }),
        );
        const buildExplorerUrl = (address: string, chainId: number) =>
            `https://explorer-${chainId.toString()}.test/address/${address}`;
        render(
            <AddressResolutionProvider buildExplorerUrl={buildExplorerUrl}>
                {createTestComponent()}
            </AddressResolutionProvider>,
        );

        for (const dao of daos) {
            const button = screen.getByRole('button', {
                name: new RegExp(dao.ens!),
            });
            await user.hover(button);
            // Earlier popovers may stay open: take the one that holds this DAO's full address.
            const popover = (await screen.findByText(dao.address)).closest(
                '[role="tooltip"]',
            ) as HTMLElement;
            const chainId = networkDefinitions[dao.network].id;
            expect(
                within(popover).getByRole('link', {
                    name: 'Open in block explorer',
                }),
            ).toHaveAttribute(
                'href',
                `https://explorer-${chainId.toString()}.test/address/${dao.address}`,
            );
        }
    });

    it('renders a search input when the showSearch prop is set', () => {
        useDaoListSpy.mockReturnValue(
            generateReactQueryInfiniteResultSuccess({
                data: { pages: [], pageParams: [] },
            }),
        );
        render(createTestComponent({ showSearch: true }));
        expect(screen.getByRole('searchbox')).toBeInTheDocument();
    });

    it('does not render a search input when the showSearch prop is not set', () => {
        useDaoListSpy.mockReturnValue(
            generateReactQueryInfiniteResultSuccess({
                data: { pages: [], pageParams: [] },
            }),
        );
        render(createTestComponent({ showSearch: false }));
        expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    });

    it('throws error when both initialParams and memberParams are not provided', () => {
        testLogger.suppressErrors();
        const initialParams = undefined;
        const memberParams = undefined;
        expect(() =>
            render(createTestComponent({ initialParams, memberParams })),
        ).toThrow();
    });
});
