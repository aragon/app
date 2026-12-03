// The `next/navigation` alias points to the client-hooks wrapper, which cannot re-export server functions.
import { notFound, redirect } from 'next/navigation-original';
import { featureFlags } from '@/shared/featureFlags';
import type {
    IPageSearchParams,
    IWorkspaceAccountPageParams,
} from '@/shared/types';
import { workspaceAccountInfoUtils } from '../../utils/workspaceAccountInfoUtils';
import {
    type WorkspaceSection,
    workspaceUrlUtils,
} from '../../utils/workspaceUrlUtils';

export interface IWorkspaceAccountSectionRedirectPageProps {
    /**
     * URL parameters of the page.
     */
    params: Promise<IWorkspaceAccountPageParams>;
    /**
     * Search parameters of the page, of which only `ws` is carried on.
     */
    searchParams: Promise<IPageSearchParams>;
    /**
     * Section to open, the overview when undefined.
     */
    section?: WorkspaceSection;
}

/**
 * `/account/{network}/{address}[/{section}]`: a section of one account, i.e. the section scoped to it,
 * `/{section}?scope={network}-{address}`. Sections live at the root, scoped by the selector, so an account has no
 * section pages of its own; these URLs only redirect, e.g. for a link built from an account.
 *
 * A server page rather than a `next.config` redirect, so that an account that does not exist is a 404 like on every
 * other account page, and a lookup that cannot tell throws. The redirect is temporary (307) and carries an incoming
 * `ws`, adding none.
 */
export const WorkspaceAccountSectionRedirectPage: React.FC<
    IWorkspaceAccountSectionRedirectPageProps
> = async (props) => {
    const { params, searchParams, section = 'overview' } = props;

    if (!(await featureFlags.isEnabled('workspaces'))) {
        notFound();
    }

    const accountParams = await params;

    await workspaceAccountInfoUtils.resolveAccountType(
        workspaceAccountInfoUtils.getAccountId(accountParams),
    );

    const { ws } = workspaceUrlUtils.getUrlParams(await searchParams);

    return redirect(
        workspaceUrlUtils.getSectionUrl(section, {
            ws,
            scope: workspaceUrlUtils.buildScope(accountParams),
        }),
    );
};
