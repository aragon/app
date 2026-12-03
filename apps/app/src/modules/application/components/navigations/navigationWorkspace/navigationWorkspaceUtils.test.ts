import { WorkspaceAccountType } from '@/modules/workspace/api/workspaceService';
import { navigationWorkspaceUtils } from './navigationWorkspaceUtils';

describe('navigationWorkspace utils', () => {
    const workspaceId = 'demo';
    const address = '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5';
    const scope = `ethereum-sepolia-${address}`;
    const query = `ws=demo&scope=${scope}`;
    const accountPath = `/account/ethereum-sepolia/${address}`;

    const visibleLinks = (
        links: ReturnType<typeof navigationWorkspaceUtils.buildLinks>,
    ) => links.filter((link) => !link.hidden).map((link) => link.link);

    describe('buildLinks', () => {
        it('carries the selection on the section links of an account whose type is not known yet, holding back the ones restricted by type', () => {
            const links = navigationWorkspaceUtils.buildLinks({
                ws: workspaceId,
                scope,
            });

            expect(visibleLinks(links)).toEqual([
                `/overview?${query}`,
                `/transactions?${query}`,
                `/assets?${query}`,
                `/members?${query}`,
            ]);
        });

        it('lists every section of a DAO account, its permissions and settings being its account pages', () => {
            const links = navigationWorkspaceUtils.buildLinks(
                { ws: workspaceId, scope },
                WorkspaceAccountType.DAO,
            );

            expect(visibleLinks(links)).toEqual([
                `/overview?${query}`,
                `/proposals?${query}`,
                `/transactions?${query}`,
                `/assets?${query}`,
                `/members?${query}`,
                `${accountPath}/permissions?${query}`,
                `${accountPath}/settings?${query}`,
            ]);
        });

        it('checksums the account of the account page links', () => {
            const lowercaseScope = `ethereum-sepolia-${address.toLowerCase()}`;
            const links = navigationWorkspaceUtils.buildLinks(
                { scope: lowercaseScope },
                WorkspaceAccountType.DAO,
            );

            expect(visibleLinks(links)).toContain(
                `${accountPath}/settings?scope=${lowercaseScope}`,
            );
        });

        it('lists the settings of a Safe account, but not its proposals or permissions', () => {
            const links = navigationWorkspaceUtils.buildLinks(
                { ws: workspaceId, scope },
                WorkspaceAccountType.SAFE,
            );

            expect(visibleLinks(links)).toEqual([
                `/overview?${query}`,
                `/transactions?${query}`,
                `/assets?${query}`,
                `/members?${query}`,
                `${accountPath}/settings?${query}`,
            ]);
        });

        it('lists the proposals of "All accounts", but not permissions or settings', () => {
            const links = navigationWorkspaceUtils.buildLinks({});

            expect(visibleLinks(links)).toEqual([
                '/overview',
                '/proposals',
                '/transactions',
                '/assets',
                '/members',
            ]);
        });

        it('hides the account pages for a scope naming no account', () => {
            const links = navigationWorkspaceUtils.buildLinks(
                { scope: 'overview' },
                WorkspaceAccountType.DAO,
            );

            expect(visibleLinks(links)).toEqual([
                '/overview?scope=overview',
                '/proposals?scope=overview',
                '/transactions?scope=overview',
                '/assets?scope=overview',
                '/members?scope=overview',
            ]);
        });
    });

    describe('getTodosUrl', () => {
        it('carries the selection on the to-dos URL', () => {
            expect(
                navigationWorkspaceUtils.getTodosUrl({
                    ws: workspaceId,
                    scope,
                }),
            ).toEqual(`/todos?${query}`);
        });

        it('links the bare to-dos page without a selection', () => {
            expect(navigationWorkspaceUtils.getTodosUrl({})).toEqual('/todos');
        });
    });
});
