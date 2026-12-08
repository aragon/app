'use client';

import {
    createContext,
    type ReactNode,
    useCallback,
    useContext,
    useMemo,
    useState,
} from 'react';
import { DaoRouteContext } from '@/shared/hooks/useDaoRoute';
import { readDaoRoute } from '@/shared/hooks/useDaoRoute/daoRoute';
import type {
    DialogComponentProps,
    IDialogContext,
    IDialogLocation,
    IDialogLocationOptions,
} from './dialogProvider.api';

export interface IDialogProviderProps {
    /**
     * Children of the provider.
     */
    children?: ReactNode;
}

export const DialogContext = createContext<IDialogContext | null>(null);

export const DialogProvider: React.FC<IDialogProviderProps> = (props) => {
    const { children } = props;

    const [locations, setLocations] = useState<IDialogLocation[]>([]);

    const updateOptions = useCallback(
        (options?: Partial<IDialogLocationOptions>) => {
            setLocations((currentLocations) => {
                if (currentLocations.length === 0) {
                    return currentLocations;
                }

                const updatedLocations = [...currentLocations];
                const lastIndex = updatedLocations.length - 1;
                updatedLocations[lastIndex] = {
                    ...updatedLocations[lastIndex],
                    ...options,
                };

                return updatedLocations;
            });
        },
        [],
    );

    const open = useCallback(
        <TParams extends DialogComponentProps = DialogComponentProps>(
            id: string,
            options?: IDialogLocationOptions<TParams>,
        ) => {
            const { stack = false, ...restOptions } = options ?? {};

            // Captured now rather than read later, so the links of the dialog keep the route it was opened on.
            const route =
                restOptions.route ??
                readDaoRoute(
                    window.location.pathname,
                    new URLSearchParams(window.location.search),
                );
            const location = { ...restOptions, id, route };
            setLocations((currentLocations) =>
                stack ? [...currentLocations, location] : [location],
            );
        },
        [],
    );

    const close = useCallback((id?: string) => {
        setLocations((currentLocations) => {
            if (currentLocations.length === 0) {
                return currentLocations;
            }

            // If no ID provided, close all dialogs (backward compatibility)
            if (id == null) {
                return [];
            }

            // If ID provided, close that specific dialog
            return currentLocations.filter((location) => location.id !== id);
        });
    }, []);

    const contextValues = useMemo(
        () => ({ open, close, locations, updateOptions }),
        [open, close, updateOptions, locations],
    );

    return (
        <DialogContext.Provider value={contextValues}>
            {children}
        </DialogContext.Provider>
    );
};

export const useDialogContext = (): IDialogContext => {
    const values = useContext(DialogContext);

    // Inside a dialog, the route it was opened on: a dialog it opens in turn inherits it.
    const route = useContext(DaoRouteContext);
    // Keyed on the provider's stable `open` and the dialog's route, not on `values`, which changes with every stack
    // change: `open` stays as stable as the provider's for the consumers that depend on it.
    const baseOpen = values?.open;
    const open = useCallback(
        (id: string, options?: IDialogLocationOptions) =>
            baseOpen?.(id, {
                ...options,
                // An explicit route wins, e.g. a dialog resumed on the route it was first opened on.
                route: options?.route ?? route ?? undefined,
            }),
        [baseOpen, route],
    );
    const scopedValues = useMemo(
        () =>
            values == null || route == null
                ? values
                : ({ ...values, open } satisfies IDialogContext),
        [values, route, open],
    );

    if (scopedValues == null) {
        throw new Error(
            'useDialogContext: hook must be used inside a DialogContextProvider to work properly.',
        );
    }

    return scopedValues;
};
