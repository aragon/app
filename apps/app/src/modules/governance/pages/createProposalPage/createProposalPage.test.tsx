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
    CreateProposalPageClient: (props: {
        exitPath?: string;
        workspaceParams?: { ws?: string; scope?: string };
    }) => (
        <div
            data-exit-path={props.exitPath}
            data-scope={props.workspaceParams?.scope}
            data-testid="page-client-mock"
            data-ws={props.workspaceParams?.ws}
        />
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

    it('passes the workspace selection to the client component', async () => {
        const workspaceParams = { ws: 'workspace-id', scope: 'scope-id' };
        render(await createTestComponent({ workspaceParams }));
        const client = screen.getByTestId('page-client-mock');
        expect(client.getAttribute('data-ws')).toEqual(workspaceParams.ws);
        expect(client.getAttribute('data-scope')).toEqual(
            workspaceParams.scope,
        );
    });
});
