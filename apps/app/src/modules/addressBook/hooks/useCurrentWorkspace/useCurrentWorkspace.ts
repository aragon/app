'use client';

import { useParams, useSearchParams } from 'next/navigation';
import { useWorkspaceList } from '@/modules/workspace/api/workspaceService';
import { workspaceParam } from '@/modules/workspace/utils/workspaceUrlUtils';
import type { IWorkspacePageParams } from '@/shared/types';
import { addressBookUtils } from '../../utils/addressBookUtils';

/**
 * ID of the workspace the URL names: the path of a workspace page, else `ws`. Undefined when the URL names none, so
 * the page runs in the default workspace. Read from the URL, not from `useWorkspaceUrlParams`, which creates the
 * default workspace when there is none: the address book is read on every page.
 */
export const useUrlWorkspaceId = (): string | undefined => {
    // Both are null outside the App Router, e.g. in tests that do not mock the route.
    const pathWorkspaceId =
        useParams<Partial<IWorkspacePageParams>>()?.workspaceId;
    const searchParams = useSearchParams();

    return pathWorkspaceId ?? searchParams?.get(workspaceParam) ?? undefined;
};

/**
 * The workspace whose names are yours: the one the URL names, else the default workspace. Read its details of an
 * address with `workspaceAliasUtils.find`.
 */
export const useCurrentWorkspace = () => {
    const workspaceId = useUrlWorkspaceId();
    const { data: workspaces } = useWorkspaceList();

    return addressBookUtils.getCurrentWorkspace(workspaces ?? [], workspaceId);
};
