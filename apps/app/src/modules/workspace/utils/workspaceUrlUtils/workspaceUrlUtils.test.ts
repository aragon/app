import { Network } from '@/shared/api/daoService';
import { workspaceSections, workspaceUrlUtils } from './workspaceUrlUtils';

describe('workspaceUrl utils', () => {
    const address = '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419';
    const lowercaseAddress = address.toLowerCase();
    const scope = `${Network.ETHEREUM_MAINNET}-${address}`;

    describe('getSectionUrl', () => {
        it('returns the bare section URL when the URL carries no selection', () => {
            expect(workspaceUrlUtils.getSectionUrl('proposals')).toEqual(
                '/proposals',
            );
        });

        it('carries the workspace and the scope as they are', () => {
            expect(
                workspaceUrlUtils.getSectionUrl('members', {
                    ws: 'abc',
                    scope: 'ethereum-mainnet-0xabc',
                }),
            ).toEqual('/members?ws=abc&scope=ethereum-mainnet-0xabc');
        });

        it('adds the other query parameters after the selection, leaving undefined ones out', () => {
            expect(
                workspaceUrlUtils.getSectionUrl(
                    'proposals',
                    { scope },
                    { proposals: 'active', vote: undefined },
                ),
            ).toEqual(`/proposals?scope=${scope}&proposals=active`);
        });
    });

    describe('getAccountUrl', () => {
        const account = {
            network: Network.ETHEREUM_MAINNET,
            address: lowercaseAddress,
        };

        it('returns the account URL with a checksummed address', () => {
            expect(workspaceUrlUtils.getAccountUrl(account)).toEqual(
                `/account/${Network.ETHEREUM_MAINNET}/${address}`,
            );
        });

        it('appends the path and carries the selection', () => {
            expect(
                workspaceUrlUtils.getAccountUrl(
                    account,
                    'proposals/PROP-1',
                    { ws: 'abc', scope },
                    { vote: 'yes' },
                ),
            ).toEqual(
                `/account/${Network.ETHEREUM_MAINNET}/${address}/proposals/PROP-1?ws=abc&scope=${scope}&vote=yes`,
            );
        });

        it('never adds a scope, keeping "All accounts" on an account page', () => {
            expect(
                workspaceUrlUtils.getAccountUrl(account, 'settings', {
                    ws: 'abc',
                }),
            ).toEqual(
                `/account/${Network.ETHEREUM_MAINNET}/${address}/settings?ws=abc`,
            );
        });
    });

    describe('getProposalUrl', () => {
        it('returns the proposal page under the account of the proposal, carrying the selection', () => {
            const proposal = {
                network: Network.ETHEREUM_MAINNET,
                daoAddress: lowercaseAddress,
            };

            expect(
                workspaceUrlUtils.getProposalUrl(proposal, 'PROP-1', {
                    ws: 'abc',
                    scope,
                }),
            ).toEqual(
                `/account/${Network.ETHEREUM_MAINNET}/${address}/proposals/PROP-1?ws=abc&scope=${scope}`,
            );
        });
    });

    describe('getProposalTabId', () => {
        it('names the process with its network, address and slug', () => {
            expect(
                workspaceUrlUtils.getProposalTabId(Network.ETHEREUM_MAINNET, {
                    address,
                    slug: 'gov',
                }),
            ).toEqual(`${Network.ETHEREUM_MAINNET}-${address}-gov`);
        });
    });

    describe('getWorkspacePageUrl', () => {
        it('returns the workspace page URL carrying the scope alone', () => {
            expect(
                workspaceUrlUtils.getWorkspacePageUrl('abc', 'settings', {
                    scope,
                }),
            ).toEqual(`/workspace/abc/settings?scope=${scope}`);
        });

        it('returns the bare workspace page URL without a scope', () => {
            expect(
                workspaceUrlUtils.getWorkspacePageUrl('abc', 'settings'),
            ).toEqual('/workspace/abc/settings');
        });
    });

    describe('isSection', () => {
        it.each(workspaceSections)(
            'returns true for the %s section',
            (section) => {
                expect(workspaceUrlUtils.isSection(section)).toBeTruthy();
            },
        );

        it.each(['settings', 'permissions', 'account', '', undefined])(
            'returns false for %s',
            (segment) => {
                expect(workspaceUrlUtils.isSection(segment)).toBeFalsy();
            },
        );
    });

    describe('getPathSection', () => {
        const accountPath = `/account/${Network.ETHEREUM_MAINNET}/${address}`;

        it('returns the section of a section page', () => {
            expect(workspaceUrlUtils.getPathSection('/transactions')).toEqual(
                'transactions',
            );
        });

        it.each([
            { page: 'proposals/PROP-1', section: 'proposals' },
            { page: `members/${address}`, section: 'members' },
            { page: 'settings', section: 'overview' },
            { page: 'permissions', section: 'overview' },
        ])(
            'returns the parent section $section of the account page $page',
            ({ page, section }) => {
                expect(
                    workspaceUrlUtils.getPathSection(`${accountPath}/${page}`),
                ).toEqual(section);
            },
        );

        it.each(['/workspace/abc/settings', '/dao/x/y/proposals', '/'])(
            'returns undefined for %s',
            (pathname) => {
                expect(
                    workspaceUrlUtils.getPathSection(pathname),
                ).toBeUndefined();
            },
        );
    });

    describe('getPathWorkspaceId', () => {
        it('returns the workspace ID of a page of a workspace itself', () => {
            expect(
                workspaceUrlUtils.getPathWorkspaceId('/workspace/abc/settings'),
            ).toEqual('abc');
        });

        it.each(['/workspace', '/overview', `/account/x/${address}/settings`])(
            'returns undefined for %s',
            (pathname) => {
                expect(
                    workspaceUrlUtils.getPathWorkspaceId(pathname),
                ).toBeUndefined();
            },
        );
    });

    describe('withWorkspaceParams', () => {
        it('sets the selection, keeping the path, the other parameters and the hash', () => {
            expect(
                workspaceUrlUtils.withWorkspaceParams(
                    '/proposals?ws=old&proposals=active#list',
                    { ws: 'new', scope },
                ),
            ).toEqual(`/proposals?proposals=active&ws=new&scope=${scope}#list`);
        });

        it('removes a parameter the selection leaves undefined', () => {
            expect(
                workspaceUrlUtils.withWorkspaceParams(
                    `/overview?ws=abc&scope=${scope}`,
                    { ws: 'abc' },
                ),
            ).toEqual('/overview?ws=abc');
        });

        it('returns the bare path when no parameter is left', () => {
            expect(
                workspaceUrlUtils.withWorkspaceParams('/overview?ws=abc', {}),
            ).toEqual('/overview');
        });
    });

    describe('parseScope', () => {
        it('returns the network and address of a scope, in any casing', () => {
            expect(
                workspaceUrlUtils.parseScope(
                    `${Network.ETHEREUM_MAINNET}-${lowercaseAddress}`,
                ),
            ).toEqual({
                network: Network.ETHEREUM_MAINNET,
                address: lowercaseAddress,
            });
        });

        it('returns undefined without a scope', () => {
            expect(workspaceUrlUtils.parseScope(undefined)).toBeUndefined();
        });

        it('returns undefined for a malformed scope', () => {
            expect(workspaceUrlUtils.parseScope('all')).toBeUndefined();
        });
    });

    describe('buildScope', () => {
        it('builds the scope with a checksummed address', () => {
            expect(
                workspaceUrlUtils.buildScope({
                    network: Network.ETHEREUM_MAINNET,
                    address: lowercaseAddress,
                }),
            ).toEqual(scope);
        });
    });

    describe('getUrlParams', () => {
        it('reads the workspace and the scope', () => {
            expect(
                workspaceUrlUtils.getUrlParams({
                    ws: 'abc',
                    scope,
                    proposals: 'active',
                }),
            ).toEqual({ ws: 'abc', scope });
        });

        it('reads the first value of a repeated parameter', () => {
            expect(
                workspaceUrlUtils.getUrlParams({ ws: ['first', 'second'] }),
            ).toEqual({ ws: 'first', scope: undefined });
        });
    });
});
