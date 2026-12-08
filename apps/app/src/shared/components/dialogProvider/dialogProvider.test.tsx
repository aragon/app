import { act, render, renderHook, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { type DaoRoute, DaoRouteContext } from '@/shared/hooks/useDaoRoute';
import { testLogger } from '@/test/utils';
import {
    DialogProvider,
    type IDialogProviderProps,
    useDialogContext,
} from './dialogProvider';

describe('<DialogProvider /> component', () => {
    const createTestComponent = (props?: Partial<IDialogProviderProps>) => {
        const completeProps: IDialogProviderProps = { ...props };

        return <DialogProvider {...completeProps} />;
    };

    it('renders the children component', () => {
        const children = 'test-children';
        render(createTestComponent({ children }));
        expect(screen.getByText(children)).toBeInTheDocument();
    });

    describe('useDialogContext hook', () => {
        it('throws error when used outside the DialogProvider', () => {
            testLogger.suppressErrors();
            expect(() => renderHook(() => useDialogContext())).toThrow();
        });

        it('returns the dialog context values', () => {
            const { result } = renderHook(() => useDialogContext(), {
                wrapper: createTestComponent,
            });
            expect(result.current.open).toBeDefined();
            expect(result.current.close).toBeDefined();
            expect(result.current.locations).toEqual([]);
        });

        it('updates active location on dialog open and close', () => {
            const newLocation = {
                route: { kind: 'dao' },
                id: 'dialog-id',
                params: { customDialogParams: 'value' },
            };
            const { result } = renderHook(() => useDialogContext(), {
                wrapper: createTestComponent,
            });
            expect(result.current.locations).toEqual([]);

            act(() =>
                result.current.open(newLocation.id, {
                    params: newLocation.params,
                }),
            );
            expect(result.current.locations).toEqual([newLocation]);

            act(() => result.current.close());
            expect(result.current.locations).toEqual([]);
        });

        it('captures the route of the current URL when opening a dialog', () => {
            window.history.pushState({}, '', '/overview?ws=abc&scope=scope-id');
            const { result } = renderHook(() => useDialogContext(), {
                wrapper: createTestComponent,
            });

            act(() => result.current.open('dialog-id'));
            window.history.pushState({}, '', '/');

            expect(result.current.locations[0].route).toEqual({
                kind: 'workspace',
                ws: 'abc',
                scope: 'scope-id',
            });
        });

        it('gives a dialog opened from inside a dialog the route of its parent', () => {
            const parentRoute: DaoRoute = {
                kind: 'workspace',
                ws: 'abc',
                scope: 'scope-id',
            };
            // As `DialogRoot` does for the dialog it renders.
            const wrapper = ({ children }: { children: ReactNode }) => (
                <DialogProvider>
                    <DaoRouteContext.Provider value={parentRoute}>
                        {children}
                    </DaoRouteContext.Provider>
                </DialogProvider>
            );
            const { result } = renderHook(() => useDialogContext(), {
                wrapper,
            });

            act(() => result.current.open('child-dialog-id', { stack: true }));

            expect(result.current.locations[0].route).toEqual(parentRoute);
        });

        it('keeps open stable inside a dialog when the stack changes, as callbacks and steps depend on it', () => {
            const parentRoute: DaoRoute = { kind: 'workspace', ws: 'abc' };
            const wrapper = ({ children }: { children: ReactNode }) => (
                <DialogProvider>
                    <DaoRouteContext.Provider value={parentRoute}>
                        {children}
                    </DaoRouteContext.Provider>
                </DialogProvider>
            );
            const { result } = renderHook(() => useDialogContext(), {
                wrapper,
            });
            const initialOpen = result.current.open;

            act(() => result.current.open('child-dialog-id', { stack: true }));
            act(() =>
                result.current.updateOptions({ disableOutsideClick: true }),
            );

            expect(result.current.locations).toHaveLength(1);
            expect(result.current.open).toBe(initialOpen);
        });

        it('keeps an explicit route over the inherited one, e.g. for a dialog resumed where it was first opened', () => {
            const parentRoute: DaoRoute = { kind: 'workspace', ws: 'abc' };
            const resumedRoute: DaoRoute = { kind: 'workspace', ws: 'other' };
            const wrapper = ({ children }: { children: ReactNode }) => (
                <DialogProvider>
                    <DaoRouteContext.Provider value={parentRoute}>
                        {children}
                    </DaoRouteContext.Provider>
                </DialogProvider>
            );
            const { result } = renderHook(() => useDialogContext(), {
                wrapper,
            });

            act(() =>
                result.current.open('resumed-dialog-id', {
                    route: resumedRoute,
                }),
            );

            expect(result.current.locations[0].route).toEqual(resumedRoute);
        });

        it('overwrites the previous dialog by default', () => {
            const location1 = {
                route: { kind: 'dao' },
                id: 'dialog-id-1',
                params: { customDialogParams: 'value 1' },
            };
            const location2 = {
                route: { kind: 'dao' },
                id: 'dialog-id-2',
                params: { customDialogParams: 'value 2' },
            };
            const { result } = renderHook(() => useDialogContext(), {
                wrapper: createTestComponent,
            });

            act(() =>
                result.current.open(location1.id, { params: location1.params }),
            );
            act(() =>
                result.current.open(location2.id, { params: location2.params }),
            );
            expect(result.current.locations).toEqual([location2]);
        });

        it('supports stacked dialogs (parent-child)', () => {
            const location1 = {
                route: { kind: 'dao' },
                id: 'parent-dialog-id',
                params: { customDialogParams: 'value 1' },
            };
            const location2 = {
                route: { kind: 'dao' },
                id: 'child-dialog-id',
                params: { customDialogParams: 'value 2' },
            };
            const { result } = renderHook(() => useDialogContext(), {
                wrapper: createTestComponent,
            });

            act(() =>
                result.current.open(location1.id, { params: location1.params }),
            );
            act(() =>
                result.current.open(location2.id, {
                    params: location2.params,
                    stack: true,
                }),
            );
            expect(result.current.locations).toEqual([location1, location2]);
        });

        it('closes all dialogs by default', () => {
            const location1 = {
                route: { kind: 'dao' },
                id: 'parent-dialog-id',
                params: { customDialogParams: 'value 1' },
            };
            const location2 = {
                route: { kind: 'dao' },
                id: 'child-dialog-id',
                params: { customDialogParams: 'value 2' },
            };
            const { result } = renderHook(() => useDialogContext(), {
                wrapper: createTestComponent,
            });

            act(() =>
                result.current.open(location1.id, { params: location1.params }),
            );
            act(() =>
                result.current.open(location2.id, {
                    params: location2.params,
                    stack: true,
                }),
            );
            act(() => result.current.close());

            expect(result.current.locations).toEqual([]);
        });

        it('closes only selected dialog if provided with ID', () => {
            const location1 = {
                route: { kind: 'dao' },
                id: 'parent-dialog-id',
                params: { customDialogParams: 'value 1' },
            };
            const location2 = {
                route: { kind: 'dao' },
                id: 'child-dialog-id',
                params: { customDialogParams: 'value 2' },
            };
            const { result } = renderHook(() => useDialogContext(), {
                wrapper: createTestComponent,
            });

            act(() =>
                result.current.open(location1.id, { params: location1.params }),
            );
            act(() =>
                result.current.open(location2.id, {
                    params: location2.params,
                    stack: true,
                }),
            );
            act(() => result.current.close(location2.id));

            expect(result.current.locations).toEqual([location1]);
        });
    });
});
