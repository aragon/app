import {
    CardEmptyState,
    GukModulesProvider,
    type IDataListContainerState,
} from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { type ReactNode, useEffect } from 'react';
import { FinanceDialogId } from '@/modules/finance/constants/financeDialogId';
import * as useCreateProposalActionModule from '@/modules/governance/hooks/useCreateProposalAction';
import { workspaceUrlUtils } from '@/modules/workspace/utils/workspaceUrlUtils';
import * as useFeaturedDelegatesPluginModule from '@/plugins/tokenPlugin/hooks/useFeaturedDelegatesPlugin';
import { type IDaoPlugin, Network } from '@/shared/api/daoService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import * as useDaoPluginFilterUrlParamModule from '@/shared/hooks/useDaoPluginFilterUrlParam';
import { pluginGroupFilter } from '@/shared/hooks/useDaoPlugins';
import {
    generateDao,
    generateDaoPlugin,
    generateDialogContext,
    generateFilterComponentPlugin,
} from '@/shared/testUtils';
import { daoUtils } from '@/shared/utils/daoUtils';
import { ipfsUtils } from '@/shared/utils/ipfsUtils';
import {
    DashboardOnboarded,
    type IDashboardOnboardedProps,
} from './dashboardOnboarded';

interface IMockListProps {
    emptyState?: IDataListContainerState;
    onItemsCountChange?: (itemsCount?: number) => void;
    children?: ReactNode;
}

// The lists are tested on their own; here they report the number of items set by the test and, without any, render
// the empty state they are given, as the data list does.
const mockItemsCounts: { proposals?: number; assets?: number } = {};

const MockList: React.FC<IMockListProps & { itemsCount?: number }> = (
    props,
) => {
    const { emptyState, onItemsCountChange, itemsCount, children } = props;

    useEffect(() => {
        onItemsCountChange?.(itemsCount);
    }, [onItemsCountChange, itemsCount]);

    return (
        <div>
            {itemsCount === 0 && emptyState != null && (
                <CardEmptyState
                    objectIllustration={{ object: 'ERROR' }}
                    {...emptyState}
                />
            )}
            {children}
        </div>
    );
};

const mockDaoProposalListProps = jest.fn();

jest.mock('@/modules/governance/components/daoProposalList', () => ({
    DaoProposalList: (props: IMockListProps) => {
        mockDaoProposalListProps(props);

        return <MockList {...props} itemsCount={mockItemsCounts.proposals} />;
    },
}));

jest.mock('@/modules/finance/components/assetList', () => ({
    AssetList: {
        Default: (props: IMockListProps) => (
            <MockList {...props} itemsCount={mockItemsCounts.assets} />
        ),
    },
}));

jest.mock('@/modules/governance/components/daoMemberList', () => ({
    DaoMemberList: {
        Container: (props: { children: ReactNode }) => (
            <div>{props.children}</div>
        ),
    },
}));

