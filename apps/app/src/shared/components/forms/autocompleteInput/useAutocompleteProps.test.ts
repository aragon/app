import { flip, type SizeOptions, size } from '@floating-ui/react';
import { renderHook } from '@testing-library/react';
import {
    type IUseAutocompletePropsParams,
    useAutocompleteProps,
} from './useAutocompleteProps';

jest.mock('@floating-ui/react', () => {
    const actual =
        jest.requireActual<typeof import('@floating-ui/react')>(
            '@floating-ui/react',
        );
    return {
        ...actual,
        flip: jest.fn(actual.flip),
        size: jest.fn(actual.size),
    };
});

describe('useAutocompleteProps hook', () => {
    const generateParams = (
        params?: Partial<IUseAutocompletePropsParams>,
    ): IUseAutocompletePropsParams => ({
        onOpenChange: jest.fn(),
        activeIndex: null,
        setActiveIndex: jest.fn(),
        ...params,
    });

    it('returns correct props for autocomplete input component', () => {
        const { result } = renderHook(() =>
            useAutocompleteProps(generateParams()),
        );
        expect(result.current.inputProps).toEqual(
            expect.objectContaining({
                role: 'combobox',
                onKeyDown: expect.any(Function) as unknown,
                onFocus: expect.any(Function) as unknown,
                onClick: expect.any(Function) as unknown,
            }),
        );
    });

    it('returns correct props for autocomplete floating menu', () => {
        const { result } = renderHook(() =>
            useAutocompleteProps(generateParams()),
        );
        expect(result.current.floatingMenuProps).toEqual(
            expect.objectContaining({
                role: 'listbox',
                onKeyDown: expect.any(Function) as unknown,
                onPointerMove: expect.any(Function) as unknown,
            }),
        );
    });

    it('returns floating menu context', () => {
        const { result } = renderHook(() =>
            useAutocompleteProps(generateParams()),
        );
        expect(result.current.context.placement).toEqual('bottom');
        expect(result.current.context.refs).toBeDefined();
        expect(result.current.context.open).toBeFalsy();
    });

    it('flips the menu above the input when there is no room below, unless keepMenuBelow is set', () => {
        const flipMock = jest.mocked(flip);

        flipMock.mockClear();
        renderHook(() => useAutocompleteProps(generateParams()));
        expect(flipMock).toHaveBeenCalled();

        flipMock.mockClear();
        renderHook(() =>
            useAutocompleteProps(generateParams({ keepMenuBelow: true })),
        );
        expect(flipMock).not.toHaveBeenCalled();
    });

    describe('menu size', () => {
        // Runs the `apply` of the size middleware the hook sets up, with the given space left below the input.
        const applySize = (keepMenuBelow: boolean, availableHeight: number) => {
            const sizeMock = jest.mocked(size);
            sizeMock.mockClear();
            renderHook(() =>
                useAutocompleteProps(generateParams({ keepMenuBelow })),
            );
            const options = sizeMock.mock.calls.at(-1)?.[0] as SizeOptions;
            const wrapper = document.createElement('div');
            const reference = document.createElement('input');
            wrapper.appendChild(reference);
            const floating = document.createElement('div');
            options.apply?.({
                availableHeight,
                elements: { reference, floating },
            } as unknown as Parameters<NonNullable<SizeOptions['apply']>>[0]);
            return floating.style.maxHeight;
        };

        it('fits a menu kept below its input to the space left, with a floor', () => {
            expect(applySize(true, 300)).toBe('300px');
            expect(applySize(true, 20)).toBe('128px');
        });

        it('leaves the height of a menu that can flip alone', () => {
            expect(applySize(false, 300)).toBe('');
        });
    });

    it('returns a function to build the item-menu props', () => {
        const { result } = renderHook(() =>
            useAutocompleteProps(generateParams()),
        );
        const itemProps = result.current.getMenuItemProps(0, {});
        expect(itemProps).toEqual(
            expect.objectContaining({
                onFocus: expect.any(Function) as unknown,
                onClick: expect.any(Function) as unknown,
            }),
        );
    });
});
