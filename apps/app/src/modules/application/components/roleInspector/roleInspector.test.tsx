import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { roleFlagUtils } from '../../utils/roleFlagUtils';
import { RoleInspector } from './roleInspector';

describe('<RoleInspector /> component', () => {
    const renderPage = (onClick = jest.fn()) =>
        render(
            <>
                <button
                    className="bg-surface-secondary type-body--unstepped"
                    onClick={onClick}
                    type="button"
                >
                    Vote
                </button>
                <div data-debug-panel="">
                    <span>Debug panel</span>
                </div>
                <RoleInspector />
            </>,
        );

    afterEach(() => {
        roleFlagUtils.clearFlags();
    });

    it('labels the hovered element with its roles, and not the debug panel', () => {
        renderPage();

        fireEvent.pointerMove(screen.getByText('Debug panel'));
        expect(
            screen.queryByRole('region', { name: 'Element roles' }),
        ).not.toBeInTheDocument();

        fireEvent.pointerMove(screen.getByRole('button', { name: 'Vote' }));
        expect(
            screen.getByRole('region', { name: 'Element roles' }),
        ).toBeInTheDocument();
        expect(
            screen.getByText('type: body (exception: unstepped)'),
        ).toBeInTheDocument();
    });

    it('leaves normal clicks alone', async () => {
        const onClick = jest.fn();
        renderPage(onClick);

        await userEvent.click(screen.getByRole('button', { name: 'Vote' }));

        expect(onClick).toHaveBeenCalled();
        expect(
            screen.queryByRole('form', { name: 'Flag element' }),
        ).not.toBeInTheDocument();
    });

    it('opens the flag form on Option + click instead of clicking, and saves the flag', async () => {
        const onClick = jest.fn();
        renderPage(onClick);

        fireEvent.click(screen.getByRole('button', { name: 'Vote' }), {
            altKey: true,
        });

        expect(onClick).not.toHaveBeenCalled();
        await userEvent.selectOptions(
            screen.getByLabelText('Text should be'),
            'supporting',
        );
        await userEvent.click(
            screen.getByRole('button', { name: 'Save flag' }),
        );

        expect(roleFlagUtils.getFlags()).toEqual([
            expect.objectContaining({
                text: 'Vote',
                currentRoles: expect.objectContaining({
                    text: ['type: body (exception: unstepped)'],
                }),
                intendedRoles: { text: 'supporting' },
            }),
        ]);
        expect(
            screen.queryByRole('form', { name: 'Flag element' }),
        ).not.toBeInTheDocument();
    });

    it('opens the flag form from the label', async () => {
        renderPage();

        fireEvent.pointerMove(screen.getByRole('button', { name: 'Vote' }));
        await userEvent.click(screen.getByRole('button', { name: 'Flag' }));

        expect(
            screen.getByRole('form', { name: 'Flag element' }),
        ).toBeInTheDocument();
    });
});
