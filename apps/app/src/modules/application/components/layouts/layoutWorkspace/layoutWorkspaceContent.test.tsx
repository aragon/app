import { QueryClient } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import * as NextNavigation from 'next/navigation';
import type { ReactNode } from 'react';
import { useWorkspaceList } from '@/modules/workspace/api/workspaceService';
import type { IWorkspaceGateProps } from '@/modules/workspace/components/workspaceGate';
import workspaceDemoFixture from '@/modules/workspace/fixtures/workspaceDemo.fixture.json';
import * as useWorkspaceUrlParamsModule from '@/modules/workspace/hooks/useWorkspaceUrlParams';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { generateDialogContext, ReactQueryWrapper } from '@/shared/testUtils';
import { analyticsUtils } from '@/shared/utils/analyticsUtils';
import { LayoutWorkspaceContent } from './layoutWorkspaceContent';

jest.mock('../../supportChat', () => ({
    SupportChatLauncher: () => null,
}));

jest.mock('../../navigations/navigationWorkspace', () => ({
    NavigationWorkspace: () => <div data-testid="navigation-workspace-mock" />,
}));

jest.mock('@/modules/workspace/components/workspaceGate', () => ({
    WorkspaceGate: (props: IWorkspaceGateProps) => (
        <div data-testid="workspace-gate-mock">{props.children}</div>
    ),
}));

jest.mock(
    '@/modules/workspace/components/workspaceExternalAccountBanner',
    () => ({
        WorkspaceExternalAccountBanner: () => null,
    }),
);

// Reads the workspace list like the address book does, from above the layout.
const WorkspaceListObserver: React.FC = () => {
    const { data, status } = useWorkspaceList();

    return (
        <ul aria-busy={status === 'pending'} aria-label="Workspaces">
            {data?.map(({ id, name }) => (
                <li key={id}>{name}</li>
            ))}
        </ul>
    );
};

describe('<LayoutWorkspaceContent /> component', () => {
    const useSearchParamsSpy = jest.spyOn(NextNavigation, 'useSearchParams');
    const useWorkspaceUrlParamsSpy = jest.spyOn(
        useWorkspaceUrlParamsModule,
        'useWorkspaceUrlParams',
    );
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');

    beforeEach(() => {
        useSearchParamsSpy.mockReturnValue(
            new URLSearchParams('ws=aragon-demo') as unknown as ReturnType<
                typeof NextNavigation.useSearchParams
            >,
        );
        useWorkspaceUrlParamsSpy.mockReturnValue({
            ws: 'aragon-demo',
            workspaceId: 'aragon-demo',
            isPathWorkspace: false,
        });
        useDialogContextSpy.mockReturnValue(generateDialogContext());
    });

    afterEach(() => {
        useSearchParamsSpy.mockReset();
        useWorkspaceUrlParamsSpy.mockReset();
        useDialogContextSpy.mockReset();
        sessionStorage.clear();
        localStorage.clear();
    });

    it('updates a workspace list read before the demo registry is installed', async () => {
        const queryClient = new QueryClient();
        const renderTree = (children?: ReactNode) => (
            <ReactQueryWrapper client={queryClient}>
                <WorkspaceListObserver />
                {children}
            </ReactQueryWrapper>
        );

        const { rerender } = render(renderTree());
        const list = screen.getByRole('list', { name: 'Workspaces' });
        await waitFor(() => expect(list).toHaveAttribute('aria-busy', 'false'));
        expect(within(list).queryAllByRole('listitem')).toHaveLength(0);

        rerender(renderTree(<LayoutWorkspaceContent />));

        const names = Object.values(workspaceDemoFixture).map(
            ({ name }) => name,
        );
        await waitFor(() =>
            expect(
                within(list)
                    .queryAllByRole('listitem')
                    .map((item) => item.textContent),
            ).toEqual(names),
        );
    });

    it('holds the events of the events store until the gate of the demo mounts, and sends them when left before', async () => {
        const holdSpy = jest.spyOn(analyticsUtils, 'holdStoreEvents');
        const releaseSpy = jest.spyOn(analyticsUtils, 'releaseStoreEvents');

        const { unmount } = render(
            <ReactQueryWrapper>
                <LayoutWorkspaceContent />
            </ReactQueryWrapper>,
        );

        expect(holdSpy).toHaveBeenCalledTimes(1);
        expect(screen.queryByTestId('workspace-gate-mock')).toBeNull();
        expect(
            await screen.findByTestId('workspace-gate-mock'),
        ).toBeInTheDocument();
        expect(releaseSpy).not.toHaveBeenCalled();

        unmount();
        expect(releaseSpy).toHaveBeenCalledTimes(1);

        holdSpy.mockRestore();
        releaseSpy.mockRestore();
    });
});
