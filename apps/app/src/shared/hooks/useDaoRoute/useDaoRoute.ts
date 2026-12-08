'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { createContext, useContext, useMemo } from 'react';
import { type DaoRoute, readDaoRoute } from './daoRoute';

/**
 * Route a dialog was opened on, provided by `DialogRoot` to the dialog it renders. Null outside a dialog.
 */
export const DaoRouteContext = createContext<DaoRoute | null>(null);

/**
 * Route the links of a component are built for: inside a dialog, the route the dialog was opened on; anywhere else,
 * the route of the current URL. The URL route keeps its identity until the URL changes, so it can be a dependency.
 * @returns The route.
 */
export const useDaoRoute = (): DaoRoute => {
    const contextRoute = useContext(DaoRouteContext);
    const pathname = usePathname();
    const searchParams = useSearchParams();

    const path = pathname ?? globalThis.location?.pathname;
    const search =
        searchParams?.toString() ?? globalThis.location?.search ?? '';

    const urlRoute = useMemo(
        () =>
            path == null
                ? undefined
                : readDaoRoute(path, new URLSearchParams(search)),
        [path, search],
    );

    const route = contextRoute ?? urlRoute;

    if (route == null) {
        throw new Error(
            'A DAO route requires a route provider or the current pathname.',
        );
    }

    return route;
};
