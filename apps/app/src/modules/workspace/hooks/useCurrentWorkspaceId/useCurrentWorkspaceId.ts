'use client';

import { createContext, useContext } from 'react';

/**
 * ID of the workspace the pages below `WorkspaceGate` run in, provided once the gate has resolved and loaded it.
 */
export const CurrentWorkspaceIdContext = createContext<string | null>(null);

/**
 * ID of the workspace the page runs in. The workspace is resolved on the client (the path of a workspace page, `ws`,
 * or the default workspace of the local-storage registry), so server pages cannot pass it down: `WorkspaceGate`
 * provides it to the pages it renders, once the workspace has loaded.
 * @returns The ID of the current workspace.
 */
export const useCurrentWorkspaceId = (): string => {
    const workspaceId = useContext(CurrentWorkspaceIdContext);

    if (workspaceId == null) {
        throw new Error(
            'useCurrentWorkspaceId: must be used under WorkspaceGate.',
        );
    }

    return workspaceId;
};
