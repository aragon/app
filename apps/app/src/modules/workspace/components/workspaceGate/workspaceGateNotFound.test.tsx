import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { generateDialogContext } from '@/shared/testUtils';
import { WorkspaceDialogId } from '../../constants/workspaceDialogId';
import { WorkspaceGateNotFound } from './workspaceGateNotFound';

describe('<WorkspaceGateNotFound /> component', () => {
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    const openMock = jest.fn();

    beforeEach(() => {
        useDialogContextSpy.mockReturnValue(
            generateDialogContext({ open: openMock }),
        );
    });

    afterEach(() => {
        useDialogContextSpy.mockReset();
        openMock.mockReset();
    });

    const createTestComponent = () => (
        <GukModulesProvider>
            <WorkspaceGateNotFound />
        </GukModulesProvider>
    );

    it('renders the not-found state', () => {
        render(createTestComponent());

        expect(
            screen.getByText(/workspaceGateNotFound\.heading$/),
        ).toBeInTheDocument();
    });

    it('links to the workspaces of the reader', () => {
        render(createTestComponent());

        expect(
            screen.getByRole('link', { name: /action\.open$/ }),
        ).toHaveAttribute('href', '/workspace');
    });

    it('opens the add workspace dialog', async () => {
        render(createTestComponent());

        await userEvent.click(
            screen.getByRole('button', { name: /action\.add$/ }),
        );

        expect(openMock).toHaveBeenCalledWith(WorkspaceDialogId.ADD_WORKSPACE);
    });
});
