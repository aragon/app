import { notFound } from 'next/navigation-server';
import type { ReactNode } from 'react';
import { workspaceAccountInfoUtils } from '../../utils/workspaceAccountInfoUtils';
import {
    type WorkspaceAccountSection,
    type WorkspaceAccountSubsection,
    workspaceUtils,
} from '../../utils/workspaceUtils';

export interface IWorkspaceSectionGuardProps {
    /**
     * ID of the account on the path, `{network}-{address}`.
     */
    accountId: string;
    /**
     * Section of the route, e.g. `permissions`.
     */
    section: WorkspaceAccountSection;
    /**
     * Route under the section, e.g. `execute` for `create/execute`.
     */
    subsection?: WorkspaceAccountSubsection;
    /**
     * Rendered when the account type has the section (and the subsection).
     */
    children?: ReactNode;
}

/**
 * 404s an account page or a wizard the account type does not have: a Safe on permissions or on a proposal, a DAO on
 * `create/transaction`. Reads `workspaceUtils.isSectionServed`, like the navigation and the account selector. The
 * account is a required path param, so there is no other page to fall back to; a section page with a scope its type
 * lacks redirects instead (`workspaceAccountInfoUtils.resolveSectionScope`).
 *
 * Under the account layout it wraps the page, as a layout does not see its child segment, and reuses the layout's
 * cached lookup. A wizard has no account layout, so its layout renders the guard, and the guard's lookup is the
 * existence check: a 404 for an unknown account, a throw when the lookup cannot tell.
 */
export const WorkspaceSectionGuard: React.FC<
    IWorkspaceSectionGuardProps
> = async (props) => {
    const { accountId, section, subsection, children } = props;

    const accountType =
        await workspaceAccountInfoUtils.resolveAccountType(accountId);

    if (
        !workspaceUtils.isSectionServed(section, {
            isAllAccounts: false,
            accountType,
            subsection,
        })
    ) {
        notFound();
    }

    return children;
};
