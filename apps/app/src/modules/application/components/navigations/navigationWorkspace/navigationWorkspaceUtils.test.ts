import { IconType } from '@aragon/gov-ui-kit';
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

    describe('buildInboxLinks', () => {
        it('hides the to-dos link without a connected wallet', () => {
            const [link] = navigationWorkspaceUtils.buildInboxLinks(
                {},
                { isConnected: false, count: 0 },
            );

            expect(link.hidden).toBeTruthy();
        });

        it('carries the selection on the to-dos link and badges it with the count waiting', () => {
            const [link] = navigationWorkspaceUtils.buildInboxLinks(
                { ws: workspaceId, scope },
                { isConnected: true, count: 5 },
            );

            expect(link.link).toEqual(`/todos?${query}`);
            expect(link.hidden).toBeFalsy();
            expect(link.badge).toEqual('5');
        });

        it('shows no badge when nothing is waiting', () => {
            const [link] = navigationWorkspaceUtils.buildInboxLinks(
                {},
                { isConnected: true, count: 0 },
            );

            expect(link.link).toEqual('/todos');
            expect(link.badge).toBeUndefined();
        });
    });

    describe('buildWorkspaceLinks', () => {
        it('links the workspace to its settings page, carrying the scope', () => {
            const links = navigationWorkspaceUtils.buildWorkspaceLinks(
                workspaceId,
                scope,
            );

            expect(links).toEqual([
                expect.objectContaining({
                    label: 'app.application.navigationWorkspace.link.admin',
                    link: `/workspace/demo/settings?scope=${scope}`,
                    icon: IconType.SETTINGS,
                }),
            ]);
        });

        it('links the workspace settings page without a scope on "All accounts"', () => {
            const [link] =
                navigationWorkspaceUtils.buildWorkspaceLinks(workspaceId);

            expect(link.link).toEqual('/workspace/demo/settings');
        });
    });
});
