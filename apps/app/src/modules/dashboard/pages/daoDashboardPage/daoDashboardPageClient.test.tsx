import {
    addressUtils,
    clipboardUtils,
    GukModulesProvider,
} from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import * as wagmi from 'wagmi';
import * as useProposalListDataModule from '@/modules/governance/hooks/useProposalListData';
import * as daoService from '@/shared/api/daoService';
import { Network } from '@/shared/api/daoService';
import { FeatureFlagsProvider } from '@/shared/components/featureFlagsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import * as useAdminStatusModule from '@/shared/hooks/useAdminStatus';
import * as useDaoPluginsModule from '@/shared/hooks/useDaoPlugins';
import {
    generateDao,
    generateDaoMetrics,
    generateReactQueryResultError,
    generateReactQueryResultSuccess,
} from '@/shared/testUtils';
import { daoUtils } from '@/shared/utils/daoUtils';
import { DashboardOnboarded } from '../../components/dashboardOnboarded';
import { DashboardOnboarding } from '../../components/dashboardOnboarding';
import {
    DaoDashboardPageClient,
    type IDaoDashboardPageClientProps,
} from './daoDashboardPageClient';

jest.mock('../../components/dashboardOnboarded', () => ({
    DashboardOnboarded: jest.fn(() => <p>dashboard-onboarded</p>),
}));

jest.mock('../../components/dashboardOnboarding', () => ({
    DashboardOnboarding: jest.fn(() => (
        <div data-testid="dashboard-onboarding-mock" />
    )),
}));

