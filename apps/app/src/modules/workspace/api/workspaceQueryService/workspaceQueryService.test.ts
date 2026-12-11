import { Network } from '@/shared/api/daoService';
import {
    generateWorkspaceMember,
    generateWorkspaceQueryResponse,
    generateWorkspaceTransaction,
} from '../../testUtils';
import type { IWorkspaceAssetListResponse } from './domain';
import {
    WorkspaceAccountInfoStatus,
    WorkspaceAccountInfoType,
    WorkspaceAccountValuationStatus,
    WorkspaceTrackStatus,
} from './domain';
import { workspaceQueryService } from './workspaceQueryService';
import type {
    IGetWorkspaceAssetListParams,
    IGetWorkspaceMemberListParams,
    IGetWorkspaceTodoParams,
    IGetWorkspaceTransactionsParams,
} from './workspaceQueryService.api';

describe('workspaceQuery service', () => {
    const address = '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5';
    const account = { network: Network.ETHEREUM_SEPOLIA, address };

    const requestSpy = jest.spyOn(workspaceQueryService, 'request');

    afterEach(() => {
        requestSpy.mockReset();
    });

    describe('getAccounts', () => {
        it('posts the accounts to the v2 workspace accounts endpoint and unwraps the response', async () => {
            const accountInfo = {
                ...account,
                type: WorkspaceAccountInfoType.DAO,
                status: WorkspaceAccountInfoStatus.AVAILABLE,
                indexed: true,
                name: 'Demo DAO',
            };
            requestSpy.mockResolvedValue({ data: [accountInfo] });

            const params = { body: { accounts: [account] } };
            const result = await workspaceQueryService.getAccounts(params);

            expect(requestSpy).toHaveBeenCalledWith(
                '/v2/workspaces/query/accounts',
                params,
                { method: 'POST' },
            );
            expect(result).toEqual([accountInfo]);
        });
    });

    describe('getAccountValuations', () => {
        it('posts the accounts to the v2 workspace valuations endpoint and unwraps the response', async () => {
            const valuation = {
                ...account,
                status: WorkspaceAccountValuationStatus.AVAILABLE,
                tvl: { usd: '1234.50', asOf: '2026-12-11T10:00:00.000Z' },
            };
            requestSpy.mockResolvedValue({ data: [valuation] });

            const params = { body: { accounts: [account] } };
            const result =
                await workspaceQueryService.getAccountValuations(params);

            expect(requestSpy).toHaveBeenCalledWith(
                '/v2/workspaces/query/valuations',
                params,
                { method: 'POST' },
            );
            expect(result).toEqual([valuation]);
        });
    });

    describe('trackAccounts', () => {
        it('posts the accounts to the v2 workspace track endpoint and unwraps the response', async () => {
            const trackResult = {
                ...account,
                status: WorkspaceTrackStatus.REGISTERED,
            };
            requestSpy.mockResolvedValue({ data: [trackResult] });

            const params = { body: { accounts: [account] } };
            const result = await workspaceQueryService.trackAccounts(params);

            expect(requestSpy).toHaveBeenCalledWith(
                '/v2/workspaces/track',
                params,
                { method: 'POST' },
            );
            expect(result).toEqual([trackResult]);
        });
    });

    describe('getTransactions', () => {
        const accounts = [
            {
                network: Network.ETHEREUM_SEPOLIA,
                address: '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5',
            },
        ];

        it('posts the accounts to the v2 workspace transactions endpoint and returns the response', async () => {
            const transactions = generateWorkspaceQueryResponse({
                data: [generateWorkspaceTransaction()],
            });
            requestSpy.mockResolvedValue(transactions);

            const params: IGetWorkspaceTransactionsParams = {
                body: { accounts, pagination: { pageSize: 20 } },
            };
            const result = await workspaceQueryService.getTransactions(params);

            expect(requestSpy).toHaveBeenCalledWith(
                '/v2/workspaces/query/transactions',
                params,
                { method: 'POST' },
            );
            expect(result).toEqual(transactions);
        });
    });

    describe('getAssetList', () => {
        it('posts the accounts to the v2 workspace assets endpoint', async () => {
            const response = { data: [], metadata: {}, coverage: [] };
            requestSpy.mockResolvedValue(response);

            const params: IGetWorkspaceAssetListParams = {
                body: { accounts: [account], pagination: { pageSize: 20 } },
            };
            const result = await workspaceQueryService.getAssetList(params);

            expect(requestSpy).toHaveBeenCalledWith(
                '/v2/workspaces/query/assets',
                params,
                { method: 'POST' },
            );
            expect(result).toEqual(response);
        });
    });

    describe('getMemberList', () => {
        it('posts the accounts to the v2 workspace members endpoint and returns the response', async () => {
            const members = generateWorkspaceQueryResponse({
                data: [generateWorkspaceMember()],
            });
            requestSpy.mockResolvedValue(members);

            const params: IGetWorkspaceMemberListParams = {
                body: { accounts: [account], pagination: { pageSize: 18 } },
            };
            const result = await workspaceQueryService.getMemberList(params);

            expect(requestSpy).toHaveBeenCalledWith(
                '/v2/workspaces/query/members',
                params,
                { method: 'POST' },
            );
            expect(result).toEqual(members);
        });
    });

    describe('getTodo', () => {
        it('posts the accounts and the member address to the v2 workspace to-do endpoint and returns the response', async () => {
            const todo = {
                proposals: [],
                transactions: [],
                coverage: [],
                partial: false,
            };
            requestSpy.mockResolvedValue(todo);

            const params: IGetWorkspaceTodoParams = {
                body: { accounts: [account], memberAddress: '0xMember' },
            };
            const result = await workspaceQueryService.getTodo(params);

            expect(requestSpy).toHaveBeenCalledWith(
                '/v2/workspaces/query/todo',
                params,
                { method: 'POST' },
            );
            expect(result).toEqual(todo);
        });
    });

    describe('getNextBodyPageParams', () => {
        const params: IGetWorkspaceAssetListParams = {
            body: { accounts: [account], pagination: { pageSize: 20 } },
        };

        const buildResponse = (
            metadata?: Partial<IWorkspaceAssetListResponse['metadata']>,
        ): IWorkspaceAssetListResponse => ({
            data: [],
            metadata: {
                page: 1,
                pageSize: 20,
                totalPages: 3,
                totalRecords: 45,
                ...metadata,
            },
            coverage: [],
            partial: false,
        });

        it('increments the page inside the request body, not the query string', () => {
            const result = workspaceQueryService.getNextBodyPageParams(
                buildResponse({ page: 1 }),
                [],
                params,
            );

            expect(result).toEqual({
                body: {
                    ...params.body,
                    pagination: { pageSize: 20, page: 2 },
                },
            });
        });

        it('increments the page of the transactions params as well', () => {
            const transactionsParams: IGetWorkspaceTransactionsParams = {
                body: { accounts: [account], pagination: { pageSize: 20 } },
            };

            const result = workspaceQueryService.getNextBodyPageParams(
                buildResponse({ page: 1 }),
                [],
                transactionsParams,
            );

            expect(result).toEqual({
                body: {
                    ...transactionsParams.body,
                    pagination: { pageSize: 20, page: 2 },
                },
            });
        });

        it('returns undefined on the last page', () => {
            const result = workspaceQueryService.getNextBodyPageParams(
                buildResponse({ page: 3, totalPages: 3 }),
                [],
                params,
            );

            expect(result).toBeUndefined();
        });

        it('returns undefined when the page has no metadata', () => {
            const result = workspaceQueryService.getNextBodyPageParams(
                null,
                [],
                params,
            );

            expect(result).toBeUndefined();
        });
    });
});
