import type * as ReactQuery from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { Network } from '@/shared/api/daoService';
import { daoUtils } from '@/shared/utils/daoUtils';
import {
    DaoDashboardPage,
    type IDaoDashboardPageProps,
} from './daoDashboardPage';
import { DaoDashboardPageClient } from './daoDashboardPageClient';

jest.mock('@tanstack/react-query', () => ({
    ...jest.requireActual<typeof ReactQuery>('@tanstack/react-query'),
    HydrationBoundary: (props: { children: ReactNode }) => props.children,
}));

jest.mock('./daoDashboardPageClient', () => ({
    DaoDashboardPageClient: jest.fn(() => (
        <div data-testid="page-client-mock" />
    )),
}));

describe('<DaoDashboardPage /> component', () => {
    const resolveDaoIdSpy = jest.spyOn(daoUtils, 'resolveDaoId');

    beforeEach(() => {
        resolveDaoIdSpy.mockResolvedValue('test-dao-id');
    });

    afterEach(() => {
        resolveDaoIdSpy.mockReset();
    });

    const createTestComponent = async (
        props?: Partial<IDaoDashboardPageProps>,
    ) => {
        const completeProps: IDaoDashboardPageProps = {
            params: Promise.resolve({
                addressOrEns: 'test.dao.eth',
                network: Network.ETHEREUM_SEPOLIA,
            }),
            ...props,
        };

        const Component = await DaoDashboardPage(completeProps);

        return Component;
    };

    it('renders the page client component', async () => {
        render(await createTestComponent());
        expect(screen.getByTestId('page-client-mock')).toBeInTheDocument();
    });

    it('hands the client the DAO alone, the client reading the route of the page itself', async () => {
        render(await createTestComponent());

        expect(DaoDashboardPageClient).toHaveBeenCalledWith(
            expect.not.objectContaining({ workspaceParams: expect.anything() }),
            undefined,
        );
    });
});
