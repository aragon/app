import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { addressUtils } from '@aragon/gov-ui-kit';
import { AragonBackendServiceError } from '@/shared/api/aragonBackendService';
import { Network } from '@/shared/api/daoService';
import {
    type IWorkspaceAccountInfo,
    WorkspaceAccountInfoStatus,
    WorkspaceAccountInfoType,
} from '../../api/workspaceQueryService';
import {
    type IWorkspaceAccount,
    WorkspaceAccountType,
    WorkspaceRegistryScope,
} from '../../api/workspaceService';
import { WorkspaceAccountState } from '../../constants/workspaceAccountState';
import {
    type IWorkspaceNetworkAddress,
    type IWorkspaceSectionScope,
    type WorkspaceAccountSection,
    workspaceAccountSections,
    workspaceAllAccountsSegment,
    workspaceUtils,
} from './workspaceUtils';

describe('workspace utils', () => {
    const addressOne = '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419';
    const addressTwo = '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5';

    describe('buildAccountId', () => {
        it('builds the account id from the network and the checksummed address', () => {
            const id = workspaceUtils.buildAccountId({
                network: Network.CITREA_MAINNET,
                address: addressOne.toLowerCase(),
            });

            expect(id).toEqual(`citrea-mainnet-${addressOne}`);
        });
    });

    describe('findAccountById', () => {
        const daoAccount: IWorkspaceAccount = {
            id: `citrea-mainnet-${addressOne}`,
            type: WorkspaceAccountType.DAO,
            address: addressOne,
            network: Network.CITREA_MAINNET,
        };
        const safeAccount: IWorkspaceAccount = {
            id: `citrea-mainnet-${addressTwo}`,
            type: WorkspaceAccountType.SAFE,
            address: addressTwo,
            network: Network.CITREA_MAINNET,
        };
        const accounts = [daoAccount, safeAccount];

        it('finds the account the id names', () => {
            expect(
                workspaceUtils.findAccountById(accounts, daoAccount.id),
            ).toEqual(daoAccount);
        });

        // A Safe is never an option, so this is the only way a page learns the route is scoped to one.
        it('finds an account of any type', () => {
            expect(
                workspaceUtils.findAccountById(accounts, safeAccount.id),
            ).toEqual(safeAccount);
        });

        it('matches on the address, so any casing of it resolves the account', () => {
            const id = `citrea-mainnet-${addressOne.toLowerCase()}`;

            expect(workspaceUtils.findAccountById(accounts, id)).toEqual(
                daoAccount,
            );
        });

        it('finds no account for the aggregated segment', () => {
            expect(
                workspaceUtils.findAccountById(
                    accounts,
                    workspaceAllAccountsSegment,
                ),
            ).toBeUndefined();
        });

        it('finds no account for a segment that is not an account id', () => {
            expect(
                workspaceUtils.findAccountById(accounts, 'not-an-account'),
            ).toBeUndefined();
        });

        it('finds no account for an account the workspace does not hold', () => {
            expect(
                workspaceUtils.findAccountById([safeAccount], daoAccount.id),
            ).toBeUndefined();
        });

        it('finds no account on a different network', () => {
            expect(
                workspaceUtils.findAccountById(
                    accounts,
                    `ethereum-sepolia-${addressOne}`,
                ),
            ).toBeUndefined();
        });
    });

    describe('getWorkspaceUrl', () => {
        it('builds the workspace base url from its id', () => {
            expect(workspaceUtils.getWorkspaceUrl('demo')).toEqual(
                '/workspace/demo',
            );
        });

        it('appends the given path', () => {
            expect(workspaceUtils.getWorkspaceUrl('demo', 'assets')).toEqual(
                '/workspace/demo/assets',
            );
        });
    });

    describe('getWorkspaceAdminUrl', () => {
        it('builds the url of the admin page', () => {
            expect(workspaceUtils.getWorkspaceAdminUrl('demo')).toEqual(
                '/workspace/demo/admin',
            );
        });
    });

    describe('getAccountCountKey', () => {
        it('returns the singular key for one account and the plural key otherwise', () => {
            expect(workspaceUtils.getAccountCountKey(1)).toEqual(
                'app.workspace.workspaceAccountSelector.account',
            );
            expect(workspaceUtils.getAccountCountKey(0)).toEqual(
                'app.workspace.workspaceAccountSelector.accounts',
            );
            expect(workspaceUtils.getAccountCountKey(3)).toEqual(
                'app.workspace.workspaceAccountSelector.accounts',
            );
        });
    });

    describe('getAccountScopeUrl', () => {
        it('scopes the workspace to an account', () => {
            expect(
                workspaceUtils.getAccountScopeUrl(
                    'demo',
                    'ethereum-sepolia-0x123',
                ),
            ).toEqual('/workspace/demo/ethereum-sepolia-0x123');
        });

        it('places the account before the section, so everything below one account shares a scope', () => {
            expect(
                workspaceUtils.getAccountScopeUrl(
                    'demo',
                    'ethereum-sepolia-0x123',
                    'proposals',
                ),
            ).toEqual('/workspace/demo/ethereum-sepolia-0x123/proposals');
        });

        it('fills the account segment with the aggregated sentinel for the whole workspace', () => {
            expect(
                workspaceUtils.getAccountScopeUrl(
                    'demo',
                    workspaceAllAccountsSegment,
                    'proposals',
                ),
            ).toEqual('/workspace/demo/all/proposals');
        });
    });

    describe('getWorkspaceSwapUrl', () => {
        it.each([
            {
                pathname: '/workspace/demo/all/overview',
                expected: '/workspace/mine/all/overview',
            },
            {
                pathname:
                    '/workspace/demo/ethereum-sepolia-0x123/members/0xabc',
                expected:
                    '/workspace/mine/ethereum-sepolia-0x123/members/0xabc',
            },
            {
                pathname: '/workspace/demo/admin',
                expected: '/workspace/mine/admin',
            },
            { pathname: '/workspace/demo', expected: '/workspace/mine' },
            {
                pathname: '/workspace/demo/all/assets/',
                expected: '/workspace/mine/all/assets',
            },
            {
                pathname: '/dao/ethereum-mainnet/0x123/proposals',
                expected: '/workspace/mine',
            },
        ])('swaps the workspace of "$pathname"', ({ pathname, expected }) => {
            expect(
                workspaceUtils.getWorkspaceSwapUrl(pathname, 'mine'),
            ).toEqual(expected);
        });

        it('keeps the query string', () => {
            expect(
                workspaceUtils.getWorkspaceSwapUrl(
                    '/workspace/demo/ethereum-sepolia-0x123/proposals',
                    'mine',
                    'status=active&page=2',
                ),
            ).toEqual(
                '/workspace/mine/ethereum-sepolia-0x123/proposals?status=active&page=2',
            );
        });

        it('appends no separator for an empty query string', () => {
            expect(
                workspaceUtils.getWorkspaceSwapUrl(
                    '/workspace/demo/all/overview',
                    'mine',
                    '',
                ),
            ).toEqual('/workspace/mine/all/overview');
        });
    });

    describe('getAccountScopeSection', () => {
        it.each([
            {
                pathname: '/workspace/demo/all/proposals',
                expected: 'proposals',
            },
            {
                pathname: '/workspace/demo/ethereum-sepolia-0x123/members',
                expected: 'members',
            },
            { pathname: '/workspace/demo/all', expected: undefined },
            { pathname: '/workspace/demo', expected: undefined },
            {
                pathname: '/dao/ethereum-mainnet/0x123/proposals',
                expected: undefined,
            },
        ])(
            'reads "$expected" as the section of "$pathname"',
            ({ pathname, expected }) => {
                expect(workspaceUtils.getAccountScopeSection(pathname)).toEqual(
                    expected,
                );
            },
        );

        it('ignores a trailing slash', () => {
            expect(
                workspaceUtils.getAccountScopeSection(
                    '/workspace/demo/all/assets/',
                ),
            ).toEqual('assets');
        });
    });

    describe('isSectionServed', () => {
        const all = { isAllAccounts: true };
        const dao = {
            isAllAccounts: false,
            accountType: WorkspaceAccountType.DAO,
        };
        const safe = {
            isAllAccounts: false,
            accountType: WorkspaceAccountType.SAFE,
        };
        const unknown = { isAllAccounts: false };

        it.each([all, dao, safe, unknown])(
            'serves the sections every scope has for %o',
            (scope) => {
                expect(
                    workspaceUtils.isSectionServed('assets', scope),
                ).toBeTruthy();
            },
        );

        it.each<{
            section: WorkspaceAccountSection;
            scope: IWorkspaceSectionScope;
            expected: boolean;
        }>([
            { section: 'proposals', scope: all, expected: true },
            { section: 'proposals', scope: dao, expected: true },
            { section: 'proposals', scope: safe, expected: false },
            { section: 'permissions', scope: all, expected: false },
            { section: 'permissions', scope: dao, expected: true },
            { section: 'permissions', scope: safe, expected: false },
            { section: 'settings', scope: all, expected: false },
            { section: 'settings', scope: dao, expected: true },
            { section: 'settings', scope: safe, expected: true },
            { section: 'create', scope: all, expected: false },
            { section: 'create', scope: dao, expected: true },
            { section: 'create', scope: safe, expected: true },
        ])(
            'returns $expected for $section on $scope',
            ({ section, scope, expected }) => {
                expect(workspaceUtils.isSectionServed(section, scope)).toBe(
                    expected,
                );
            },
        );

        it.each<{ scope: IWorkspaceSectionScope; expected: boolean }>([
            { scope: { ...dao, subsection: 'execute' }, expected: true },
            { scope: { ...safe, subsection: 'execute' }, expected: false },
            { scope: { ...all, subsection: 'execute' }, expected: false },
            {
                scope: { ...unknown, subsection: 'execute' },
                expected: false,
            },
        ])(
            'returns $expected for the create/execute subsection on $scope',
            ({ scope, expected }) => {
                expect(workspaceUtils.isSectionServed('create', scope)).toBe(
                    expected,
                );
            },
        );

        it.each<{ scope: IWorkspaceSectionScope; expected: boolean }>([
            { scope: { ...dao, subsection: 'proposal' }, expected: true },
            { scope: { ...safe, subsection: 'proposal' }, expected: false },
            { scope: { ...all, subsection: 'proposal' }, expected: false },
        ])(
            'returns $expected for the create/{pluginAddress}/proposal subsection on $scope',
            ({ scope, expected }) => {
                expect(workspaceUtils.isSectionServed('create', scope)).toBe(
                    expected,
                );
            },
        );

        it.each<{ scope: IWorkspaceSectionScope; expected: boolean }>([
            { scope: { ...safe, subsection: 'transaction' }, expected: true },
            { scope: { ...dao, subsection: 'transaction' }, expected: false },
            { scope: { ...all, subsection: 'transaction' }, expected: false },
            {
                scope: { ...unknown, subsection: 'transaction' },
                expected: false,
            },
        ])(
            'returns $expected for the create/transaction subsection on $scope',
            ({ scope, expected }) => {
                expect(workspaceUtils.isSectionServed('create', scope)).toBe(
                    expected,
                );
            },
        );

        it('applies the section rule to a section that declares no subsections', () => {
            expect(
                workspaceUtils.isSectionServed('settings', {
                    ...safe,
                    subsection: 'execute',
                }),
            ).toBeTruthy();
        });

        it('rejects a subsection no section declares at type-check', () => {
            workspaceUtils.isSectionServed('create', {
                ...dao,
                // @ts-expect-error -- not a declared subsection
                subsection: 'exectuion',
            });
        });

        it.each<WorkspaceAccountSection>([
            'proposals',
            'permissions',
            'settings',
            'create',
        ])(
            'does not serve %s to an account whose type is not known yet',
            (section) => {
                expect(
                    workspaceUtils.isSectionServed(section, unknown),
                ).toBeFalsy();
            },
        );
    });

    describe('getSubsections', () => {
        it('returns the routes a section restricts under it', () => {
            expect(workspaceUtils.getSubsections('create')).toEqual([
                'execute',
                'proposal',
                'transaction',
            ]);
        });

        it('returns no routes for a section that restricts none', () => {
            expect(workspaceUtils.getSubsections('settings')).toEqual([]);
            expect(workspaceUtils.getSubsections('assets')).toEqual([]);
        });
    });

    describe('isAccountSection', () => {
        it.each(workspaceAccountSections)(
            'returns true for the %s section',
            (section) => {
                expect(workspaceUtils.isAccountSection(section)).toBeTruthy();
            },
        );

        it.each(['unknown', '', 'Settings', workspaceAllAccountsSegment])(
            'returns false for "%s", which names no account-scoped route',
            (section) => {
                expect(workspaceUtils.isAccountSection(section)).toBeFalsy();
            },
        );
    });

    describe('normalizeEnsName', () => {
        it('normalizes an ENS name typed with capitals', () => {
            expect(workspaceUtils.normalizeEnsName(' Vitalik.ETH ')).toEqual(
                'vitalik.eth',
            );
        });

        it.each(['0x1F01e6fe406295c9fe42189A2ef999636a04132a', 'hello', ''])(
            'returns undefined for %s, which is not an ENS name',
            (value) => {
                expect(workspaceUtils.normalizeEnsName(value)).toBeUndefined();
            },
        );
    });

    describe('ensureUrlProtocol', () => {
        it.each([
            ['aragon.org', 'https://aragon.org'],
            ['aragon.org?from=app#docs', 'https://aragon.org?from=app#docs'],
            ['https://aragon.org', 'https://aragon.org'],
            ['http://aragon.org', 'http://aragon.org'],
            ['HTTPS://aragon.org', 'HTTPS://aragon.org'],
        ])('returns %s as %s', (url, expected) => {
            expect(workspaceUtils.ensureUrlProtocol(url)).toEqual(expected);
        });
    });

    describe('resolveAccountScope', () => {
        it('reads the admin page segment as the aggregated scope', () => {
            expect(workspaceUtils.resolveAccountScope('admin')).toEqual(
                workspaceAllAccountsSegment,
            );
        });

        const accountId =
            'ethereum-sepolia-0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5';

        it.each([
            { segment: accountId, expected: accountId },
            { segment: 'all', expected: 'all' },
            // A section left on the account segment, i.e. a link built before the account moved onto the path.
            { segment: 'overview', expected: 'all' },
            { segment: undefined, expected: 'all' },
            { segment: '', expected: 'all' },
            // Right shape, unknown network.
            {
                segment:
                    'not-a-network-0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5',
                expected: 'all',
            },
            // Known network, truncated address.
            { segment: 'ethereum-sepolia-0x123', expected: 'all' },
        ])('resolves "$segment" to "$expected"', ({ segment, expected }) => {
            expect(workspaceUtils.resolveAccountScope(segment)).toEqual(
                expected,
            );
        });

        it('accepts a lowercase address, as a shared link carries any casing', () => {
            const lowercase = accountId.toLowerCase();

            expect(workspaceUtils.resolveAccountScope(lowercase)).toEqual(
                lowercase,
            );
        });
    });

    describe('slugify', () => {
        it.each([
            { value: 'Demo Workspace', expected: 'demo-workspace' },
            { value: '  Trailing spaces  ', expected: 'trailing-spaces' },
            { value: 'Aragon / OSx (v2)', expected: 'aragon-osx-v2' },
            { value: '???', expected: 'workspace' },
            { value: '', expected: 'workspace' },
        ])('slugifies "$value" into "$expected"', ({ value, expected }) => {
            expect(workspaceUtils.slugify(value)).toEqual(expected);
        });
    });

    describe('buildWorkspaceId', () => {
        it('returns the slug of the name when not taken', () => {
            expect(workspaceUtils.buildWorkspaceId('Demo Workspace')).toEqual(
                'demo-workspace',
            );
        });

        it('suffixes the slug with the first free index when taken', () => {
            const existingIds = ['demo-workspace', 'demo-workspace-2'];

            expect(
                workspaceUtils.buildWorkspaceId('Demo Workspace', existingIds),
            ).toEqual('demo-workspace-3');
        });
    });

    const buildAccountInfo = (
        accountInfo?: Partial<IWorkspaceAccountInfo>,
    ): IWorkspaceAccountInfo => ({
        network: Network.ETHEREUM_MAINNET,
        address: addressOne,
        type: WorkspaceAccountInfoType.DAO,
        status: WorkspaceAccountInfoStatus.AVAILABLE,
        indexed: true,
        ...accountInfo,
    });

    describe('validateAccountInfo', () => {
        it('returns true while the lookup has not resolved yet', () => {
            expect(workspaceUtils.validateAccountInfo(undefined)).toBeTruthy();
        });

        it.each([WorkspaceAccountInfoType.DAO, WorkspaceAccountInfoType.SAFE])(
            'returns true for an available %s account',
            (type) => {
                const accountInfo = buildAccountInfo({
                    type,
                    status: WorkspaceAccountInfoStatus.AVAILABLE,
                });

                expect(
                    workspaceUtils.validateAccountInfo(accountInfo),
                ).toBeTruthy();
            },
        );

        it('returns an error for an address that is neither a DAO nor a Safe', () => {
            const accountInfo = buildAccountInfo({
                type: WorkspaceAccountInfoType.UNKNOWN,
                status: WorkspaceAccountInfoStatus.UNSUPPORTED,
            });

            expect(workspaceUtils.validateAccountInfo(accountInfo)).toEqual(
                'app.workspace.createWorkspaceForm.error.unsupportedAccount',
            );
        });

        it('returns a retryable error when the source could not be read', () => {
            const accountInfo = buildAccountInfo({
                type: WorkspaceAccountInfoType.UNKNOWN,
                status: WorkspaceAccountInfoStatus.UNAVAILABLE,
            });

            expect(workspaceUtils.validateAccountInfo(accountInfo)).toEqual(
                'app.workspace.createWorkspaceForm.error.unverifiedAccount',
            );
        });
    });

    describe('getAccountType', () => {
        it.each([
            [WorkspaceAccountInfoType.DAO, WorkspaceAccountType.DAO],
            [WorkspaceAccountInfoType.SAFE, WorkspaceAccountType.SAFE],
        ])('maps the %s type to the stored type', (type, expected) => {
            expect(
                workspaceUtils.getAccountType(buildAccountInfo({ type })),
            ).toEqual(expected);
        });

        it('returns undefined when the account is not available', () => {
            const accountInfo = buildAccountInfo({
                type: WorkspaceAccountInfoType.UNKNOWN,
                status: WorkspaceAccountInfoStatus.UNAVAILABLE,
            });

            expect(workspaceUtils.getAccountType(accountInfo)).toBeUndefined();
        });

        it('returns undefined when there is no account info', () => {
            expect(workspaceUtils.getAccountType(undefined)).toBeUndefined();
        });
    });

    describe('resolveAccountState', () => {
        it.each([
            [WorkspaceAccountInfoType.DAO, WorkspaceAccountState.DAO],
            [WorkspaceAccountInfoType.SAFE, WorkspaceAccountState.SAFE],
        ])('reads an available %s as the %s state', (type, expected) => {
            expect(
                workspaceUtils.resolveAccountState(buildAccountInfo({ type })),
            ).toEqual(expected);
        });

        it('reads an unsupported address as not found', () => {
            const accountInfo = buildAccountInfo({
                type: WorkspaceAccountInfoType.UNKNOWN,
                status: WorkspaceAccountInfoStatus.UNSUPPORTED,
            });

            expect(workspaceUtils.resolveAccountState(accountInfo)).toEqual(
                WorkspaceAccountState.NOT_FOUND,
            );
        });

        // The endpoint 404s the whole request for an unplaceable address, which for one address means that address.
        it('reads a not-found lookup error as not found', () => {
            const error = new AragonBackendServiceError(
                AragonBackendServiceError.notFoundCode,
                'Resource not found',
                404,
            );

            expect(
                workspaceUtils.resolveAccountState(undefined, error),
            ).toEqual(WorkspaceAccountState.NOT_FOUND);
        });

        it('reads an unavailable source as unavailable', () => {
            const accountInfo = buildAccountInfo({
                type: WorkspaceAccountInfoType.UNKNOWN,
                status: WorkspaceAccountInfoStatus.UNAVAILABLE,
            });

            expect(workspaceUtils.resolveAccountState(accountInfo)).toEqual(
                WorkspaceAccountState.UNAVAILABLE,
            );
        });

        it('reads any other lookup error as unavailable, so the reader can retry', () => {
            expect(
                workspaceUtils.resolveAccountState(
                    undefined,
                    new Error('Internal server error'),
                ),
            ).toEqual(WorkspaceAccountState.UNAVAILABLE);
        });

        // React Query keeps the last data next to the error of a failed refetch.
        it('keeps the state of an earlier result when a refetch fails', () => {
            expect(
                workspaceUtils.resolveAccountState(
                    buildAccountInfo({ type: WorkspaceAccountInfoType.DAO }),
                    new Error('Internal server error'),
                ),
            ).toEqual(WorkspaceAccountState.DAO);
        });

        it('keeps the state of an earlier result when a refetch fails with a not-found error', () => {
            const error = new AragonBackendServiceError(
                AragonBackendServiceError.notFoundCode,
                'Resource not found',
                404,
            );

            expect(
                workspaceUtils.resolveAccountState(
                    buildAccountInfo({ type: WorkspaceAccountInfoType.SAFE }),
                    error,
                ),
            ).toEqual(WorkspaceAccountState.SAFE);
        });

        it('returns undefined while the lookup is pending', () => {
            expect(workspaceUtils.resolveAccountState()).toBeUndefined();
        });
    });

    const buildAccount = (
        account?: Partial<IWorkspaceAccount>,
    ): IWorkspaceAccount => ({
        id: `ethereum-mainnet-${addressOne}`,
        type: WorkspaceAccountType.DAO,
        address: addressOne,
        network: Network.ETHEREUM_MAINNET,
        ...account,
    });

    describe('getAccountName', () => {
        it('prefers the account metadata name, it is what the owner called the account', () => {
            const account = buildAccount({
                metadata: { name: 'Main treasury' },
            });

            expect(
                workspaceUtils.getAccountName(
                    account,
                    buildAccountInfo({ name: 'Demo DAO' }),
                ),
            ).toEqual('Main treasury');
        });

        it('falls back to the name resolved by the accounts API', () => {
            expect(
                workspaceUtils.getAccountName(
                    buildAccount(),
                    buildAccountInfo({ name: 'Demo DAO' }),
                ),
            ).toEqual('Demo DAO');
        });

        it('returns undefined when neither source names the account', () => {
            expect(
                workspaceUtils.getAccountName(buildAccount()),
            ).toBeUndefined();
            expect(
                workspaceUtils.getAccountName(
                    buildAccount(),
                    buildAccountInfo({ name: null }),
                ),
            ).toBeUndefined();
        });
    });

    describe('getAccountLabel', () => {
        it('labels an account with its name', () => {
            expect(
                workspaceUtils.getAccountLabel(
                    buildAccount(),
                    buildAccountInfo({ name: 'Demo DAO' }),
                ),
            ).toEqual('Demo DAO');
        });

        it('falls back to the truncated address for an account with no name', () => {
            expect(workspaceUtils.getAccountLabel(buildAccount())).toEqual(
                addressUtils.truncateAddress(addressOne),
            );
        });
    });

    describe('findAccountInfo', () => {
        it('matches by network and address regardless of casing and order', () => {
            const accountInfos = [
                buildAccountInfo({
                    network: Network.POLYGON_MAINNET,
                    address: addressTwo,
                }),
                buildAccountInfo({
                    network: Network.ETHEREUM_MAINNET,
                    address: addressOne,
                }),
            ];

            const result = workspaceUtils.findAccountInfo(accountInfos, {
                network: Network.ETHEREUM_MAINNET,
                address: addressOne.toLowerCase(),
            });

            expect(result).toEqual(accountInfos[1]);
        });

        it('returns undefined when the API returned no entry for the address', () => {
            const result = workspaceUtils.findAccountInfo([], {
                network: Network.ETHEREUM_MAINNET,
                address: addressOne,
            });

            expect(result).toBeUndefined();
        });
    });

    describe('getRegistryScope', () => {
        it('returns the demo registry for a demo workspace', () => {
            expect(workspaceUtils.getRegistryScope('aragon-demo')).toBe(
                WorkspaceRegistryScope.DEMO,
            );
        });

        it.each([
            ['another workspace', 'my-workspace'],
            ['no workspace', undefined],
        ])('returns the persistent registry for %s', (_, workspaceId) => {
            expect(workspaceUtils.getRegistryScope(workspaceId)).toBe(
                WorkspaceRegistryScope.PERSISTENT,
            );
        });
    });

    describe('isSameNetworkAddress', () => {
        it('returns true for the same address on the same network regardless of casing', () => {
            const result = workspaceUtils.isSameNetworkAddress(
                { network: Network.ETHEREUM_MAINNET, address: addressOne },
                {
                    network: Network.ETHEREUM_MAINNET,
                    address: addressOne.toLowerCase(),
                },
            );

            expect(result).toBeTruthy();
        });

        it('returns false for the same address on different networks', () => {
            const result = workspaceUtils.isSameNetworkAddress(
                { network: Network.ETHEREUM_MAINNET, address: addressOne },
                { network: Network.POLYGON_MAINNET, address: addressOne },
            );

            expect(result).toBeFalsy();
        });
    });

    describe('validateNetworkAddress', () => {
        it('returns an error when the address is not valid', () => {
            const networkAddresses = [
                { network: Network.ETHEREUM_MAINNET, address: '0x123' },
            ];

            expect(
                workspaceUtils.validateNetworkAddress(networkAddresses, 0),
            ).toEqual('app.workspace.createWorkspaceForm.error.invalidAddress');
        });

        it('returns an error when the network and address pair is already used by a previous entry', () => {
            const networkAddresses = [
                { network: Network.ETHEREUM_MAINNET, address: addressOne },
                {
                    network: Network.ETHEREUM_MAINNET,
                    address: addressOne.toLowerCase(),
                },
            ];

            expect(
                workspaceUtils.validateNetworkAddress(networkAddresses, 1),
            ).toEqual(
                'app.workspace.createWorkspaceForm.error.duplicateAddress',
            );
        });

        it('returns true for the same address used on a different network', () => {
            const networkAddresses = [
                { network: Network.ETHEREUM_MAINNET, address: addressOne },
                { network: Network.POLYGON_MAINNET, address: addressOne },
            ];

            expect(
                workspaceUtils.validateNetworkAddress(networkAddresses, 1),
            ).toBeTruthy();
        });

        it('returns an error instead of throwing when the list is not set yet', () => {
            // The field validator reads the list off the live form state, which is undefined until the
            // field-array is seeded.
            expect(workspaceUtils.validateNetworkAddress(undefined, 0)).toEqual(
                'app.workspace.createWorkspaceForm.error.invalidAddress',
            );
        });

        it('returns an error instead of throwing when the index is out of range', () => {
            expect(workspaceUtils.validateNetworkAddress([], 0)).toEqual(
                'app.workspace.createWorkspaceForm.error.invalidAddress',
            );
        });

        it('ignores empty slots of a partially filled list', () => {
            const networkAddresses = [
                undefined,
                { network: Network.ETHEREUM_MAINNET, address: addressOne },
            ] as unknown as IWorkspaceNetworkAddress[];

            expect(
                workspaceUtils.validateNetworkAddress(networkAddresses, 1),
            ).toBeTruthy();
        });

        it('returns true for distinct valid addresses', () => {
            const networkAddresses = [
                { network: Network.ETHEREUM_MAINNET, address: addressOne },
                { network: Network.ETHEREUM_MAINNET, address: addressTwo },
            ];

            expect(
                workspaceUtils.validateNetworkAddress(networkAddresses, 1),
            ).toBeTruthy();
        });
    });
});

