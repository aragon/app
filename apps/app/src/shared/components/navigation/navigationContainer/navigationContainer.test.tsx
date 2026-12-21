import { render, screen } from '@testing-library/react';
import {
    type INavigationContainerProps,
    NavigationContainer,
} from './navigationContainer';

describe('<Navigation.Container /> component', () => {
    const createTestComponent = (
        props?: Partial<INavigationContainerProps>,
    ) => {
        const completeProps: INavigationContainerProps = { ...props };

        return <NavigationContainer {...completeProps} />;
    };

    it('renders the children property', () => {
        const children = 'navigation-children';
        render(createTestComponent({ children }));
        expect(screen.getByText(children)).toBeInTheDocument();
    });

    it('writes its measured height for the elements that stick beneath it, and removes it when it unmounts', () => {
        let onResize: (() => void) | undefined;
        const observe = jest.fn();
        (global.ResizeObserver as jest.Mock).mockImplementationOnce(
            (callback: () => void) => {
                onResize = callback;
                return { observe, disconnect: jest.fn(), unobserve: jest.fn() };
            },
        );
        const heightSpy = jest
            .spyOn(HTMLElement.prototype, 'offsetHeight', 'get')
            .mockReturnValue(72);
        const { style } = document.documentElement;

        const { unmount } = render(createTestComponent());
        expect(observe).toHaveBeenCalled();
        onResize?.();
        expect(style.getPropertyValue('--app-top-bar-height')).toEqual('72px');

        unmount();
        expect(style.getPropertyValue('--app-top-bar-height')).toEqual('');
        heightSpy.mockRestore();
    });
});
