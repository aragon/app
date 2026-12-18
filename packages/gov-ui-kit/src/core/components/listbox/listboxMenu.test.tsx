import { autoUpdate, type ComputePositionConfig, computePosition, flip, type SizeOptions } from '@floating-ui/dom';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { type IListboxMenuProps, ListboxMenu } from './listboxMenu';

jest.mock('@floating-ui/dom', () => {
    const actual = jest.requireActual<typeof import('@floating-ui/dom')>('@floating-ui/dom');
    return {
        ...actual,
        flip: jest.fn(actual.flip),
        size: jest.fn(actual.size),
        computePosition: jest.fn(),
        autoUpdate: jest.fn(),
    };
});

describe('<ListboxMenu /> component', () => {
    const computePositionMock = jest.mocked(computePosition);
    const autoUpdateMock = jest.mocked(autoUpdate);

    beforeEach(() => {
        computePositionMock.mockResolvedValue({ x: 0, y: 0, placement: 'bottom-start' } as Awaited<
            ReturnType<typeof computePosition>
        >);
        // Places the menu once, as `autoUpdate` does when it starts.
        autoUpdateMock.mockImplementation((_reference, _floating, update) => {
            update();
            return () => undefined;
        });
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    // Renders the menu and returns the options it was placed with.
    const renderMenu = async (props?: Partial<IListboxMenuProps>) => {
        render(
            <ListboxMenu anchor={document.body} {...props}>
                menu
            </ListboxMenu>,
        );
        // Lets the position resolve.
        await act(() => Promise.resolve());
        return computePositionMock.mock.calls.at(-1)?.[2] as ComputePositionConfig;
    };

    // Runs the `apply` of the size middleware with the given space left below the field.
    const applySize = async (props: Partial<IListboxMenuProps>, availableHeight: number) => {
        const sizeMock = jest.requireMock<{ size: jest.Mock }>('@floating-ui/dom').size;
        await renderMenu(props);
        const options = sizeMock.mock.calls.at(-1)?.[0] as SizeOptions;
        act(() =>
            options.apply?.({
                availableHeight,
                rects: { reference: { width: 320 } },
            } as unknown as Parameters<NonNullable<SizeOptions['apply']>>[0]),
        );
        const style = screen.getByText('menu').style;
        cleanup();
        return style;
    };

    it('flips above the field only with canFlip', async () => {
        await renderMenu();
        expect(flip).not.toHaveBeenCalled();

        await renderMenu({ canFlip: true });
        expect(flip).toHaveBeenCalled();
    });

    it('is as wide as the field', async () => {
        expect((await applySize({}, 300)).width).toBe('320px');
    });

    it('fits the space left below the field with minHeight, never shorter than it', async () => {
        expect((await applySize({ minHeight: 128 }, 300)).maxHeight).toBe('300px');
        expect((await applySize({ minHeight: 128 }, 20)).maxHeight).toBe('128px');
    });

    it('keeps its own height without minHeight', async () => {
        expect((await applySize({}, 300)).maxHeight).toBe('');
    });

    it('reports where it opens on each mount, after a menu that was above the field', async () => {
        const onPlacementChange = jest.fn();
        computePositionMock.mockResolvedValue({ x: 0, y: 0, placement: 'top-start' } as Awaited<
            ReturnType<typeof computePosition>
        >);
        await renderMenu({ canFlip: true, onPlacementChange });
        cleanup();

        computePositionMock.mockResolvedValue({ x: 0, y: 0, placement: 'bottom-start' } as Awaited<
            ReturnType<typeof computePosition>
        >);
        await renderMenu({ canFlip: true, onPlacementChange });
        expect(onPlacementChange).toHaveBeenLastCalledWith('bottom');
    });

    it('reports a move above the field', async () => {
        const onPlacementChange = jest.fn();
        computePositionMock.mockResolvedValue({ x: 0, y: 0, placement: 'top-start' } as Awaited<
            ReturnType<typeof computePosition>
        >);
        await renderMenu({ canFlip: true, onPlacementChange });
        expect(onPlacementChange).toHaveBeenCalledWith('top');
    });

    it('keeps the focus in the field on a press outside the items, and lets an item decide', () => {
        render(
            <ListboxMenu anchor={document.body}>
                <p>header</p>
                <div aria-selected={false} role="option" tabIndex={-1}>
                    item
                </div>
            </ListboxMenu>,
        );
        expect(fireEvent.mouseDown(screen.getByText('header'))).toBe(false);
        expect(fireEvent.mouseDown(screen.getByRole('option'))).toBe(true);
    });

    it('mounts in the dialog around its field, else in the body', () => {
        const dialog = document.createElement('div');
        dialog.setAttribute('role', 'dialog');
        const anchor = document.createElement('div');
        dialog.appendChild(anchor);
        document.body.appendChild(dialog);

        render(<ListboxMenu anchor={anchor}>in dialog</ListboxMenu>);
        expect(dialog).toContainElement(screen.getByText('in dialog'));
        dialog.remove();
    });
});
