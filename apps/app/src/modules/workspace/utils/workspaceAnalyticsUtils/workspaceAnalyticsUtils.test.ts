import { Network } from '@/shared/api/daoService';
import { generateDao } from '@/shared/testUtils';
import { plausibleAnalyticsUtils } from '@/shared/utils/plausibleAnalyticsUtils';
import {
    type IWorkspaceAccount,
    WorkspaceAccountType,
} from '../../api/workspaceService';
import { WorkspaceTodoType } from '../../hooks/useWorkspaceTodoData';
import { workspaceAnalyticsUtils } from './workspaceAnalyticsUtils';

describe('workspaceAnalytics utils', () => {
    const trackSpy = jest.spyOn(plausibleAnalyticsUtils, 'track');

    const buildAccount = (address: string): IWorkspaceAccount => ({
        id: `${Network.ETHEREUM_MAINNET}-${address}`,
        type: WorkspaceAccountType.SAFE,
        address,
        network: Network.ETHEREUM_MAINNET,
    });

    const existing = buildAccount('0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5');
    const created = buildAccount('0x1F01e6fe406295c9fe42189A2ef999636a04132a');

    beforeEach(() => {
        trackSpy.mockImplementation(() => undefined);
    });

    afterEach(() => {
        trackSpy.mockReset();
    });

    describe('trackAccountAddStart', () => {
        it('tracks the method and the number of accounts', () => {
            workspaceAnalyticsUtils.trackAccountAddStart('external', 1);
            expect(trackSpy).toHaveBeenCalledWith('account_add_start', {
                method: 'external',
                count: 1,
            });
        });

        it('tracks nothing for no account', () => {
            workspaceAnalyticsUtils.trackAccountAddStart('existing', 0);
            expect(trackSpy).not.toHaveBeenCalled();
        });
    });

    describe('trackSelectionAddStart', () => {
        it('counts the selected accounts not created in the dialog', () => {
            workspaceAnalyticsUtils.trackSelectionAddStart(
                [existing, created],
                new Set([created.id]),
            );
            expect(trackSpy).toHaveBeenCalledWith('account_add_start', {
                method: 'existing',
                count: 1,
            });
        });
    });

    describe('trackSelectionAdded', () => {
        it('tracks one event per account, created ones by method create, with the account and the workspace only as private props', () => {
            workspaceAnalyticsUtils.trackSelectionAdded(
                [existing, created],
                new Set([created.id]),
                'ws-1',
            );
            expect(trackSpy.mock.calls).toEqual([
                [
                    'account_add_success',
                    {
                        method: 'existing',
                        accountType: 'safe',
                        network: Network.ETHEREUM_MAINNET,
                    },
                    {
                        targetNetwork: Network.ETHEREUM_MAINNET,
                        targetAddress: existing.address,
                        targetWorkspaceId: 'ws-1',
                    },
                ],
                [
                    'account_add_success',
                    {
                        method: 'create',
                        accountType: 'safe',
                        network: Network.ETHEREUM_MAINNET,
                    },
                    {
                        targetNetwork: Network.ETHEREUM_MAINNET,
                        targetAddress: created.address,
                        targetWorkspaceId: 'ws-1',
                    },
                ],
            ]);
        });
    });

    describe('trackTodoClick', () => {
        it('sends the DAO of a proposal, never the hash of its creation', () => {
            const dao = generateDao({
                address: '0x0000000000000000000000000000000000000001',
                transactionHash: `0x${'1'.repeat(64)}`,
            });
            workspaceAnalyticsUtils.trackTodoClick(
                {
                    type: WorkspaceTodoType.PROPOSAL,
                    dao,
                    proposal: {} as never,
                },
                'preview',
            );
            expect(trackSpy).toHaveBeenCalledWith(
                'todo_click',
                { todoType: 'proposal', source: 'preview' },
                { targetNetwork: dao.network, targetAddress: dao.address },
            );
        });

        it('sends the Safe and the hash of a Safe transaction', () => {
            const safeTxHash = `0x${'2'.repeat(64)}`;
            workspaceAnalyticsUtils.trackTodoClick(
                {
                    type: WorkspaceTodoType.TRANSACTION,
                    account: existing,
                    safeInfo: {} as never,
                    transaction: { safeTxHash } as never,
                    hasNonceRival: false,
                },
                'list',
            );
            expect(trackSpy).toHaveBeenCalledWith(
                'todo_click',
                { todoType: 'transaction', source: 'list' },
                {
                    targetNetwork: existing.network,
                    targetAddress: existing.address,
                    safeTxHash,
                },
            );
        });
    });
});
