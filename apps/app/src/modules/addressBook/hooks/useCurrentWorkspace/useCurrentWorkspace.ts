'use client';

import { useParams } from 'next/navigation';
import { useWorkspaceList } from '@/modules/workspace/api/workspaceService';
import type { IWorkspacePageParams } from '@/shared/types';
import { addressBookUtils } from '../../utils/addressBookUtils';

/**
 * The workspace whose names are yours: the route's, else the first by name. Read its details of an address with
 * `workspaceAliasUtils.find`.
 */
export const useCurrentWorkspace = () => {
    // Null outside the App Router, e.g. in tests that do not mock the route.
    const workspaceId = useParams<Partial<IWorkspacePageParams>>()?.workspaceId;
    const { data: workspaces } = useWorkspaceList();

    return addressBookUtils.getCurrentWorkspace(workspaces ?? [], workspaceId);
};