describe('<DaoDashboardPageClient /> component', () => {
    const useDaoSpy = jest.spyOn(daoService, 'useDao');
    const useProposalListDataSpy = jest.spyOn(
        useProposalListDataModule,
        'useProposalListData',
    );
    const hasSupportedPluginsSpy = jest.spyOn(daoUtils, 'hasSupportedPlugins');
    const clipboardCopySpy = jest.spyOn(clipboardUtils, 'copy');
    const useAdminStatusSpy = jest.spyOn(
        useAdminStatusModule,
        'useAdminStatus',
    );
    const useConnectionSpy = jest.spyOn(wagmi, 'useConnection');

    beforeEach(() => {
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: generateDao() }),
        );
        useProposalListDataSpy.mockReturnValue({
            proposalList: [],
            onLoadMore: jest.fn(),
            state: 'idle',
            pageSize: 1,
            itemsCount: undefined,
            emptyState: { heading: '', description: '' },
            errorState: { heading: '', description: '' },
        });
        useAdminStatusSpy.mockReturnValue({
            isAdminMember: false,
            isLoading: false,
            adminPlugin: undefined,
        });
        useConnectionSpy.mockReturnValue({
            isConnected: false,
        } as ReturnType<typeof wagmi.useConnection>);
    });

    afterEach(() => {
        useDaoSpy.mockReset();
        useProposalListDataSpy.mockReset();
        hasSupportedPluginsSpy.mockReset();
        clipboardCopySpy.mockReset();
        useAdminStatusSpy.mockReset();
        useConnectionSpy.mockReset();
    });

    const createTestComponent = (
        props?: Partial<IDaoDashboardPageClientProps>,
    ) => {
        const completeProps: IDaoDashboardPageClientProps = {
            daoId: 'dao-id',
            featuredDelegates: [],
            ...props,
        };

        return (
            <GukModulesProvider>
                <FeatureFlagsProvider>
                    <DaoDashboardPageClient {...completeProps} />
                </FeatureFlagsProvider>
            </GukModulesProvider>
        );
    };

    it('renders a permissions link on the contract aside card', () => {
        const dao = generateDao({
            ens: 'somedao.dao.eth',
            network: Network.ETHEREUM_MAINNET,
        });
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: dao }),
        );
        render(createTestComponent());

        expect(
            screen.getByRole('link', {
                name: /daoDashboardPage.aside.details.permissions/,
            }),
        ).toHaveAttribute(
            'href',
            '/dao/ethereum-mainnet/somedao.dao.eth/permissions',
        );
    });

    it('links the permissions to the workspace account inside a workspace', () => {
        const address = '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419';
        const dao = generateDao({
            address: address.toLowerCase(),
            network: Network.ETHEREUM_MAINNET,
        });
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: dao }),
        );
        render(
            createTestComponent({
                workspaceParams: { ws: 'abc', scope: 'scope-id' },
            }),
        );

        expect(
            screen.getByRole('link', {
                name: /daoDashboardPage.aside.details.permissions/,
            }),
        ).toHaveAttribute(
            'href',
            `/account/ethereum-mainnet/${address}/permissions?ws=abc&scope=scope-id`,
        );
    });

    it('fetches and renders the dao name and description, without its avatar', () => {
        const daoId = 'test-id';
        const dao = generateDao({
            name: 'Dao name',
            description: 'Dao description',
            avatar: 'ipfs://avatar-cid',
        });
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: dao }),
        );
        render(createTestComponent({ daoId }));

        expect(useDaoSpy).toHaveBeenCalledWith({ urlParams: { id: daoId } });
        expect(screen.getByText(dao.name)).toBeInTheDocument();
        expect(screen.getByText(dao.description)).toBeInTheDocument();
        expect(screen.queryByRole('img')).not.toBeInTheDocument();
    });

    it('returns empty container on dao fetch error', () => {
        useDaoSpy.mockReturnValue(
            generateReactQueryResultError({ error: new Error() }),
        );
        const { container } = render(createTestComponent());
        expect(container).toBeEmptyDOMElement();
    });

    it('renders the formatted DAO stats', () => {
        const metrics = generateDaoMetrics({
            members: 123,
            tvlUSD: '4729384792837.4928374',
        });
        const dao = generateDao({ metrics });
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: dao }),
        );
        useProposalListDataSpy.mockReturnValue({
            proposalList: [],
            onLoadMore: jest.fn(),
            state: 'idle',
            pageSize: 1,
            itemsCount: 2342,
            emptyState: { heading: '', description: '' },
            errorState: { heading: '', description: '' },
        });
        render(createTestComponent());

        expect(
            screen.getByText(/dashboardDefaultHeader.stat.proposals/),
        ).toBeInTheDocument();
        expect(screen.getByText('2.34K')).toBeInTheDocument();

        expect(
            screen.getByText(/dashboardDefaultHeader.stat.members/),
        ).toBeInTheDocument();
        expect(screen.getByText('123')).toBeInTheDocument();

        expect(
            screen.getByText(/dashboardDefaultHeader.stat.treasury/),
        ).toBeInTheDocument();
        expect(screen.getByText('$4.73T')).toBeInTheDocument();
    });

    it('renders the sections of an onboarded DAO', () => {
        render(createTestComponent());
        expect(screen.getByText('dashboard-onboarded')).toBeInTheDocument();
    });

    it('hands the sections the workspace selection of the page', () => {
        const workspaceParams = { ws: 'abc', scope: 'scope-id' };
        // Inside a workspace the DAO address is checksummed for the account links, so it has to be a valid one.
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateDao({
                    address: '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419',
                }),
            }),
        );
        render(createTestComponent({ workspaceParams }));

        expect(DashboardOnboarded).toHaveBeenCalledWith(
            expect.objectContaining({ workspaceParams }),
            undefined,
        );
    });

    it('renders the dao information', () => {
        const dao = generateDao({
            network: Network.POLYGON_MAINNET,
            address: '0xeed34C7B9B9A7B16B26125650C0f7202D4018620',
            ens: 'aa-dao.dao.eth',
            blockTimestamp: 1_702_526_946,
            transactionHash: '0x978465132',
        });
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: dao }),
        );
        render(createTestComponent());

        expect(
            screen.getByText(/daoDashboardPage.aside.details.title/),
        ).toBeInTheDocument();
        expect(
            screen.getByText(/daoDashboardPage.aside.details.chain/),
        ).toBeInTheDocument();
        expect(
            screen.getByText(networkDefinitions[dao.network].name),
        ).toBeInTheDocument();

        expect(
            screen.getByText(/daoDashboardPage.aside.details.address/),
        ).toBeInTheDocument();
        const daoAddressLink = screen.getByRole('link', {
            name: addressUtils.truncateAddress(dao.address),
        });
        expect(daoAddressLink).toBeInTheDocument();
        expect(daoAddressLink).toHaveAttribute(
            'href',
            expect.stringMatching(dao.address),
        );

        expect(
            screen.getByText(/daoDashboardPage.aside.details.ens/),
        ).toBeInTheDocument();
        const daoEnsLink = screen.getByRole('link', {
            name: daoUtils.getDaoEns(dao),
        });
        expect(daoEnsLink).toBeInTheDocument();
        expect(daoEnsLink).toHaveAttribute(
            'href',
            expect.stringMatching(dao.address),
        );

        expect(
            screen.getByText(/daoDashboardPage.aside.details.launched/),
        ).toBeInTheDocument();
        const daoCreationLink = screen.getByRole('link', {
            name: 'December 2023',
        });
        expect(daoCreationLink).toBeInTheDocument();
        expect(daoCreationLink).toHaveAttribute(
            'href',
            expect.stringMatching(dao.transactionHash),
        );
    });

    it('renders the dao links', () => {
        const links = [
            { name: 'link-1', url: 'link-1-url' },
            { name: 'link-2', url: 'link-2-url' },
        ];
        const dao = generateDao({ links });
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: dao }),
        );
        render(createTestComponent());

        links.forEach((link) => {
            const linkElement = screen.getByRole<HTMLAnchorElement>('link', {
                name: `${link.name} ${link.url}`,
            });
            expect(linkElement).toBeInTheDocument();
            expect(linkElement.href).toMatch(link.url);
        });
    });

    describe('Onboarding', () => {
        const useDaoPluginsSpy = jest.spyOn(
            useDaoPluginsModule,
            'useDaoPlugins',
        );

        afterEach(() => {
            useDaoPluginsSpy.mockReset();
        });

        it('renders DashboardOnboarding when admin plugin is present and no process plugins exist', () => {
            useConnectionSpy.mockReturnValue({
                isConnected: true,
            } as ReturnType<typeof wagmi.useConnection>);
            useAdminStatusSpy.mockReturnValue({
                isAdminMember: true,
                isLoading: false,
                adminPlugin: { address: '0x1', slug: 'admin' } as ReturnType<
                    typeof useAdminStatusModule.useAdminStatus
                >['adminPlugin'],
            });
            useDaoPluginsSpy.mockReturnValue(undefined);

            render(createTestComponent());

            expect(
                screen.getByTestId('dashboard-onboarding-mock'),
            ).toBeInTheDocument();
            expect(
                screen.queryByText('dashboard-onboarded'),
            ).not.toBeInTheDocument();
        });

        it('hands the onboarding the workspace selection of the page', () => {
            const workspaceParams = { ws: 'abc', scope: 'scope-id' };
            // Inside a workspace the DAO address is checksummed for the account links, so it has to be a valid one.
            useDaoSpy.mockReturnValue(
                generateReactQueryResultSuccess({
                    data: generateDao({
                        address: '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419',
                    }),
                }),
            );
            useAdminStatusSpy.mockReturnValue({
                isAdminMember: false,
                isLoading: false,
                adminPlugin: { address: '0x1', slug: 'admin' } as ReturnType<
                    typeof useAdminStatusModule.useAdminStatus
                >['adminPlugin'],
            });
            useDaoPluginsSpy.mockReturnValue(undefined);

            render(createTestComponent({ workspaceParams }));

            expect(DashboardOnboarding).toHaveBeenCalledWith(
                expect.objectContaining({ workspaceParams }),
                undefined,
            );
        });

        it('renders DashboardOnboarding for non-admin users when admin plugin is present', () => {
            useConnectionSpy.mockReturnValue({
                isConnected: true,
            } as ReturnType<typeof wagmi.useConnection>);
            useAdminStatusSpy.mockReturnValue({
                isAdminMember: false,
                isLoading: false,
                adminPlugin: { address: '0x1', slug: 'admin' } as ReturnType<
                    typeof useAdminStatusModule.useAdminStatus
                >['adminPlugin'],
            });
            useDaoPluginsSpy.mockReturnValue(undefined);

            render(createTestComponent());

            expect(
                screen.getByTestId('dashboard-onboarding-mock'),
            ).toBeInTheDocument();
        });

        it('does not render DashboardOnboarding when admin plugin is not present', () => {
            useConnectionSpy.mockReturnValue({
                isConnected: true,
            } as ReturnType<typeof wagmi.useConnection>);
            useAdminStatusSpy.mockReturnValue({
                isAdminMember: false,
                isLoading: false,
                adminPlugin: undefined,
            });
            useDaoPluginsSpy.mockReturnValue(undefined);

            render(createTestComponent());

            expect(
                screen.queryByTestId('dashboard-onboarding-mock'),
            ).not.toBeInTheDocument();
        });

        it('does not render DashboardOnboarding when non-admin process plugins exist', () => {
            useConnectionSpy.mockReturnValue({
                isConnected: true,
            } as ReturnType<typeof wagmi.useConnection>);
            useAdminStatusSpy.mockReturnValue({
                isAdminMember: true,
                isLoading: false,
                adminPlugin: { address: '0x1', slug: 'admin' } as ReturnType<
                    typeof useAdminStatusModule.useAdminStatus
                >['adminPlugin'],
            });
            useDaoPluginsSpy.mockReturnValue([
                {
                    meta: {
                        interfaceType: 'token-voting' as string,
                    },
                },
            ] as ReturnType<typeof useDaoPluginsModule.useDaoPlugins>);

            render(createTestComponent());

            expect(
                screen.queryByTestId('dashboard-onboarding-mock'),
            ).not.toBeInTheDocument();
        });
    });
});
