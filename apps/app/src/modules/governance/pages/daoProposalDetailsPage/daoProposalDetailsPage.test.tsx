import type * as ReactQuery from '@tanstack/react-query';
import { QueryClient } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { Network } from '@/shared/api/daoService';
import { daoUtils } from '@/shared/utils/daoUtils';
import {
    proposalActionsOptions,
    proposalBySlugOptions,
} from '../../api/governanceService';
import {
    DaoProposalDetailsPage,
    type IDaoProposalDetailsPageProps,
} from './daoProposalDetailsPage';

import { DaoProposalDetailsPageClient } from './daoProposalDetailsPageClient';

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

jest.mock('./daoProposalDetailsPageClient', () => ({
    DaoProposalDetailsPageClient: jest.fn(() => (
        <div data-testid="page-client-mock" />
    )),
}));

describe('<DaoProposalDetailsPage /> component', () => {
    const fetchQuerySpy = jest.spyOn(QueryClient.prototype, 'fetchQuery');
    const resolveDaoIdSpy = jest.spyOn(daoUtils, 'resolveDaoId');

    beforeEach(() => {
        fetchQuerySpy.mockImplementation(jest.fn());
        resolveDaoIdSpy.mockResolvedValue('test-dao-id');
    });

    afterEach(() => {
        fetchQuerySpy.mockReset();
        resolveDaoIdSpy.mockReset();
        (DaoProposalDetailsPageClient as jest.Mock).mockClear();
    });

    const createTestComponent = async (
        props?: Partial<IDaoProposalDetailsPageProps>,
    ) => {
        const completeProps: IDaoProposalDetailsPageProps = {
            params: Promise.resolve({
                proposalSlug: 'proposal-id',
                addressOrEns: 'test.dao.eth',
                network: Network.ETHEREUM_MAINNET,
            }),

            ...props,
        };
        const Component = await DaoProposalDetailsPage(completeProps);

        return Component;
    };

    it('prefetches the proposal from the given proposal ID', async () => {
        const daoEns = 'test.dao.eth';
        const daoAddress = '0x12345';
        const daoNetwork = Network.ETHEREUM_MAINNET;
        const params = {
            addressOrEns: daoEns,
            network: daoNetwork,
            proposalSlug: 'test-proposal-id',
        };
        const expectedDaoId = `${daoNetwork}-${daoAddress}`;
        const proposalParams = {
            urlParams: { slug: params.proposalSlug },
            queryParams: { daoId: expectedDaoId },
        };
        resolveDaoIdSpy.mockResolvedValue(expectedDaoId);

        render(await createTestComponent({ params: Promise.resolve(params) }));
        expect(fetchQuerySpy.mock.calls[0][0].queryKey).toEqual(
            proposalBySlugOptions(proposalParams).queryKey,
        );
    });

    it('prefetches actions when the proposal has actions', async () => {
        const params = {
            id: 'test-id',
            proposalSlug: 'test-slug',
            addressOrEns: '0x12345',
            network: Network.ETHEREUM_MAINNET,
        };

        fetchQuerySpy.mockResolvedValueOnce({
            id: params.proposalSlug,
            hasActions: true,
        });
        fetchQuerySpy.mockResolvedValueOnce([]);

        render(await createTestComponent({ params: Promise.resolve(params) }));

        expect(fetchQuerySpy).toHaveBeenCalledTimes(2);
        expect(fetchQuerySpy.mock.calls[1][0].queryKey).toEqual(
            proposalActionsOptions({ urlParams: { id: params.proposalSlug } })
                .queryKey,
        );
    });

    it('leaves the route to the page client, which reads it on the client', async () => {
        fetchQuerySpy.mockResolvedValueOnce({ id: 'proposal-id' });
        render(
            await createTestComponent({
                route: { kind: 'workspace', ws: 'workspace-id' },
            }),
        );

        expect(DaoProposalDetailsPageClient).toHaveBeenCalledWith(
            expect.not.objectContaining({ route: expect.anything() }),
            undefined,
        );
    });

    it('renders the page client component', async () => {
        fetchQuerySpy.mockResolvedValueOnce({ id: 'proposal-id' });

        render(await createTestComponent());
        expect(screen.getByTestId('page-client-mock')).toBeInTheDocument();
    });

    it('renders error with a link to proposal list page on fetch proposal error', async () => {
        const daoEns = 'test.dao.eth';
        const daoNetwork = Network.ETHEREUM_MAINNET;
        const params = {
            addressOrEns: daoEns,
            network: daoNetwork,
            proposalSlug: '',
        };
        fetchQuerySpy.mockRejectedValue('error');

        render(await createTestComponent({ params: Promise.resolve(params) }));
        const errorLink = screen.getByRole('link', {
            name: /daoProposalDetailsPage.error.action/,
        });
        expect(errorLink).toBeInTheDocument();
        expect(errorLink.getAttribute('href')).toEqual(
            `/dao/${daoNetwork}/${daoEns}/proposals`,
        );
    });

    it('links the error to the proposals of the scope inside a workspace', async () => {
        fetchQuerySpy.mockRejectedValue('error');
        render(
            await createTestComponent({
                route: {
                    kind: 'workspace',
                    ws: 'workspace-id',
                    scope: 'scope-id',
                },
            }),
        );
        const errorLink = screen.getByRole('link', {
            name: /daoProposalDetailsPage.error.action/,
        });
        expect(errorLink.getAttribute('href')).toEqual(
            '/proposals?ws=workspace-id&scope=scope-id',
        );
    });
});
