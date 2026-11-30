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
    /**
     * Whether the URL names its workspace on the path, i.e. the page is a page of a workspace itself.
     */
    isPathWorkspace: boolean;
}

/**
 * Reads the workspace selection of the current URL, to carry on in links (`workspaceUrlUtils`), and resolves the
 * workspace the page runs in: the one on the path of a workspace page, else `ws`, else the default workspace.
 *
 * `ws` is the workspace the URL names, the one on the path included: a link from a workspace page leads to the
 * other pages of that workspace, so it carries the ID as `ws`. A URL that names none gets none.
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

    const scope = searchParams.get(scopeParam) ?? undefined;
    const urlWorkspaceId =
        pathWorkspaceId ?? searchParams.get(workspaceParam) ?? undefined;

    // Same query as `WorkspaceGate`, leaving Getting started alone. Retrying is pointless as the registry is read from
    // local storage and fails the same way every time.
    const { data: defaultWorkspace } = useDefaultWorkspace(
        {},
        { enabled: urlWorkspaceId == null, retry: false },
    );

    return {
        ws: urlWorkspaceId,
        scope,
        workspaceId: urlWorkspaceId ?? defaultWorkspace?.id,
        isPathWorkspace: pathWorkspaceId != null,
    };
};
