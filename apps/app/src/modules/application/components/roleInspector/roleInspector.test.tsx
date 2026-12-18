import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as NextNavigation from 'next/navigation';
import { roleFlagUtils } from '../../utils/roleFlagUtils';
import { roleInspectorUtils } from '../../utils/roleInspectorUtils';
import { RoleInspector } from './roleInspector';

describe('<RoleInspector /> component', () => {
    const usePathnameSpy = jest.spyOn(NextNavigation, 'usePathname');

    // jsdom lays nothing out: give every element on the page a box, and those set here their own.
    const emptyBox = { top: 0, left: 0, width: 0, height: 0 };
    const boxes = new Map<Element, typeof emptyBox>();
    const getBoundingClientRectSpy = jest
        .spyOn(Element.prototype, 'getBoundingClientRect')
        .mockImplementation(function (this: Element) {
            const box =
                boxes.get(this) ??
                (this.isConnected
                    ? { top: 10, left: 10, width: 100, height: 20 }
                    : emptyBox);

            return { ...box, bottom: box.top + box.height } as DOMRect;
        });

    const nextFrame = () => act(() => jest.advanceTimersByTime(20));

    const getLabelTop = () =>
        screen.getByRole('region', { name: 'Roles' }).style.top;

    const page = (onClick = jest.fn(), withButton = true) => (
        <>
            {withButton && (
                <button
                    className="bg-surface-secondary type-body--unstepped"
                    onClick={onClick}
                    type="button"
                >
                    Vote
                </button>
            )}
            <div data-debug-panel="">
                <span>Debug panel</span>
            </div>
            <RoleInspector />
        </>
    );

    const renderPage = (onClick = jest.fn()) => render(page(onClick));

    beforeEach(() => {
        usePathnameSpy.mockReturnValue(window.location.pathname);
    });

    afterEach(() => {
        roleFlagUtils.clearFlags();
        usePathnameSpy.mockReset();
        boxes.clear();
        jest.useRealTimers();
    });

    afterAll(() => {
        getBoundingClientRectSpy.mockRestore();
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

    it('follows the hovered element when the layout shifts without a scroll', () => {
        jest.useFakeTimers();
        renderPage();
        const button = screen.getByRole('button', { name: 'Vote' });

        // Too close to the top for the label above it: it sits below, on the element's bottom edge.
        fireEvent.pointerMove(button);
        expect(getLabelTop()).toBe('30px');

        // Room above now: on the element's top edge.
        boxes.set(button, { top: 300, left: 10, width: 100, height: 20 });
        nextFrame();

        expect(getLabelTop()).toBe('300px');
    });

    it('does not mark a flagged element that is hidden', () => {
        jest.useFakeTimers();
        renderPage();
        act(() => saveFlag());
        expect(screen.getByText('Flagged')).toBeInTheDocument();

        boxes.set(screen.getByRole('button', { name: 'Vote' }), emptyBox);
        nextFrame();

        expect(screen.queryByText('Flagged')).not.toBeInTheDocument();
    });

    it('removes the label when the hovered element leaves the page', () => {
        jest.useFakeTimers();
        const { rerender } = renderPage();

        fireEvent.pointerMove(screen.getByRole('button', { name: 'Vote' }));
        rerender(page(jest.fn(), false));
        nextFrame();

        expect(
            screen.queryByRole('region', { name: 'Roles' }),
        ).not.toBeInTheDocument();
    });

    it('updates the roles when the hovered element changes its classes', () => {
        jest.useFakeTimers();
        renderPage();
        const button = screen.getByRole('button', { name: 'Vote' });

        fireEvent.pointerMove(button);
        expect(
            screen.getByText('background: bg-surface-secondary'),
        ).toBeInTheDocument();

        button.classList.replace('bg-surface-secondary', 'bg-surface-primary');
        nextFrame();

        expect(
            screen.getByText('background: bg-surface-primary'),
        ).toBeInTheDocument();
    });

    it('keeps the flag form open when its element leaves the page', () => {
        jest.useFakeTimers();
        const { rerender } = renderPage();

        fireEvent.click(screen.getByRole('button', { name: 'Vote' }), {
            altKey: true,
        });
        rerender(page(jest.fn(), false));
        nextFrame();

        expect(
            screen.getByRole('form', { name: 'Flag this element' }),
        ).toBeInTheDocument();
    });
});
