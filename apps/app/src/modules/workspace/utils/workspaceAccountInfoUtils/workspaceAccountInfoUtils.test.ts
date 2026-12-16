import { notFound, redirect } from 'next/navigation-server';
import { AragonBackendServiceError } from '@/shared/api/aragonBackendService';
import { Network } from '@/shared/api/daoService';
import {
    type IWorkspaceAccountInfo,
    WorkspaceAccountInfoStatus,
    WorkspaceAccountInfoType,
    workspaceQueryService,
} from '../../api/workspaceQueryService';
import { WorkspaceAccountType } from '../../api/workspaceService';
import { WorkspaceAccountState } from '../../constants/workspaceAccountState';
import { workspaceAccountInfoUtils } from './workspaceAccountInfoUtils';

jest.mock('next/navigation-server', () => ({
    notFound: jest.fn(() => {
        throw new Error('NEXT_HTTP_ERROR_FALLBACK;404');
    }),
    redirect: jest.fn(() => {
        throw new Error('NEXT_REDIRECT');
    }),
}));

describe('workspaceAccountInfo utils', () => {
    const account = {
        network: Network.ETHEREUM_SEPOLIA,
        address: '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419',
    };
    const accountId = `${account.network}-${account.address}`;

    const buildInfo = (
        info?: Partial<IWorkspaceAccountInfo>,
    ): IWorkspaceAccountInfo => ({
        ...account,
        type: WorkspaceAccountInfoType.SAFE,
        status: WorkspaceAccountInfoStatus.AVAILABLE,
        indexed: false,
        ...info,
    });

    const getAccountsSpy = jest.spyOn(workspaceQueryService, 'getAccounts');

    afterEach(() => {
        getAccountsSpy.mockReset();
    });

    describe('resolveAccount', () => {
        // Bots probe account-addressed URLs; the pages render beside the layout's 404 and would each send the lookup.
        it('resolves a malformed account ID as not found without a lookup', async () => {
            await expect(
                workspaceAccountInfoUtils.resolveAccount(
                    `${Network.ETHEREUM_SEPOLIA}-not-an-address`,
                ),
            ).resolves.toEqual({
                accountInfo: undefined,
                accountState: WorkspaceAccountState.NOT_FOUND,
            });
            expect(getAccountsSpy).not.toHaveBeenCalled();
        });

        it('looks up the account of the ID with its address casing untouched', async () => {
            getAccountsSpy.mockResolvedValue([buildInfo()]);
            const lowercaseId = accountId.toLowerCase();

            await workspaceAccountInfoUtils.resolveAccount(lowercaseId);

            expect(getAccountsSpy).toHaveBeenCalledWith({
                body: {
                    accounts: [
                        {
                            network: account.network,
                            address: account.address.toLowerCase(),
                        },
                    ],
                },
            });
        });

        it('resolves an indexed DAO', async () => {
            const info = buildInfo({
                type: WorkspaceAccountInfoType.DAO,
                indexed: true,
            });
            getAccountsSpy.mockResolvedValue([info]);

            const result =
                await workspaceAccountInfoUtils.resolveAccount(accountId);

            expect(result).toEqual({
                accountInfo: info,
                accountState: WorkspaceAccountState.DAO,
            });
        });

        it('resolves a readable Safe', async () => {
            const info = buildInfo();
            getAccountsSpy.mockResolvedValue([info]);

            const result =
                await workspaceAccountInfoUtils.resolveAccount(accountId);

            expect(result).toEqual({
                accountInfo: info,
                accountState: WorkspaceAccountState.SAFE,
            });
        });

        it('resolves an unsupported address as not found', async () => {
            const info = buildInfo({
                status: WorkspaceAccountInfoStatus.UNSUPPORTED,
            });
            getAccountsSpy.mockResolvedValue([info]);

            const result =
                await workspaceAccountInfoUtils.resolveAccount(accountId);

            expect(result).toEqual({
                accountInfo: info,
                accountState: WorkspaceAccountState.NOT_FOUND,
            });
        });

        it('resolves a 404 of the lookup as not found', async () => {
            getAccountsSpy.mockRejectedValue(
                new AragonBackendServiceError(
                    AragonBackendServiceError.notFoundCode,
                    'Resource not found',
                    404,
                ),
            );

            const result =
                await workspaceAccountInfoUtils.resolveAccount(accountId);

            expect(result).toEqual({
                accountInfo: undefined,
                accountState: WorkspaceAccountState.NOT_FOUND,
            });
        });

        it('resolves any other failure of the lookup as unavailable', async () => {
            getAccountsSpy.mockRejectedValue(new Error('timeout'));

            const result =
                await workspaceAccountInfoUtils.resolveAccount(accountId);

            expect(result).toEqual({
                accountInfo: undefined,
                accountState: WorkspaceAccountState.UNAVAILABLE,
            });
        });
    });

    describe('isValidAccountId', () => {
        it('accepts a supported network and an address in any casing', () => {
            expect(workspaceAccountInfoUtils.isValidAccountId(accountId)).toBe(
                true,
            );
            expect(
                workspaceAccountInfoUtils.isValidAccountId(
                    accountId.toLowerCase(),
                ),
            ).toBe(true);
        });

        it('rejects a malformed ID', () => {
            expect(workspaceAccountInfoUtils.isValidAccountId('garbage')).toBe(
                false,
            );
        });
    });

    describe('resolveAccountType', () => {
        const notFoundMock = notFound as jest.MockedFunction<typeof notFound>;
        const resolveAccountSpy = jest.spyOn(
            workspaceAccountInfoUtils,
            'resolveAccount',
        );

        afterEach(() => {
            resolveAccountSpy.mockReset();
            notFoundMock.mockClear();
        });

        it.each([
            {
                type: WorkspaceAccountInfoType.DAO,
                expected: WorkspaceAccountType.DAO,
            },
            {
                type: WorkspaceAccountInfoType.SAFE,
                expected: WorkspaceAccountType.SAFE,
            },
        ])(
            'returns $expected for an available $type',
            async ({ type, expected }) => {
                resolveAccountSpy.mockResolvedValue({
                    accountInfo: buildInfo({ type }),
                    accountState:
                        type === WorkspaceAccountInfoType.DAO
                            ? WorkspaceAccountState.DAO
                            : WorkspaceAccountState.SAFE,
                });

                await expect(
                    workspaceAccountInfoUtils.resolveAccountType(accountId),
                ).resolves.toBe(expected);
                expect(resolveAccountSpy).toHaveBeenCalledWith(accountId);
            },
        );

        it('fails the route with notFound() for an address that is neither a DAO nor a Safe', async () => {
            resolveAccountSpy.mockResolvedValue({
                accountInfo: undefined,
                accountState: WorkspaceAccountState.NOT_FOUND,
            });

            await expect(
                workspaceAccountInfoUtils.resolveAccountType(accountId),
            ).rejects.toThrow('NEXT_HTTP_ERROR_FALLBACK;404');
            expect(notFoundMock).toHaveBeenCalled();
        });

        // The pages branch on the type, so an account the lookup cannot place must not reach them.
        it.each([
            {
                accountInfo: undefined,
                accountState: WorkspaceAccountState.UNAVAILABLE,
            },
            {
                accountInfo: buildInfo({
                    type: WorkspaceAccountInfoType.UNKNOWN,
                }),
                accountState: undefined,
            },
        ])(
            'throws when the lookup cannot place the account ($accountState)',
            async (lookup) => {
                resolveAccountSpy.mockResolvedValue(lookup);

                await expect(
                    workspaceAccountInfoUtils.resolveAccountType(accountId),
                ).rejects.toThrow('the account could not be verified');
                expect(notFoundMock).not.toHaveBeenCalled();
            },
        );
    });

    describe('getAccountId', () => {
        it('joins the network and the address of the path, keeping the address casing', () => {
            const address = account.address.toLowerCase();

            expect(
                workspaceAccountInfoUtils.getAccountId({
                    network: Network.ETHEREUM_SEPOLIA,
                    address,
                }),
            ).toEqual(`${Network.ETHEREUM_SEPOLIA}-${address}`);
        });
    });

    describe('resolveDaoAccount', () => {
        const notFoundMock = notFound as jest.MockedFunction<typeof notFound>;
        const resolveAccountTypeSpy = jest.spyOn(
            workspaceAccountInfoUtils,
            'resolveAccountType',
        );

        afterEach(() => {
            resolveAccountTypeSpy.mockReset();
            notFoundMock.mockClear();
        });

        it('resolves for a DAO account', async () => {
            resolveAccountTypeSpy.mockResolvedValue(WorkspaceAccountType.DAO);

            await expect(
                workspaceAccountInfoUtils.resolveDaoAccount(accountId),
            ).resolves.toBeUndefined();
            expect(resolveAccountTypeSpy).toHaveBeenCalledWith(accountId);
            expect(notFoundMock).not.toHaveBeenCalled();
        });

        it('fails the route with notFound() for a Safe account', async () => {
            resolveAccountTypeSpy.mockResolvedValue(WorkspaceAccountType.SAFE);

            await expect(
                workspaceAccountInfoUtils.resolveDaoAccount(accountId),
            ).rejects.toThrow('NEXT_HTTP_ERROR_FALLBACK;404');
        });
    });

    describe('resolveSectionScope', () => {
        const redirectMock = redirect as jest.MockedFunction<typeof redirect>;
        // The lookup itself is covered by `resolveAccount` above.
        const resolveAccountSpy = jest.spyOn(
            workspaceAccountInfoUtils,
            'resolveAccount',
        );

        const mockLookup = (
            accountState: WorkspaceAccountState,
            accountInfo?: IWorkspaceAccountInfo,
        ) => resolveAccountSpy.mockResolvedValue({ accountInfo, accountState });

        afterEach(() => {
            redirectMock.mockClear();
            resolveAccountSpy.mockReset();
        });

        it('resolves "All accounts" without a lookup when the URL has no scope', async () => {
            await expect(
                workspaceAccountInfoUtils.resolveSectionScope('proposals', {
                    ws: 'abc',
                }),
            ).resolves.toBeUndefined();
            expect(resolveAccountSpy).not.toHaveBeenCalled();
            expect(redirectMock).not.toHaveBeenCalled();
        });

        it.each([
            {
                infoType: WorkspaceAccountInfoType.DAO,
                state: WorkspaceAccountState.DAO,
                type: WorkspaceAccountType.DAO,
            },
            {
                infoType: WorkspaceAccountInfoType.SAFE,
                state: WorkspaceAccountState.SAFE,
                type: WorkspaceAccountType.SAFE,
            },
        ])(
            'resolves the $type account the scope names, as the URL spells it',
            async ({ infoType, state, type }) => {
                const lowercaseId = accountId.toLowerCase();
                mockLookup(state, buildInfo({ type: infoType }));

                await expect(
                    workspaceAccountInfoUtils.resolveSectionScope('members', {
                        scope: lowercaseId,
                    }),
                ).resolves.toEqual({
                    accountId: lowercaseId,
                    network: Network.ETHEREUM_SEPOLIA,
                    address: account.address.toLowerCase(),
                    type,
                });
                expect(resolveAccountSpy).toHaveBeenCalledWith(lowercaseId);
                expect(redirectMock).not.toHaveBeenCalled();
            },
        );

        it('drops a scope naming no account, keeping ws and the other parameters', async () => {
            mockLookup(WorkspaceAccountState.NOT_FOUND);

            await expect(
                workspaceAccountInfoUtils.resolveSectionScope('proposals', {
                    ws: 'abc',
                    scope: 'not-an-account',
                    proposals: 'active',
                }),
            ).rejects.toThrow('NEXT_REDIRECT');
            expect(redirectMock).toHaveBeenCalledWith(
                '/proposals?proposals=active&ws=abc',
            );
        });

        it('keeps the repeated parameters when dropping the scope', async () => {
            mockLookup(WorkspaceAccountState.NOT_FOUND);

            await expect(
                workspaceAccountInfoUtils.resolveSectionScope('members', {
                    scope: accountId,
                    filter: ['a', 'b'],
                }),
            ).rejects.toThrow('NEXT_REDIRECT');
            expect(redirectMock).toHaveBeenCalledWith(
                '/members?filter=a&filter=b',
            );
        });

        it('throws, for the error boundary, when the lookup cannot place the account', async () => {
            mockLookup(WorkspaceAccountState.UNAVAILABLE);

            await expect(
                workspaceAccountInfoUtils.resolveSectionScope('assets', {
                    scope: accountId,
                }),
            ).rejects.toThrow('the account in scope could not be verified');
            expect(redirectMock).not.toHaveBeenCalled();
        });

        it('sends an account whose type lacks the section to its overview, keeping ws and scope only', async () => {
            mockLookup(
                WorkspaceAccountState.SAFE,
                buildInfo({ type: WorkspaceAccountInfoType.SAFE }),
            );

            await expect(
                workspaceAccountInfoUtils.resolveSectionScope('proposals', {
                    ws: 'abc',
                    scope: accountId,
                    proposals: 'active',
                }),
            ).rejects.toThrow('NEXT_REDIRECT');
            expect(redirectMock).toHaveBeenCalledWith(
                `/overview?ws=abc&scope=${accountId}`,
            );
        });
    });
});
