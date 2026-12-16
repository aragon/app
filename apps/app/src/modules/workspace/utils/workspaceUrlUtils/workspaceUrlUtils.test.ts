import { Network } from '@/shared/api/daoService';
import type { DaoRoute } from '@/shared/hooks/useDaoRoute';
import { workspaceSections, workspaceUrlUtils } from './workspaceUrlUtils';

describe('workspaceUrl utils', () => {
    const address = '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419';
    const lowercaseAddress = address.toLowerCase();
    const scope = `${Network.ETHEREUM_MAINNET}-${address}`;

    const daoRoute: DaoRoute = { kind: 'dao' };
    const workspaceRoute: DaoRoute = { kind: 'workspace', ws: 'abc', scope };
    const account = { network: Network.ETHEREUM_MAINNET, address };

    describe('getDaoAccountUrl', () => {
        it('returns the DAO page, by ENS name when the account has one, on a DAO route', () => {
            expect(
                workspaceUrlUtils.getDaoAccountUrl(
                    daoRoute,
                    { ...account, ens: 'kestrel.dao.eth' },
                    'permissions',
                ),
            ).toEqual(
                `/dao/${Network.ETHEREUM_MAINNET}/kestrel.dao.eth/permissions`,
            );
        });

        it('returns the account page carrying the selection and the query on a workspace route', () => {
            expect(
                workspaceUrlUtils.getDaoAccountUrl(
                    workspaceRoute,
                    {
                        network: Network.ETHEREUM_MAINNET,
                        address: lowercaseAddress,
                    },
                    'create/0x1/proposal',
                    { returnTo: '/proposals' },
                ),
            ).toEqual(
                `/account/${Network.ETHEREUM_MAINNET}/${address}/create/0x1/proposal?ws=abc&scope=${scope}&returnTo=%2Fproposals`,
            );
        });

        it('returns undefined without an account, e.g. while the DAO loads', () => {
            expect(
                workspaceUrlUtils.getDaoAccountUrl(
                    workspaceRoute,
                    undefined,
                    'settings',
                ),
            ).toBeUndefined();
            expect(
                workspaceUrlUtils.getDaoAccountUrl(
                    daoRoute,
                    undefined,
                    'settings',
                ),
            ).toBeUndefined();
        });
    });

    describe('getMemberUrl', () => {
        const member = '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5';

        it('returns the DAO member page on a DAO route, under the legacy account when given', () => {
            expect(
                workspaceUrlUtils.getMemberUrl(daoRoute, account, member),
            ).toEqual(
                `/dao/${Network.ETHEREUM_MAINNET}/${address}/members/${member}`,
            );
            expect(
                workspaceUrlUtils.getMemberUrl(daoRoute, account, member, {
                    legacyAccount: { ...account, ens: 'kestrel.dao.eth' },
                }),
            ).toEqual(
                `/dao/${Network.ETHEREUM_MAINNET}/kestrel.dao.eth/members/${member}`,
            );
        });

        it('carries the body as the members tab on a DAO route', () => {
            expect(
                workspaceUrlUtils.getMemberUrl(daoRoute, account, member, {
                    body: 'body-id',
                }),
            ).toEqual(
                `/dao/${Network.ETHEREUM_MAINNET}/${address}/members/${member}?members=body-id`,
            );
        });

        it('returns the workspace member page with a checksummed member and the body as members on a workspace route', () => {
            expect(
                workspaceUrlUtils.getMemberUrl(
                    workspaceRoute,
                    account,
                    member.toLowerCase(),
                    { body: 'body-id' },
                ),
            ).toEqual(
                `/account/${Network.ETHEREUM_MAINNET}/${address}/members/${member}?ws=abc&scope=${scope}&members=body-id`,
            );
        });

        it('returns undefined for an invalid member address on a workspace route', () => {
            expect(
                workspaceUrlUtils.getMemberUrl(
                    workspaceRoute,
                    account,
                    'not-an-address',
                ),
            ).toBeUndefined();
        });
    });

    describe('getDaoSectionUrl', () => {
        it('returns the section of the workspace with the selection and the query on a workspace route', () => {
            expect(
                workspaceUrlUtils.getDaoSectionUrl(
                    workspaceRoute,
                    'members',
                    account,
                    { members: 'tab-id' },
                ),
            ).toEqual(`/members?ws=abc&scope=${scope}&members=tab-id`);
        });

        it('returns the DAO list on a DAO route, the overview being the dashboard', () => {
            expect(
                workspaceUrlUtils.getDaoSectionUrl(
                    daoRoute,
                    'overview',
                    account,
                ),
            ).toEqual(`/dao/${Network.ETHEREUM_MAINNET}/${address}/dashboard`);
            expect(
                workspaceUrlUtils.getDaoSectionUrl(
                    daoRoute,
                    'proposals',
                    account,
                ),
            ).toEqual(`/dao/${Network.ETHEREUM_MAINNET}/${address}/proposals`);
        });

        it('appends the query on a DAO route, leaving undefined values out', () => {
            expect(
                workspaceUrlUtils.getDaoSectionUrl(
                    daoRoute,
                    'proposals',
                    account,
                    {
                        proposals: 'tab-id',
                        other: undefined,
                    },
                ),
            ).toEqual(
                `/dao/${Network.ETHEREUM_MAINNET}/${address}/proposals?proposals=tab-id`,
            );
        });

        it('returns undefined on a DAO route without a DAO', () => {
            expect(
                workspaceUrlUtils.getDaoSectionUrl(daoRoute, 'proposals'),
            ).toBeUndefined();
        });
    });

    describe('getDaoOverviewUrl', () => {
        it('returns the dashboard of the DAO, under its ENS name, on a DAO route', () => {
            expect(
                workspaceUrlUtils.getDaoOverviewUrl(daoRoute, {
                    ...account,
                    ens: 'kestrel.dao.eth',
                }),
            ).toEqual(
                `/dao/${Network.ETHEREUM_MAINNET}/kestrel.dao.eth/dashboard`,
            );
        });

        it('returns the overview scoped to the DAO itself on a workspace route, keeping the workspace', () => {
            const otherScope = `${Network.ETHEREUM_SEPOLIA}-0x0000000000000000000000000000000000000001`;

            expect(
                workspaceUrlUtils.getDaoOverviewUrl(
                    { kind: 'workspace', ws: 'abc', scope: otherScope },
                    {
                        network: Network.ETHEREUM_MAINNET,
                        address: lowercaseAddress,
                    },
                ),
            ).toEqual(`/overview?ws=abc&scope=${scope}`);
        });
    });

    describe('getWorkspaceRoute', () => {
        it('returns a workspace route with the selection of the search parameters', () => {
            expect(
                workspaceUrlUtils.getWorkspaceRoute({
                    ws: 'abc',
                    scope,
                    other: 'x',
                }),
            ).toEqual({ kind: 'workspace', ws: 'abc', scope });
        });

        it('returns a workspace route without selection when the URL carries none', () => {
            expect(workspaceUrlUtils.getWorkspaceRoute({})).toEqual({
                kind: 'workspace',
                ws: undefined,
                scope: undefined,
            });
        });
    });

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
