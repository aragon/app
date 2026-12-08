import { GukModulesProvider } from '@aragon/gov-ui-kit';
import type * as ReactQuery from '@tanstack/react-query';
import { useQueryClient } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { act, type ReactNode } from 'react';
import * as useWalletAccountHook from '@/modules/application/hooks/useWalletAccount';
import * as DaoService from '@/shared/api/daoService';
import { Network, PluginInterfaceType } from '@/shared/api/daoService';
import type { IDialogLocation } from '@/shared/components/dialogProvider';
import {
    type ITransactionDialogProps,
    TransactionDialog,
} from '@/shared/components/transactionDialog';
import { DaoRouteContext } from '@/shared/hooks/useDaoRoute';
import {
    generateDao,
    generateDaoPlugin,
    generateReactQueryResultSuccess,
} from '@/shared/testUtils';
import { GovernanceServiceKey } from '../../api/governanceService';
import { generateProposal } from '../../testUtils';
import { type IVoteDialogParams, VoteDialog } from './voteDialog';

jest.mock('@tanstack/react-query', () => {
    const actual = jest.requireActual<typeof ReactQuery>(
        '@tanstack/react-query',
    );
    return {
        ...actual,
        useQueryClient: jest.fn(),
    };
});

jest.mock('@/shared/components/transactionDialog', () => {
    const actual = jest.requireActual<
        typeof import('@/shared/components/transactionDialog')
    >('@/shared/components/transactionDialog');
    return {
        ...actual,
        TransactionDialog: jest.fn((props: { children: ReactNode }) => (
            <div data-testid="transaction-dialog">{props.children}</div>
        )),
    };
});

jest.mock('next/navigation', () => ({
    ...jest.requireActual('next/navigation'),
    useRouter: jest.fn(() => ({ refresh: jest.fn() })),
}));

describe('<VoteDialog />', () => {
    const useWalletAccountSpy = jest.spyOn(
        useWalletAccountHook,
        'useWalletAccount',
    );
    const useDaoSpy = jest.spyOn(DaoService, 'useDao');
    const invalidateQueries = jest.fn();

    beforeEach(() => {
        useWalletAccountSpy.mockReturnValue({
            address: '0x1111111111111111111111111111111111111111',
            chainId: 1,
            isConnecting: false,
            isReconnecting: false,
        });
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: generateDao() }),
        );
        (useQueryClient as jest.Mock).mockReturnValue({ invalidateQueries });
    });

    afterEach(() => {
        useWalletAccountSpy.mockReset();
        useDaoSpy.mockReset();
        invalidateQueries.mockReset();
        (TransactionDialog as jest.Mock).mockClear();
    });

    const generateDialogLocation = (
        params?: Partial<IVoteDialogParams>,
    ): IDialogLocation<IVoteDialogParams> => ({
        id: 'test',
        params: {
            daoId: 'test-dao',
            plugin: generateDaoPlugin(),
            proposal: generateProposal(),
            vote: { label: 'yes', value: 1 },
            ...params,
        },
    });

    const createTestComponent = (
        location: IDialogLocation<IVoteDialogParams>,
    ) => (
        <GukModulesProvider>
            <VoteDialog location={location} />
        </GukModulesProvider>
    );

    it('preserves vote-list invalidation and notifies the caller after indexing', () => {
        const onIndexed = jest.fn();
        const onSuccess = jest.fn();
        const location = generateDialogLocation({ onIndexed, onSuccess });

        render(createTestComponent(location));

        const transactionDialogProps = (TransactionDialog as jest.Mock).mock
            .calls[0][0] as ITransactionDialogProps;

        expect(transactionDialogProps.onSuccess).toBe(onSuccess);

        act(() => {
            transactionDialogProps.onIndexed?.({ slug: undefined });
        });

        expect(invalidateQueries).toHaveBeenCalledWith({
            queryKey: [GovernanceServiceKey.VOTE_LIST],
        });
        expect(onIndexed).toHaveBeenCalledTimes(1);
        expect(invalidateQueries.mock.invocationCallOrder[0]).toBeLessThan(
            onIndexed.mock.invocationCallOrder[0],
        );
    });

    it('passes the DAO of the proposal as analytics private props', () => {
        const proposal = generateProposal({
            network: Network.ETHEREUM_SEPOLIA,
            daoAddress: '0x1234567890123456789012345678901234567890',
        });
        render(createTestComponent(generateDialogLocation({ proposal })));

        const { analytics } = (TransactionDialog as jest.Mock).mock
            .calls[0][0] as ITransactionDialogProps;

        expect(analytics?.privateProps).toEqual({
            targetNetwork: Network.ETHEREUM_SEPOLIA,
            targetAddress: proposal.daoAddress,
        });
    });

    it('keeps indexing behavior unchanged when the caller omits the callback', () => {
        const location = generateDialogLocation();

        render(createTestComponent(location));

        const transactionDialogProps = (TransactionDialog as jest.Mock).mock
            .calls[0][0] as ITransactionDialogProps;

        expect(() => {
            act(() => {
                transactionDialogProps.onIndexed?.({ slug: undefined });
            });
        }).not.toThrow();
        expect(invalidateQueries).toHaveBeenCalledTimes(1);
    });

    describe('indexing fallback', () => {
        const daoAddress = '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419';
        const pluginAddress = '0x1c8Cae0e29e1a0dc65f0f0E4C74DCE9f9C9F4a2B';
        const plugin = generateDaoPlugin({
            address: pluginAddress,
            slug: 'multisig',
            interfaceType: PluginInterfaceType.MULTISIG,
        });
        const dao = generateDao({
            address: daoAddress,
            network: Network.ETHEREUM_MAINNET,
            plugins: [plugin],
        });
        const workspaceRoute = {
            kind: 'workspace' as const,
            ws: 'workspace-id',
            scope: 'scope-id',
        };

        const getIndexingFallbackUrl = () =>
            (
                (TransactionDialog as jest.Mock).mock.calls.at(
                    -1,
                )[0] as ITransactionDialogProps
            ).indexingFallbackUrl;

        beforeEach(() => {
            useDaoSpy.mockReturnValue(
                generateReactQueryResultSuccess({ data: dao }),
            );
        });
        const proposal = generateProposal({
            pluginAddress,
            incrementalId: 3,
            daoAddress,
            network: Network.ETHEREUM_MAINNET,
        });

        it('leads to the proposal on the DAO page outside a workspace', () => {
            render(
                createTestComponent(
                    generateDialogLocation({ plugin, proposal }),
                ),
            );
            expect(getIndexingFallbackUrl()).toEqual(
                `/dao/${Network.ETHEREUM_MAINNET}/${daoAddress}/proposals/MULTISIG-3`,
            );
        });

        it('leads to the proposal on its account page inside the workspace the dialog was opened in', () => {
            render(
                <DaoRouteContext.Provider value={workspaceRoute}>
                    {createTestComponent(
                        generateDialogLocation({ plugin, proposal }),
                    )}
                </DaoRouteContext.Provider>,
            );
            expect(getIndexingFallbackUrl()).toEqual(
                `/account/${Network.ETHEREUM_MAINNET}/${daoAddress}/proposals/MULTISIG-3?ws=workspace-id&scope=scope-id`,
            );
        });
    });
});
