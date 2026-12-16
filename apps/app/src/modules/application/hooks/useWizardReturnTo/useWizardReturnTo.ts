'use client';

import type { Route } from 'next';
import { usePathname, useSearchParams } from 'next/navigation';

/**
 * Query parameter naming the page a wizard was opened from, so its exit returns there, e.g. the workspace a new one is
 * created from.
 */
export const wizardReturnToParam = 'returnTo';

/**
 * Whether a path is a path inside the app. URL parsing rejects protocol-relative paths and backslashes.
 */
const isAppPath = (path: string | null): path is Route => {
    if (path == null || !path.startsWith('/')) {
        return false;
    }

    return new URL(path, 'https://app.local').origin === 'https://app.local';
};

/**
 * Page the current wizard was opened from (`wizardReturnToParam`), which every exit of the wizard returns to: its close
 * link (`NavigationWizard`) and any guard sending the reader away. Only paths inside the app are honoured.
 * @returns The path to return to, or undefined when the URL names none or names one outside the app.
 */
export const useWizardReturnTo = (): Route | undefined => {
    // Null outside the App Router, e.g. in tests that do not mock the route.
    const returnTo = useSearchParams()?.get(wizardReturnToParam) ?? null;

    return isAppPath(returnTo) ? returnTo : undefined;
};

/**
 * Query to add to the URL of a wizard opened from the current page, so that its exits return there, the query of the
 * page included (`wizardReturnToParam`).
 * @returns The query, e.g. `{ returnTo: '/proposals?scope=…' }`.
 */
export const useWizardReturnToQuery = (): Record<string, string> => {
    const pathname = usePathname();
    const query = useSearchParams()?.toString() ?? '';

    return {
        [wizardReturnToParam]: query !== '' ? `${pathname}?${query}` : pathname,
    };
};
