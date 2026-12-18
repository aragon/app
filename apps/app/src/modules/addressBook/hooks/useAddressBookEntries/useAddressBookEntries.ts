'use client';

import { usePathname } from 'next/navigation';
import { useMemo } from 'react';
import {
    type IWorkspace,
    useWorkspaceList,
} from '@/modules/workspace/api/workspaceService';
import { workspaceUrlUtils } from '@/modules/workspace/utils/workspaceUrlUtils';
import { addressBookUtils } from '../../utils/addressBookUtils';
import { useUrlWorkspaceId } from '../useCurrentWorkspace';
import { useDaoNames } from '../useDaoNames';

// One empty list, so a failed load does not change the entries on every render.
const noWorkspaces: IWorkspace[] = [];

/**
 * The entries the kit reads to name addresses, built from the workspace list of the URL's registry and the names
 * of the DAOs the app has loaded. Also returns the current workspace, whose names are yours, and the workspace of the
 * page, where a new name is saved, and the groups an address field offers to pick from: the one the URL names, only if it is stored; with none named, the default one on a
 * section or account page; else none. Computed once and reused until one of them changes.
 */
export const useAddressBookEntries = () => {
    const urlWorkspaceId = useUrlWorkspaceId();
    // Null outside the App Router, e.g. in tests that do not mock the route.
    const pathname = usePathname() ?? '';
    const { data: workspaces, isError } = useWorkspaceList();

    const workspace = addressBookUtils.getCurrentWorkspace(
        workspaces ?? [],
        urlWorkspaceId,
    );
    // A workspace the URL names but the registry does not hold gets no fallback: nothing is saved to another one.
    const isPageWorkspace =
        urlWorkspaceId != null
            ? workspace?.id === urlWorkspaceId
            : workspaceUrlUtils.getPathSection(pathname) != null;
    const pageWorkspaceId = isPageWorkspace ? workspace?.id : undefined;
    // A list that failed to load is an empty one, so the DAO names still come.
    const daoNames = useDaoNames(
        workspaces ?? (isError ? noWorkspaces : undefined),
        pageWorkspaceId,
    );

    return useMemo(
        () => ({
            entries: addressBookUtils.buildEntries(
                workspaces ?? [],
                urlWorkspaceId,
                daoNames,
            ),
            // The groups an address field offers to pick from, read from the same list as the names.
            pickerGroups: addressBookUtils.buildPickerGroups(
                workspaces ?? [],
                urlWorkspaceId,
            ),
            workspace,
            pageWorkspaceId,
        }),
        [workspaces, urlWorkspaceId, workspace, pageWorkspaceId, daoNames],
    );
};
