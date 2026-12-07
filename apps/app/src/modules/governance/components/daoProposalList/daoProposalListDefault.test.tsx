import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import * as useProposalListData from '@/modules/governance/hooks/useProposalListData';
import * as useDao from '@/shared/api/daoService';
import { Network } from '@/shared/api/daoService';
import {
    generateDao,
    generateDaoPlugin,
    generateReactQueryResultSuccess,
} from '@/shared/testUtils';
import type { IProposal } from '../../api/governanceService';
import { generateProposal } from '../../testUtils';
import { proposalUtils } from '../../utils/proposalUtils';
import {
    DaoProposalListDefault,
    type IDaoProposalListDefaultProps,
} from './daoProposalListDefault';

jest.mock('./daoProposalListDefaultItem', () => ({
    DaoProposalListDefaultItem: ({
        proposal,
        href,
    }: {
        proposal: IProposal;
        href?: string;
    }) => (
        <div data-href={href} data-testid="dao-proposal-default-list-item-mock">
            {proposal.title}
        </div>
    ),
}));

describe('<DaoProposalListDefault /> component', () => {
    const useProposalListDataSpy = jest.spyOn(
        useProposalListData,
        'useProposalListData',
    );
    const useDaoSpy = jest.spyOn(useDao, 'useDao');
    const getProposalSlugSpy = jest.spyOn(proposalUtils, 'getProposalSlug');

    beforeEach(() => {
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: generateDao() }),
        );
        useProposalListDataSpy.mockReturnValue({
            proposalList: [],
            onLoadMore: jest.fn(),
            state: 'idle',
            pageSize: 10,
            itemsCount: 0,
            emptyState: { heading: '', description: '' },
            errorState: { heading: '', description: '' },
        });
        getProposalSlugSpy.mockReturnValue('proposal-1');
    });

    afterEach(() => {
        useProposalListDataSpy.mockReset();
        useDaoSpy.mockReset();
        getProposalSlugSpy.mockReset();
    });

    const createTestComponent = (
        props?: Partial<IDaoProposalListDefaultProps>,
    ) => {
        const completeProps: IDaoProposalListDefaultProps = {
            initialParams: {
                queryParams: { daoId: 'dao-id', pluginAddress: '0x123' },
            },
            plugin: generateDaoPlugin(),
            ...props,
        };

        return (
            <GukModulesProvider>
                <DaoProposalListDefault {...completeProps} />
            </GukModulesProvider>
        );
    };

    it('fetches and renders the token proposal list', () => {
        const initialParams = {
            queryParams: { daoId: 'dao-test', pluginAddress: '0x123' },
        };
        const proposals = [
            generateProposal({ title: 'First', id: '1' }),
            generateProposal({ title: 'Second', id: '2' }),
        ];
        useProposalListDataSpy.mockReturnValue({
            proposalList: proposals,
            onLoadMore: jest.fn(),
            state: 'idle',
            pageSize: 10,
            itemsCount: proposals.length,
            emptyState: { heading: '', description: '' },
            errorState: { heading: '', description: '' },
        });
        render(createTestComponent({ initialParams }));
        expect(useProposalListDataSpy).toHaveBeenCalledWith(initialParams);
        expect(screen.getByText(proposals[0].title)).toBeInTheDocument();
        expect(screen.getByText(proposals[1].title)).toBeInTheDocument();
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    it('does not render the data-list pagination when hidePagination is set to true', () => {
        const hidePagination = true;
        useProposalListDataSpy.mockReturnValue({
            proposalList: [],
            onLoadMore: jest.fn(),
            state: 'idle',
            pageSize: 10,
            itemsCount: 0,
            emptyState: { heading: '', description: '' },
            errorState: { heading: '', description: '' },
        });
        render(createTestComponent({ hidePagination }));
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });

    it('renders the children property', () => {
        const children = 'test-children';
        render(createTestComponent({ children }));
        expect(screen.getByText(children)).toBeInTheDocument();
    });

    it('renders the default empty state when the list is empty', () => {
        useProposalListDataSpy.mockReturnValue({
            proposalList: [],
            onLoadMore: jest.fn(),
            state: 'idle',
            pageSize: 10,
            itemsCount: 0,
            emptyState: { heading: 'default-empty', description: '' },
            errorState: { heading: '', description: '' },
        });
        render(createTestComponent());
        expect(screen.getByText('default-empty')).toBeInTheDocument();
    });

    it('renders the empty state property in place of the default one', () => {
        const emptyState = {
            heading: 'custom-empty',
            objectIllustration: { object: 'MAGNIFYING_GLASS' as const },
        };
        render(createTestComponent({ emptyState }));
        expect(screen.getByText('custom-empty')).toBeInTheDocument();
    });

    it('calls onItemsCountChange with the total number of proposals', () => {
        const onItemsCountChange = jest.fn();
        useProposalListDataSpy.mockReturnValue({
            proposalList: [],
            onLoadMore: jest.fn(),
            state: 'idle',
            pageSize: 10,
            itemsCount: 12,
            emptyState: { heading: '', description: '' },
            errorState: { heading: '', description: '' },
        });
        render(createTestComponent({ onItemsCountChange }));
        expect(onItemsCountChange).toHaveBeenLastCalledWith(12);
    });

    describe('row links', () => {
        const daoAddress = '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419';
        const proposal = generateProposal({
            title: 'First',
            network: Network.ETHEREUM_MAINNET,
            daoAddress: daoAddress.toLowerCase(),
        });

        beforeEach(() => {
            useProposalListDataSpy.mockReturnValue({
                proposalList: [proposal],
                onLoadMore: jest.fn(),
                state: 'idle',
                pageSize: 10,
                itemsCount: 1,
                emptyState: { heading: '', description: '' },
                errorState: { heading: '', description: '' },
            });
        });

        it('leaves the link to the item outside a workspace', () => {
            render(createTestComponent());
            expect(
                screen.getByTestId('dao-proposal-default-list-item-mock'),
            ).not.toHaveAttribute('data-href');
        });

        it('links the rows to the proposal page of the workspace account inside a workspace', () => {
            const workspaceParams = { ws: 'abc', scope: 'scope-id' };
            render(createTestComponent({ workspaceParams }));
            expect(
                screen.getByTestId('dao-proposal-default-list-item-mock'),
            ).toHaveAttribute(
                'data-href',
                `/account/${Network.ETHEREUM_MAINNET}/${daoAddress}/proposals/proposal-1?ws=abc&scope=scope-id`,
            );
        });

        it('leaves the link to the item inside a workspace when the proposal has no slug', () => {
            getProposalSlugSpy.mockReturnValue(undefined);
            render(
                createTestComponent({
                    workspaceParams: { ws: 'abc', scope: 'scope-id' },
                }),
            );
            expect(
                screen.getByTestId('dao-proposal-default-list-item-mock'),
            ).not.toHaveAttribute('data-href');
        });
    });
});