describe('<DashboardOnboarded /> component', () => {
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    const useCreateProposalActionSpy = jest.spyOn(
        useCreateProposalActionModule,
        'useCreateProposalAction',
    );
    const useFeaturedDelegatesPluginSpy = jest.spyOn(
        useFeaturedDelegatesPluginModule,
        'useFeaturedDelegatesPlugin',
    );
    const useDaoPluginFilterUrlParamSpy = jest.spyOn(
        useDaoPluginFilterUrlParamModule,
        'useDaoPluginFilterUrlParam',
    );
    const hasSupportedPluginsSpy = jest.spyOn(daoUtils, 'hasSupportedPlugins');

    const processTab = generateFilterComponentPlugin<IDaoPlugin, object>({
        id: 'token',
        uniqueId: 'token-1',
        meta: generateDaoPlugin(),
    });

    const dao = generateDao({
        id: 'dao-id',
        name: 'Kestrel DAO',
        address: '0xDao',
        network: Network.ETHEREUM_MAINNET,
        avatar: 'ipfs://avatar-cid',
    });
    const daoUrl = `/dao/${Network.ETHEREUM_MAINNET}/0xDao`;

    const createProposalOnClick = jest.fn();

    beforeEach(() => {
        mockItemsCounts.proposals = 3;
        mockItemsCounts.assets = 3;
        useDialogContextSpy.mockReturnValue(generateDialogContext());
        useCreateProposalActionSpy.mockReturnValue({
            label: 'Proposal',
            onClick: createProposalOnClick,
        });
        useFeaturedDelegatesPluginSpy.mockReturnValue({
            hasFeaturedDelegates: false,
            featuredDelegatesConfig: undefined,
            featuredDelegatesPlugin: undefined,
        });
        useDaoPluginFilterUrlParamSpy.mockReturnValue({
            activePlugin: processTab,
            setActivePlugin: jest.fn(),
            plugins: [processTab],
        });
        hasSupportedPluginsSpy.mockReturnValue(true);
    });

    afterEach(() => {
        useDialogContextSpy.mockReset();
        useCreateProposalActionSpy.mockReset();
        useFeaturedDelegatesPluginSpy.mockReset();
        useDaoPluginFilterUrlParamSpy.mockReset();
        hasSupportedPluginsSpy.mockReset();
        createProposalOnClick.mockReset();
        mockDaoProposalListProps.mockReset();
    });

    const createTestComponent = (props?: Partial<IDashboardOnboardedProps>) => {
        const completeProps: IDashboardOnboardedProps = {
            dao,
            featuredDelegates: [],
            ...props,
        };

        return (
            <GukModulesProvider>
                <DashboardOnboarded {...completeProps} />
            </GukModulesProvider>
        );
    };

    it('renders the latest proposals, then the assets, then the members', () => {
        render(createTestComponent());

        const headings = screen
            .getAllByRole('heading', { level: 2 })
            .map((heading) => heading.textContent);
        expect(headings).toEqual([
            expect.stringMatching(/main\.proposals\.title$/),
            expect.stringMatching(/main\.assets\.title$/),
            expect.stringMatching(/main\.members\.title$/),
        ]);
    });

    it('renders only the assets when the DAO has no supported plugin', () => {
        hasSupportedPluginsSpy.mockReturnValue(false);
        render(createTestComponent());

        const headings = screen
            .getAllByRole('heading', { level: 2 })
            .map((heading) => heading.textContent);
        expect(headings).toEqual([
            expect.stringMatching(/main\.assets\.title$/),
        ]);
    });

    it('creates the proposal of the selected process from the proposal button', () => {
        render(createTestComponent());

        expect(useCreateProposalActionSpy).toHaveBeenCalledWith({
            daoId: dao.id,
            activePlugin: processTab,
            plugins: [processTab],
            workspaceParams: undefined,
        });
    });

    it('creates the proposal inside the workspace when the dashboard is a workspace account overview', () => {
        const workspaceParams = { ws: 'workspace-id', scope: 'scope-id' };
        render(createTestComponent({ workspaceParams }));

        expect(useCreateProposalActionSpy).toHaveBeenCalledWith(
            expect.objectContaining({ workspaceParams }),
        );
    });

    it('renders the proposal and deposit buttons next to the headings and the view all links when the lists have content', async () => {
        const open = jest.fn();
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));
        render(createTestComponent());

        await userEvent.click(
            await screen.findByRole('button', {
                name: 'Proposal',
            }),
        );
        expect(createProposalOnClick).toHaveBeenCalled();

        await userEvent.click(
            screen.getByRole('button', { name: /useDepositAction\.label$/ }),
        );
        expect(open).toHaveBeenCalledWith(FinanceDialogId.DEPOSIT, {
            params: {
                network: dao.network,
                address: dao.address,
                name: 'Kestrel DAO',
                avatar: ipfsUtils.cidToSrc(dao.avatar),
            },
        });

        const viewAllLinks = screen.getAllByRole('link', {
            name: /page\.viewAll$/,
        });
        expect(viewAllLinks.map((link) => link.getAttribute('href'))).toEqual([
            `${daoUrl}/proposals?proposals=${processTab.uniqueId}`,
            `${daoUrl}/assets`,
            `${daoUrl}/members?members=${processTab.uniqueId}`,
        ]);
        expect(
            screen.queryByText(/main\.proposals\.emptyState\.heading$/),
        ).not.toBeInTheDocument();
        expect(
            screen.queryByText(/useDepositAction\.emptyState\.heading$/),
        ).not.toBeInTheDocument();
    });

    describe('inside a workspace', () => {
        const workspaceParams = { ws: 'workspace-id', scope: 'scope-id' };
        const selection = 'ws=workspace-id&scope=scope-id';

        it('hands the workspace selection to the proposal list', () => {
            render(createTestComponent({ workspaceParams }));

            expect(mockDaoProposalListProps).toHaveBeenCalledWith(
                expect.objectContaining({ workspaceParams }),
            );
        });

        it('links the view all links to the workspace sections, keeping the selected tabs', () => {
            render(createTestComponent({ workspaceParams }));

            const proposalsTabId = workspaceUrlUtils.getProposalTabId(
                dao.network,
                processTab.meta,
            );
            const viewAllLinks = screen.getAllByRole('link', {
                name: /page\.viewAll$/,
            });
            expect(
                viewAllLinks.map((link) => link.getAttribute('href')),
            ).toEqual([
                `/proposals?${selection}&proposals=${encodeURIComponent(proposalsTabId)}`,
                `/assets?${selection}`,
                `/members?${selection}&members=${processTab.uniqueId}`,
            ]);
        });

        it('leaves the process out of the proposals link when the group tab is selected', () => {
            useDaoPluginFilterUrlParamSpy.mockReturnValue({
                activePlugin: pluginGroupFilter,
                setActivePlugin: jest.fn(),
                plugins: [pluginGroupFilter, processTab],
            });
            render(createTestComponent({ workspaceParams }));

            const [proposalsLink] = screen.getAllByRole('link', {
                name: /page\.viewAll$/,
            });
            expect(proposalsLink).toHaveAttribute(
                'href',
                `/proposals?${selection}`,
            );
        });
    });

    it('moves the buttons into the empty states and hides the view all links of empty lists', async () => {
        const open = jest.fn();
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));
        mockItemsCounts.proposals = 0;
        mockItemsCounts.assets = 0;
        render(createTestComponent());

        expect(
            screen.getByText(/main\.proposals\.emptyState\.heading$/),
        ).toBeInTheDocument();
        expect(
            screen.getByText(/main\.proposals\.emptyState\.description$/),
        ).toBeInTheDocument();
        expect(
            screen.getByText(/useDepositAction\.emptyState\.heading$/),
        ).toBeInTheDocument();
        expect(
            screen.getByText(/useDepositAction\.emptyState\.description$/),
        ).toBeInTheDocument();

        // One button per action, the one of the empty state.
        await userEvent.click(screen.getByRole('button', { name: 'Proposal' }));
        expect(createProposalOnClick).toHaveBeenCalled();
        await userEvent.click(
            screen.getByRole('button', { name: /useDepositAction\.label$/ }),
        );
        expect(open).toHaveBeenCalledWith(
            FinanceDialogId.DEPOSIT,
            expect.anything(),
        );

        // The members keep their link.
        const viewAllLinks = screen.getAllByRole('link', {
            name: /page\.viewAll$/,
        });
        expect(viewAllLinks.map((link) => link.getAttribute('href'))).toEqual([
            `${daoUrl}/members?members=${processTab.uniqueId}`,
        ]);
    });

    it('keeps the buttons out of the headings while the lists are loading', () => {
        mockItemsCounts.proposals = undefined;
        mockItemsCounts.assets = undefined;
        render(createTestComponent());

        expect(
            screen.queryByRole('button', { name: 'Proposal' }),
        ).not.toBeInTheDocument();
        expect(
            screen.queryByRole('button', { name: /useDepositAction\.label$/ }),
        ).not.toBeInTheDocument();
        expect(
            screen.getAllByRole('link', { name: /page\.viewAll$/ }),
        ).toHaveLength(1);
    });
});
