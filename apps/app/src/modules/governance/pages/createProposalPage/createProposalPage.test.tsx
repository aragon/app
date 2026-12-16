import type * as ReactQuery from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { Network } from '@/shared/api/daoService';
import {
    CreateProposalPage,
    type ICreateProposalPageProps,
} from './createProposalPage';

jest.mock('@tanstack/react-query', () => ({
    ...jest.requireActual<typeof ReactQuery>('@tanstack/react-query'),
    HydrationBoundary: (props: { children: ReactNode }) => props.children,
}));

jest.mock('./createProposalPageClient', () => ({
    CreateProposalPageClient: (props: { exitPath?: string }) => (
        <div data-exit-path={props.exitPath} data-testid="page-client-mock" />
    ),
}));

describe('<CreateProposalPage /> component', () => {
    const createTestComponent = async (
        props?: Partial<ICreateProposalPageProps>,
    ) => {
        const completeProps: ICreateProposalPageProps = {
            params: Promise.resolve({
                addressOrEns: '0x1234567890123456789012345678901234567890',
                network: Network.ETHEREUM_MAINNET,
                pluginAddress: '0x123',
            }),
            ...props,
        };

        const Component = await CreateProposalPage(completeProps);

        return Component;
    };

    it('renders the client component', async () => {
        render(await createTestComponent());
        expect(screen.getByTestId('page-client-mock')).toBeInTheDocument();
    });

    it('passes the exit path to the client component', async () => {
        const exitPath = '/proposals?scope=ethereum-mainnet-0x123';
        render(await createTestComponent({ exitPath }));
        expect(
            screen
                .getByTestId('page-client-mock')
                .getAttribute('data-exit-path'),
        ).toEqual(exitPath);
    });
});