// Every route below an account is a section the navigation, the account selector and `WorkspaceSectionGuard` read
// from `workspaceSectionScopes`. A route folder missing from the list would serve every account type unnoticed.
describe('workspace account routes', () => {
    // biome-ignore lint/correctness/noGlobalDirnameFilename: Jest runs tests as CommonJS, where `import.meta` does not parse.
    const testDir = __dirname;
    const workspaceRoutesDir = join(
        testDir,
        '../../../../app/workspace/[workspaceId]',
    );
    // Account pages live in `(workspacePage)`; account wizards live outside it.
    const accountPagesDir = join(
        workspaceRoutesDir,
        '(workspacePage)/[accountId]',
    );
    const accountWizardsDir = join(workspaceRoutesDir, '[accountId]');

    // Dynamic segments, such as the `[...section]` catch-all, are not sections.
    const readRouteFolders = (dir: string) =>
        readdirSync(dir, { withFileTypes: true })
            .filter((entry) => entry.isDirectory())
            .map((entry) => entry.name)
            .filter((name) => !name.startsWith('['));

    it('every route folder under [accountId] is a workspace account section', () => {
        const routeFolders = [accountPagesDir, accountWizardsDir].flatMap(
            readRouteFolders,
        );

        expect([...routeFolders].sort()).toEqual(
            [...workspaceAccountSections].sort(),
        );
    });

    // A wizard is named by its static segment, also under a dynamic one (`[pluginAddress]/proposal`).
    const readWizardRoutes = (dir: string) =>
        readdirSync(dir, { withFileTypes: true })
            .filter((entry) => entry.isDirectory())
            .flatMap((entry) =>
                entry.name.startsWith('[')
                    ? readRouteFolders(join(dir, entry.name))
                    : [entry.name],
            );

    // An undeclared wizard route gets every type of its section (a new create wizard: DAO and Safe).
    it('every route folder under a wizard section is one of its subsections', () => {
        const wizardSections = readRouteFolders(accountWizardsDir).filter(
            workspaceUtils.isAccountSection,
        );

        expect(wizardSections).not.toHaveLength(0);

        wizardSections.forEach((section) => {
            const routeFolders = readWizardRoutes(
                join(accountWizardsDir, section),
            );

            expect({ section, routes: [...routeFolders].sort() }).toEqual({
                section,
                routes: [...workspaceUtils.getSubsections(section)].sort(),
            });
        });
    });
    describe('buildWorkspaceId', () => {
        it('never hands out a demo workspace ID', () => {
            // A workspace that took one would open the demo fixture in its place.
            expect(workspaceUtils.buildWorkspaceId('Aragon Demo')).toBe(
                'aragon-demo-2',
            );
        });

        it('suffixes a slug already in use', () => {
            expect(
                workspaceUtils.buildWorkspaceId('Mine', ['mine', 'mine-2']),
            ).toBe('mine-3');
        });
    });
});
