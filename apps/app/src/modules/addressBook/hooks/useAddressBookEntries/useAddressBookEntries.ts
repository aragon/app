'use client';

import { useParams } from 'next/navigation';
import { useMemo } from 'react';
import { useWorkspaceList } from '@/modules/workspace/api/workspaceService';
import type { IWorkspacePageParams } from '@/shared/types';
import { addressBookUtils } from '../../utils/addressBookUtils';
import { useDaoNames } from '../useDaoNames';

/**
 * The entries the kit reads to name addresses, built from the workspace list of the route's registry and the names
 * of the DAOs the app has loaded, and the current workspace, where a new name is saved. Computed once and reused
 * until one of them changes.
 */
export const useAddressBookEntries = () => {
    // Null outside the App Router, e.g. in tests that do not mock the route.
    const workspaceId = useParams<Partial<IWorkspacePageParams>>()?.workspaceId;
    const { data: workspaces } = useWorkspaceList();
    const workspace = addressBookUtils.getCurrentWorkspace(
        workspaces ?? [],
        workspaceId,
    );
    const daoNames = useDaoNames(workspaces, workspaceId);

    return useMemo(
        () => ({
            entries: addressBookUtils.buildEntries(
                workspaces ?? [],
                workspaceId,
                daoNames,
            ),
            workspace,
        }),
        [workspaces, workspaceId, workspace, daoNames],
    );
};
