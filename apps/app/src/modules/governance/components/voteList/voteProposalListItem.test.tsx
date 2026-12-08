import {
    DateFormat,
    formatterUtils,
    GukModulesProvider,
} from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import { generateProposal, generateVote } from '@/modules/governance/testUtils';
import * as daoService from '@/shared/api/daoService';
import { Network } from '@/shared/api/daoService';
import { type DaoRoute, DaoRouteContext } from '@/shared/hooks/useDaoRoute';
import {
    generateDao,
    generateReactQueryResultSuccess,
} from '@/shared/testUtils';
import { daoUtils } from '@/shared/utils/daoUtils';
import { proposalUtils } from '../../utils/proposalUtils';
import {
    type IVoteProposalListItemProps,
    VoteProposalListItem,
} from './voteProposalListItem';

describe('<VoteProposalListItem /> component', () => {
    const getDaoUrlSpy = jest.spyOn(daoUtils, 'getDaoUrl');
    const getProposalSlugSpy = jest.spyOn(proposalUtils, 'getProposalSlug');
    const useDaoSpy = jest.spyOn(daoService, 'useDao');

    beforeEach(() => {
        getProposalSlugSpy.mockReturnValue('admin-1');
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: generateDao() }),
        );
    });

    afterEach(() => {
        getProposalSlugSpy.mockReset();
        getDaoUrlSpy.mockReset();
        useDaoSpy.mockReset();
    });

    const createTestComponent = (
        props?: Partial<IVoteProposalListItemProps>,
        route: DaoRoute = { kind: 'dao' },
    ) => {
        const completeProps = {
            vote: generateVote(),
            daoId: 'dao-test',
            voteIndicator: 'approve' as const,
            ...props,
        };

        return (
            <GukModulesProvider>
                <DaoRouteContext.Provider value={route}>
                    <VoteProposalListItem {...completeProps} />
                </DaoRouteContext.Provider>
            </GukModulesProvider>
        );
    };

    it('renders the parent proposal info when parent proposal is defined', () => {
        const parentProposal = generateProposal({ title: 'Parent Proposal' });
        const vote = generateVote({
            parentProposal,
            proposal: generateProposal(),
        });
        const dao = generateDao();
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: dao }),
        );
        render(createTestComponent({ vote }));
        expect(getProposalSlugSpy).toHaveBeenCalledWith(parentProposal, dao);
        expect(screen.getByText(parentProposal.title)).toBeInTheDocument();
    });

    it('renders the child proposal info when parent proposal is not defined', () => {
        const proposal = generateProposal({ title: 'Proposal' });
        const vote = generateVote({ proposal, parentProposal: undefined });
        const dao = generateDao();
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: dao }),
        );
        render(createTestComponent({ vote }));
        expect(screen.getByText(proposal.title)).toBeInTheDocument();
        expect(getProposalSlugSpy).toHaveBeenCalledWith(proposal, dao);
    });

    it('correctly renders the vote timestamp', () => {
        const blockTimestamp = 1_672_531_200;
        const vote = generateVote({
            blockTimestamp,
            proposal: generateProposal(),
        });
        render(createTestComponent({ vote }));
        const expectedDate = formatterUtils.formatDate(blockTimestamp * 1000, {
            format: DateFormat.DURATION,
        });
        expect(screen.getByText(`${expectedDate!} ago`)).toBeInTheDocument();
    });

    describe('inside a workspace', () => {
        const workspaceRoute: DaoRoute = {
            kind: 'workspace',
            ws: 'abc',
            scope: 'scope-id',
        };
        const proposalAddress = '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5';
        const daoAddress = '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419';

        it('links the proposal page of the account the proposal belongs to', () => {
            const proposal = generateProposal({
                network: Network.ETHEREUM_SEPOLIA,
                daoAddress: proposalAddress.toLowerCase(),
            });
            const vote = generateVote({ proposal, parentProposal: undefined });

            render(createTestComponent({ vote }, workspaceRoute));

            expect(screen.getByRole('link')).toHaveAttribute(
                'href',
                // Proposal slugs are canonical in upper case, as `proposalUtils.getProposalSlug` builds them.
                `/account/${Network.ETHEREUM_SEPOLIA}/${proposalAddress}/proposals/ADMIN-1?ws=abc&scope=scope-id`,
            );
        });

        it('links a parent proposal under the DAO of the list, as it carries no DAO of its own', () => {
            const dao = generateDao({
                network: Network.ETHEREUM_MAINNET,
                address: daoAddress.toLowerCase(),
            });
            useDaoSpy.mockReturnValue(
                generateReactQueryResultSuccess({ data: dao }),
            );
            const vote = generateVote({
                parentProposal: generateProposal({ title: 'Parent Proposal' }),
                proposal: generateProposal({
                    network: Network.ETHEREUM_SEPOLIA,
                    daoAddress: proposalAddress,
                }),
            });

            render(createTestComponent({ vote }, workspaceRoute));

            expect(screen.getByRole('link')).toHaveAttribute(
                'href',
                `/account/${Network.ETHEREUM_MAINNET}/${daoAddress}/proposals/admin-1?ws=abc&scope=scope-id`,
            );
        });
    });

    it('renders the correct vote indicator', () => {
        const vote = generateVote({ proposal: generateProposal() });
        const voteIndicator = 'yes';
        render(createTestComponent({ vote, voteIndicator }));
        expect(screen.getByText(voteIndicator)).toBeInTheDocument();
    });
});
