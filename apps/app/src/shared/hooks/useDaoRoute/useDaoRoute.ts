'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { createContext, useContext } from 'react';
import { type DaoRoute, readDaoRoute } from './daoRoute';

export const DaoRouteContext = createContext<DaoRoute | null>(null);

/** Dialogs inherit their opening route. Other consumers can resolve their current App Router URL. */
export const useDaoRoute = (): DaoRoute => {
    const route = useContext(DaoRouteContext);
    const pathname = usePathname();
    const search = useSearchParams();
    if (route != null) {
        return route;
    }
    const path = pathname ?? globalThis.location?.pathname;
    if (path == null) {
        throw new Error(
            'A DAO route requires a route provider or the current pathname.',
        );
    }
    return readDaoRoute(
        path,
        search ?? new URLSearchParams(globalThis.location?.search),
    );
};
