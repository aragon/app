import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { Network } from '@/shared/api/daoService';
import * as workspaceGate from '../../components/workspaceGate';
import {
    type IWorkspaceCreateTransactionPageProps,
    WorkspaceCreateTransactionPage,
} from './workspaceCreateTransactionPage';
import * as pageClient from './workspaceCreateTransactionPageClient';

describe('<WorkspaceCreateTransactionPage /> component', () => {
    const address = '0x0000000000000000000000000000000000000001';

    const workspaceGateSpy = jest.spyOn(workspaceGate, 'WorkspaceGate');
    const pageClientSpy = jest.spyOn(
        pageClient,
        'WorkspaceCreateTransactionPageClient',
    );

    beforeEach(() => {
        pageClientSpy.mockImplementation(() => (
            <div data-testid="page-client-mock" />
        ));
        workspaceGateSpy.mockImplementation(
            (props: { children?: ReactNode }) => (
                <div data-testid="workspace-gate-mock">{props.children}</div>
            ),
        );
    });

    afterEach(() => {
        workspaceGateSpy.mockReset();
        pageClientSpy.mockReset();
    });

    const createTestComponent = async (
        props?: Partial<IWorkspaceCreateTransactionPageProps>,
    ) => {
        const completeProps: IWorkspaceCreateTransactionPageProps = {
            params: Promise.resolve({
                network: Network.ETHEREUM_SEPOLIA,
                address,
            }),
            ...props,
        };
        const Component = await WorkspaceCreateTransactionPage(completeProps);

        return <GukModulesProvider>{Component}</GukModulesProvider>;
    };

    // The page sits under the wizard layout rather than `LayoutWorkspace`, so it renders the gate itself.
    it('renders the client inside the workspace gate', async () => {
        render(await createTestComponent());

        expect(screen.getByTestId('workspace-gate-mock')).toContainElement(
            screen.getByTestId('page-client-mock'),
        );
        expect(workspaceGateSpy).toHaveBeenCalled();
    });

    it('hands the client the Safe account on the path', async () => {
        render(await createTestComponent());

        expect(pageClientSpy).toHaveBeenCalledWith(
            { network: Network.ETHEREUM_SEPOLIA, address },
            undefined,
        );
    });
});
