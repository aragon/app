import { useParams, useSearchParams } from 'next/navigation';
import { useDefaultWorkspace } from '../../api/workspaceService';
import {
    type IWorkspaceUrlParams,
    scopeParam,
    workspaceParam,
} from '../../utils/workspaceUrlUtils';

export interface IUseWorkspaceUrlParamsReturn extends IWorkspaceUrlParams {
    /**
     * ID of the workspace the page runs in, undefined while the default workspace is being read.
     */
    workspaceId?: string;
}

/**
 * Reads the workspace selection of the current URL, to carry on in links (`workspaceUrlUtils`), and resolves the
 * workspace the page runs in: the one on the path of a workspace page, else `ws`, else the default workspace.
 *
 * The default workspace is only read when the URL names none. A demo workspace is named by `ws`, so it never touches
 * the persistent registry, which would drop the demo registry.
 */
export const useWorkspaceUrlParams = (): IUseWorkspaceUrlParamsReturn => {
    const searchParams = useSearchParams();
    // Only the workspace pages, `/workspace/{workspaceId}/…`, have the workspace on the path.
    const { workspaceId: pathWorkspaceId } = useParams<{
        workspaceId?: string;
    }>();

    const ws = searchParams.get(workspaceParam) ?? undefined;
    const scope = searchParams.get(scopeParam) ?? undefined;
    const urlWorkspaceId = pathWorkspaceId ?? ws;

    // Same query as `WorkspaceGate`, leaving Getting started alone. Retrying is pointless as the registry is read from
    // local storage and fails the same way every time.
    const { data: defaultWorkspace } = useDefaultWorkspace(
        {},
        { enabled: urlWorkspaceId == null, retry: false },
    );

    return {
        ws,
        scope,
        workspaceId: urlWorkspaceId ?? defaultWorkspace?.id,
    };
};
