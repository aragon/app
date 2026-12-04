import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as NextNavigation from 'next/navigation';
import { roleFlagUtils } from '../../utils/roleFlagUtils';
import { roleInspectorUtils } from '../../utils/roleInspectorUtils';
import { RoleInspector } from './roleInspector';

describe('<RoleInspector /> component', () => {
    const usePathnameSpy = jest.spyOn(NextNavigation, 'usePathname');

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

    beforeEach(() => {
        usePathnameSpy.mockReturnValue(window.location.pathname);
    });

    afterEach(() => {
        roleFlagUtils.clearFlags();
        usePathnameSpy.mockReset();
    });

    const saveFlag = () => {
        roleFlagUtils.addFlag({
            ...roleInspectorUtils.createFlag({
                element: screen.getByRole('button', { name: 'Vote' }),
                roles: roleInspectorUtils.parseClassList([]),
                intendedRoles: { text: 'supporting' },
                note: 'Too large',
            }),
            id: 'flag-1',
        });
    };

    it('labels the hovered element with its roles, and not the debug panel', () => {
        renderPage();

        fireEvent.pointerMove(screen.getByText('Debug panel'));
        expect(
            screen.queryByRole('region', { name: 'Roles' }),
        ).not.toBeInTheDocument();

        fireEvent.pointerMove(screen.getByRole('button', { name: 'Vote' }));
        expect(
            screen.getByRole('region', { name: 'Roles' }),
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
            screen.queryByRole('form', { name: 'Flag this element' }),
        ).not.toBeInTheDocument();
    });

    it('opens the flag form on Alt + click instead of clicking, and saves the flag', async () => {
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
            screen.queryByRole('form', { name: 'Flag this element' }),
        ).not.toBeInTheDocument();
    });

    it('opens the flag form from the label', async () => {
        renderPage();

        fireEvent.pointerMove(screen.getByRole('button', { name: 'Vote' }));
        await userEvent.click(screen.getByRole('button', { name: 'Flag' }));

        expect(
            screen.getByRole('form', { name: 'Flag this element' }),
        ).toBeInTheDocument();
    });

    it('marks the flagged elements of the page', () => {
        render(
            <button className="type-body" type="button">
                Vote
            </button>,
        );
        saveFlag();
        render(<RoleInspector />);

        expect(screen.getByText('Flagged')).toBeInTheDocument();
    });

    it('does not mark flags of another page', () => {
        render(
            <button className="type-body" type="button">
                Vote
            </button>,
        );
        saveFlag();
        usePathnameSpy.mockReturnValue('/another-page');
        render(<RoleInspector />);

        expect(screen.queryByText('Flagged')).not.toBeInTheDocument();
    });

    it('shows the flag of a hovered flagged element, edits it and removes it', async () => {
        renderPage();
        act(() => saveFlag());

        fireEvent.pointerMove(screen.getByRole('button', { name: 'Vote' }));
        expect(
            screen.getByText('Text should be supporting'),
        ).toBeInTheDocument();

        await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
        await userEvent.clear(screen.getByLabelText('Note'));
        await userEvent.type(screen.getByLabelText('Note'), 'Smaller');
        await userEvent.click(
            screen.getByRole('button', { name: 'Save flag' }),
        );

        expect(roleFlagUtils.getFlags()).toEqual([
            expect.objectContaining({
                id: 'flag-1',
                intendedRoles: { text: 'supporting' },
                note: 'Smaller',
            }),
        ]);

        fireEvent.pointerMove(screen.getByRole('button', { name: 'Vote' }));
        await userEvent.click(screen.getByRole('button', { name: 'Remove' }));

        expect(roleFlagUtils.getFlags()).toEqual([]);
        expect(screen.queryByText('Flagged')).not.toBeInTheDocument();
    });
});
