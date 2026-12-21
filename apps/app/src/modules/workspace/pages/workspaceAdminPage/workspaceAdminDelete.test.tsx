import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { generateDialogContext } from '@/shared/testUtils';
import type { IWorkspace } from '../../api/workspaceService';
import { WorkspaceDialogId } from '../../constants/workspaceDialogId';
import { WorkspaceAdminDelete } from './workspaceAdminDelete';

describe('<WorkspaceAdminDelete /> component', () => {
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    const openSpy = jest.fn();

    const workspace: IWorkspace = {
        id: 'ws-1',
        name: 'Meridian',
        description: '',
        avatar: null,
        links: [],
        accounts: [],
        targets: [],
    };

    beforeEach(() => {
        useDialogContextSpy.mockReturnValue(
            generateDialogContext({ open: openSpy }),
        );
    });

    afterEach(() => {
        useDialogContextSpy.mockReset();
        openSpy.mockClear();
    });

    const createTestComponent = (value: IWorkspace = workspace) => (
        <GukModulesProvider>
            <WorkspaceAdminDelete workspace={value} />
        </GukModulesProvider>
    );

    it('opens the export offer of the workspace', async () => {
        render(createTestComponent());

        await userEvent.click(
            screen.getByRole('button', {
                name: 'app.workspace.workspaceAdminPage.delete.action',
            }),
        );

        expect(openSpy).toHaveBeenCalledWith(WorkspaceDialogId.DELETE_EXPORT, {
            params: { workspaceId: 'ws-1', workspaceName: 'Meridian' },
        });
    });

    it('renders nothing for a demo workspace', () => {
        const { container } = render(
            createTestComponent({ ...workspace, id: 'aragon-demo' }),
        );

        expect(container).toBeEmptyDOMElement();
    });
});
