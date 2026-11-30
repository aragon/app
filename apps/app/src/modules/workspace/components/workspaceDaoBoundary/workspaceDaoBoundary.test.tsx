import type * as ReactQuery from '@tanstack/react-query';
import { QueryClient } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { daoOptions, Network } from '@/shared/api/daoService';
import {
    type IWorkspaceDaoBoundaryProps,
    WorkspaceDaoBoundary,
} from './workspaceDaoBoundary';

jest.mock('@tanstack/react-query', () => ({
    ...jest.requireActual<typeof ReactQuery>('@tanstack/react-query'),
    HydrationBoundary: (props: { children: ReactNode; state?: unknown }) => (
        <div data-testid="hydration-mock">{props.children}</div>
    ),
}));

describe('<WorkspaceDaoBoundary /> component', () => {
    const daoId = `${Network.ETHEREUM_SEPOLIA}-0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5`;

    const fetchQuerySpy = jest.spyOn(QueryClient.prototype, 'fetchQuery');

    beforeEach(() => {
        fetchQuerySpy.mockResolvedValue({});
    });

    afterEach(() => {
        fetchQuerySpy.mockReset();
    });

    const createTestComponent = async (
        props?: Partial<IWorkspaceDaoBoundaryProps>,
    ) => {
        const completeProps: IWorkspaceDaoBoundaryProps = {
            daoId,
            children: <div data-testid="page-mock" />,
            ...props,
        };

        return await WorkspaceDaoBoundary(completeProps);
    };

    it('reads the DAO of the account', async () => {
        await createTestComponent();

        expect(fetchQuerySpy).toHaveBeenCalledWith(
            expect.objectContaining({
                queryKey: daoOptions({ urlParams: { id: daoId } }).queryKey,
            }),
        );
    });

    it('hydrates the DAO for the page below', async () => {
        render(await createTestComponent());

        expect(screen.getByTestId('hydration-mock')).toContainElement(
            screen.getByTestId('page-mock'),
        );
    });

    // The DAO pages render nothing without their DAO, so a failed read fails the route for the error boundary.
    it('throws when the DAO cannot be read', async () => {
        fetchQuerySpy.mockRejectedValue(new Error('backend down'));

        await expect(createTestComponent()).rejects.toThrow('backend down');
    });
});
