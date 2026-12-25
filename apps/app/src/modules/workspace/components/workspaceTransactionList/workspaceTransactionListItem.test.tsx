import * as GovUiKit from '@aragon/gov-ui-kit';
import { QueryClient } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { TransactionSide } from '@/modules/finance/api/financeService';
import * as transactionExecutionDetails from '@/modules/finance/components/transactionExecutionDetails';
import { generateToken } from '@/modules/finance/testUtils';
import * as safeExecutionDetails from '@/modules/safe/components/safeExecutionDetails';
import * as safeTransactionSimulation from '@/modules/safe/components/safeTransactionSimulation';
import * as safeTransactionVoting from '@/modules/safe/components/safeTransactionVoting';
import { safeQueueReadLimit } from '@/modules/safe/constants/safeQueries';
import { safeTransactionUtils } from '@/modules/safe/utils/safeTransactionUtils';
import { generateSafeMultisigTransaction } from '@/plugins/safeMultisigPlugin/testUtils';
import { Network, PluginInterfaceType } from '@/shared/api/daoService';
import * as safeService from '@/shared/api/safeService';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import {
    generateDao,
    generateDaoPlugin,
    generateReactQueryResultSuccess,
    generateReactQueryResultSuccessWithData,
} from '@/shared/testUtils';
import { AddressBookWrapper } from '@/shared/testUtils/addressBookTestUtils';
import { generateSafeQueueResponse } from '@/shared/testUtils/generators/safeResponse';
import { WorkspaceAccountType } from '../../api/workspaceService';
import {
    generateWorkspaceAccount,
    generateWorkspacePendingTransaction,
    generateWorkspaceTransaction,
} from '../../testUtils';
import {
    type IWorkspaceTransactionListItemProps,
    WorkspaceTransactionListItem,
} from './workspaceTransactionListItem';

describe('<WorkspaceTransactionListItem /> component', () => {
    const assetTransferSpy = jest.spyOn(GovUiKit, 'AssetTransfer');
    const transactionExecutionDetailsSpy = jest.spyOn(
        transactionExecutionDetails,
        'TransactionExecutionDetails',
    );
    const safeExecutionDetailsSpy = jest.spyOn(
        safeExecutionDetails,
        'SafeExecutionDetails',
    );
    const safeTransactionVotingSpy = jest.spyOn(
        safeTransactionVoting,
        'SafeTransactionVoting',
    );
    const safeTransactionSimulationSpy = jest.spyOn(
        safeTransactionSimulation,
        'SafeTransactionSimulation',
    );
    const isRejectionSpy = jest.spyOn(safeTransactionUtils, 'isRejection');
    const useSafePendingTransactionsSpy = jest.spyOn(
        safeService,
        'useSafePendingTransactions',
    );
    const useSafePendingTransactionSpy = jest.spyOn(
        safeService,
        'useSafePendingTransaction',
    );

    const mockQueue = (
        results: safeService.ISafeMultisigTransaction[],
        next: string | null = null,
    ) =>
        useSafePendingTransactionsSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateSafeQueueResponse({ results, next }),
            }),
        );

    beforeEach(() => {
        isRejectionSpy.mockReturnValue(false);
        mockQueue([]);
        useSafePendingTransactionSpy.mockReturnValue(
            generateReactQueryResultSuccessWithData(null),
        );
        assetTransferSpy.mockReturnValue(<div>asset-transfer</div>);
        transactionExecutionDetailsSpy.mockReturnValue(
            <div>execution-detail</div>,
        );
        safeExecutionDetailsSpy.mockReturnValue(
            <div>safe-execution-detail</div>,
        );
        safeTransactionVotingSpy.mockReturnValue(
            <div>safe-transaction-voting</div>,
        );
        safeTransactionSimulationSpy.mockReturnValue(
            <div>safe-transaction-simulation</div>,
        );
    });

    afterEach(() => {
        isRejectionSpy.mockReset();
        useSafePendingTransactionsSpy.mockReset();
        useSafePendingTransactionSpy.mockReset();
        assetTransferSpy.mockReset();
        transactionExecutionDetailsSpy.mockReset();
        safeExecutionDetailsSpy.mockReset();
        safeTransactionVotingSpy.mockReset();
        safeTransactionSimulationSpy.mockReset();
    });

    const createTestComponent = (
        props?: Partial<IWorkspaceTransactionListItemProps>,
    ) => {
        const completeProps: IWorkspaceTransactionListItemProps = {
            transaction: generateWorkspaceTransaction(),
            value: 'transaction-0',
            index: 0,
            ...props,
        };

        return (
            <GovUiKit.GukModulesProvider>
                <GovUiKit.Accordion.Container isMulti={true}>
                    <WorkspaceTransactionListItem {...completeProps} />
                </GovUiKit.Accordion.Container>
            </GovUiKit.GukModulesProvider>
        );
    };

    it('renders a received transfer with its token amount', () => {
        const transaction = generateWorkspaceTransaction({
            side: TransactionSide.DEPOSIT,
            value: '10',
            token: generateToken({ symbol: 'USDC' }),
        });

        render(createTestComponent({ transaction }));

        expect(
            screen.getByRole('button', { name: /Received/ }),
        ).toBeInTheDocument();
        expect(screen.getByText('10 USDC')).toBeInTheDocument();
    });

    it('renders a sent transfer', () => {
        const transaction = generateWorkspaceTransaction({
            side: TransactionSide.WITHDRAW,
        });

        render(createTestComponent({ transaction }));

        expect(
            screen.getByRole('button', { name: /Sent/ }),
        ).toBeInTheDocument();
    });

    it('expands a transfer to the transferred asset', async () => {
        const token = generateToken({
            address: '0x95ad61b0a150d79219dcf64e1e6cc01f0b64c4ce',
            name: 'Shiba Inu',
            symbol: 'SHIB',
            logo: 'shib-logo.png',
            priceUsd: '0.5',
        });
        const transaction = generateWorkspaceTransaction({
            side: TransactionSide.WITHDRAW,
            network: Network.ETHEREUM_SEPOLIA,
            value: '12',
            token,
            fromAddress: '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5',
            toAddress: '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419',
        });

        render(createTestComponent({ transaction }));

        expect(screen.queryByText('asset-transfer')).not.toBeInTheDocument();

        await userEvent.click(screen.getByRole('button', { name: /Sent/ }));

        expect(screen.getByText('asset-transfer')).toBeInTheDocument();
        expect(assetTransferSpy).toHaveBeenCalledWith(
            {
                assetAddress: token.address,
                assetAmount: '12',
                assetFiatPrice: '0.5',
                assetIconSrc: 'shib-logo.png',
                assetName: 'Shiba Inu',
                assetSymbol: 'SHIB',
                chainId: networkDefinitions[Network.ETHEREUM_SEPOLIA].id,
                recipient: { address: transaction.toAddress },
                sender: { address: transaction.fromAddress },
            },
            undefined,
        );
    });

    it('labels a received transfer with the name of the account it reached', () => {
        const transaction = generateWorkspaceTransaction({
            side: TransactionSide.DEPOSIT,
        });
        const account = generateWorkspaceAccount({
            type: WorkspaceAccountType.SAFE,
        });

        render(
            <AddressBookWrapper names={{ [account.address]: 'Treasury Safe' }}>
                {createTestComponent({ transaction, account })}
            </AddressBookWrapper>,
        );

        expect(
            screen.getByRole('button', {
                name: /^Received app\.workspace\.workspaceTransactionList\.item\.receivedAt \(account=Treasury Safe\)/,
            }),
        ).toBeInTheDocument();
    });

    it('labels a sent transfer of a DAO account with the name of its DAO', () => {
        const transaction = generateWorkspaceTransaction({
            side: TransactionSide.WITHDRAW,
        });

        render(
            createTestComponent({
                transaction,
                account: generateWorkspaceAccount(),
                dao: generateDao({ name: 'Meridian DAO' }),
            }),
        );

        expect(
            screen.getByRole('button', {
                name: /^Sent app\.workspace\.workspaceTransactionList\.item\.sentFrom \(account=Meridian DAO\)/,
            }),
        ).toBeInTheDocument();
    });

    it('labels a transfer of an account without a name with its truncated address', () => {
        const transaction = generateWorkspaceTransaction({
            side: TransactionSide.DEPOSIT,
            account: {
                network: Network.ETHEREUM_MAINNET,
                address: '0x4E1b7a9C3D52f0e8A6c94B27d1F03e5A8b6c9D21',
            },
        });

        render(createTestComponent({ transaction }));

        expect(
            screen.getByRole('button', {
                name: /receivedAt \(account=0x4E1b…9D21\)/,
            }),
        ).toBeInTheDocument();
    });

    it('titles a DAO execution without proposal by its DAO alone, next to its executed status', () => {
        const plugin = generateDaoPlugin({
            interfaceType: PluginInterfaceType.MULTISIG,
            subdomain: 'multisig',
            name: 'Core council',
        });
        const dao = generateDao({ name: 'Meridian DAO', plugins: [plugin] });
        const transaction = generateWorkspaceTransaction({
            side: TransactionSide.EXECUTION,
            source: 'multisig',
            actionCount: 2,
        });

        render(createTestComponent({ transaction, dao }));

        const header = screen.getByRole('button', { name: /status\.executed/ });
        expect(header).toHaveTextContent('Meridian DAO');
        expect(header).toHaveTextContent(
            'app.workspace.workspaceTransactionList.item.status.executed',
        );
        expect(header).not.toHaveTextContent(/Executed/);
        expect(header).not.toHaveTextContent('2 actions');
    });

    it('titles the executions of a DAO with its name and the proposal key, which tells its processes apart', () => {
        const dao = generateDao({ name: 'Meridian DAO' });
        const buildExecution = (id: string, proposalSlug: string) =>
            generateWorkspaceTransaction({
                id,
                side: TransactionSide.EXECUTION,
                source: 'multisig',
                proposalSlug,
            });

        render(
            <GovUiKit.GukModulesProvider>
                <GovUiKit.Accordion.Container isMulti={true}>
                    <WorkspaceTransactionListItem
                        dao={dao}
                        index={0}
                        transaction={buildExecution('first', 'multisig-3')}
                        value="first"
                    />
                    <WorkspaceTransactionListItem
                        dao={dao}
                        index={1}
                        transaction={buildExecution('second', 'council-3')}
                        value="second"
                    />
                </GovUiKit.Accordion.Container>
            </GovUiKit.GukModulesProvider>,
        );

        expect(
            screen.getByRole('button', { name: /^Meridian DAO MULTISIG-3/ }),
        ).toBeInTheDocument();
        expect(
            screen.getByRole('button', { name: /^Meridian DAO COUNCIL-3/ }),
        ).toBeInTheDocument();
    });

    it('renders an executed Safe transaction with its account initials, nonce and account name', () => {
        const transaction = generateWorkspaceTransaction({
            side: TransactionSide.EXECUTION,
            safeTxHash: '0xff54',
            nonce: '21',
        });

        const account = generateWorkspaceAccount({
            type: WorkspaceAccountType.SAFE,
        });
        render(
            <AddressBookWrapper names={{ [account.address]: 'Treasury Safe' }}>
                {createTestComponent({ transaction, account })}
            </AddressBookWrapper>,
        );

        const header = screen.getByRole('button', {
            name: /Treasury Safe TS-21/,
        });
        expect(header).toHaveTextContent(
            'app.workspace.workspaceTransactionList.item.status.executed',
        );
    });

    it('labels a Safe transaction as failed when what it was meant to do failed, even though it is executed', () => {
        const transaction = generateWorkspaceTransaction({
            side: TransactionSide.EXECUTION,
            safeTxHash: '0xff54',
            nonce: '21',
            isSuccessful: false,
        });
        const account = generateWorkspaceAccount({
            type: WorkspaceAccountType.SAFE,
        });
        render(createTestComponent({ transaction, account }));

        const header = screen.getByRole('button', { name: /status\.failed/ });
        expect(header).not.toHaveTextContent(/status\.executed/);
    });

    it('renders a pending Safe transaction with its submission date and active status', () => {
        const submittedAt = 1_793_804_572;
        const transaction = generateWorkspacePendingTransaction({
            nonce: '22',
            submittedAt,
            confirmations: 1,
            confirmationsRequired: 2,
        });

        const account = generateWorkspaceAccount({
            type: WorkspaceAccountType.SAFE,
        });
        render(
            <AddressBookWrapper names={{ [account.address]: 'Treasury Safe' }}>
                {createTestComponent({ transaction, account })}
            </AddressBookWrapper>,
        );

        const header = screen.getByRole('button', {
            name: /Treasury Safe TS-22/,
        });
        expect(header).toHaveTextContent(
            'app.workspace.workspaceTransactionList.item.status.active',
        );
        expect(header).toHaveTextContent(
            GovUiKit.formatterUtils.formatDate(submittedAt * 1000, {
                format: GovUiKit.DateFormat.YEAR_MONTH_DAY_TIME,
            })!,
        );
    });

    it('renders a pending Safe transaction with enough confirmations as executable', () => {
        const transaction = generateWorkspacePendingTransaction({
            confirmations: 2,
            confirmationsRequired: 2,
        });

        render(
            createTestComponent({
                transaction,
                account: generateWorkspaceAccount({
                    type: WorkspaceAccountType.SAFE,
                }),
            }),
        );

        expect(screen.getByRole('button')).toHaveTextContent(
            'app.workspace.workspaceTransactionList.item.status.executable',
        );
    });

    it('expands a pending Safe transaction to its detail read from the Safe, whatever its account type', async () => {
        const transaction = generateWorkspacePendingTransaction({
            safeTxHash: '0x2632',
        });

        render(createTestComponent({ transaction }));

        await userEvent.click(screen.getByRole('button'));

        expect(safeExecutionDetailsSpy).toHaveBeenCalledWith(
            {
                isRejection: false,
                safeAddress: transaction.account.address,
                safeTxHash: '0x2632',
                transaction,
            },
            undefined,
        );
        expect(transactionExecutionDetailsSpy).not.toHaveBeenCalled();
    });

    it('lists the rejection of a Safe nonce as one, with no simulation and no actions to read', async () => {
        isRejectionSpy.mockReturnValue(true);
        const transaction = generateWorkspacePendingTransaction({
            network: Network.ETHEREUM_SEPOLIA,
            safeTxHash: '0x2632',
            nonce: '22',
        });

        render(createTestComponent({ transaction }));

        expect(isRejectionSpy).toHaveBeenCalledWith({
            safeTxHash: '0x2632',
            nonce: '22',
            safeAddress: transaction.account.address,
            chainId: networkDefinitions[Network.ETHEREUM_SEPOLIA].id,
        });

        const header = screen.getByRole('button');
        expect(header).toHaveTextContent(
            /workspaceTransactionList.item.rejection \(date=/,
        );

        await userEvent.click(header);

        expect(screen.getByText('safe-transaction-voting')).toBeInTheDocument();
        expect(
            screen.queryByText('safe-transaction-simulation'),
        ).not.toBeInTheDocument();
        expect(safeExecutionDetailsSpy).toHaveBeenCalledWith(
            expect.objectContaining({ isRejection: true }),
            undefined,
        );
    });

    it('renders the voting card of a pending Safe transaction above its actions', async () => {
        const transaction = generateWorkspacePendingTransaction({
            safeTxHash: '0x2632',
        });

        render(createTestComponent({ transaction }));

        await userEvent.click(screen.getByRole('button'));

        const votingCard = screen.getByText('safe-transaction-voting');
        expect(
            votingCard.compareDocumentPosition(
                screen.getByText('safe-execution-detail'),
            ),
        ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
        expect(safeTransactionVotingSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                network: transaction.network,
                safeAddress: transaction.account.address,
                safeTxHash: '0x2632',
                onSafeStateChange: expect.any(Function),
            }),
            undefined,
        );
    });

    it('renders the simulation of a pending Safe transaction between its voting card and its actions', async () => {
        const transaction = generateWorkspacePendingTransaction({
            safeTxHash: '0x2632',
            actionCount: 3,
        });

        render(createTestComponent({ transaction }));

        await userEvent.click(screen.getByRole('button'));

        const simulation = screen.getByText('safe-transaction-simulation');
        expect(
            screen
                .getByText('safe-transaction-voting')
                .compareDocumentPosition(simulation),
        ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
        expect(
            simulation.compareDocumentPosition(
                screen.getByText('safe-execution-detail'),
            ),
        ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
        expect(safeTransactionSimulationSpy).toHaveBeenCalledWith(
            {
                actionCount: 3,
                network: transaction.network,
                safeAddress: transaction.account.address,
                safeTxHash: '0x2632',
            },
            undefined,
        );
    });

    it('expands an execution to its detail in the context of its DAO', async () => {
        const dao = generateDao();
        const transaction = generateWorkspaceTransaction({
            side: TransactionSide.EXECUTION,
        });

        render(createTestComponent({ transaction, dao }));

        expect(screen.queryByText('execution-detail')).not.toBeInTheDocument();

        await userEvent.click(
            screen.getByRole('button', { name: /status\.executed/ }),
        );

        expect(screen.getByText('execution-detail')).toBeInTheDocument();
        expect(transactionExecutionDetailsSpy).toHaveBeenCalledWith(
            { dao, transaction },
            undefined,
        );
    });

    it('renders an execution without a DAO as a block-explorer row, as its actions cannot be decoded', () => {
        const transaction = generateWorkspaceTransaction({
            side: TransactionSide.EXECUTION,
        });

        render(createTestComponent({ transaction }));

        expect(screen.queryByRole('button')).not.toBeInTheDocument();
        expect(screen.getByRole('link')).toHaveAttribute('target', '_blank');
    });

    it('expands an execution of a Safe account to its detail read from the Safe', async () => {
        const safeAddress = '0xeB88A1D01306Bd9d8442673ee78770f2665B008F';
        const transaction = generateWorkspaceTransaction({
            side: TransactionSide.EXECUTION,
            account: {
                network: Network.ETHEREUM_SEPOLIA,
                address: safeAddress,
            },
            safeTxHash: '0xff54',
        });

        render(
            createTestComponent({
                transaction,
                account: generateWorkspaceAccount({
                    type: WorkspaceAccountType.SAFE,
                }),
            }),
        );

        await userEvent.click(
            screen.getByRole('button', { name: /status\.executed/ }),
        );

        expect(screen.getByText('safe-execution-detail')).toBeInTheDocument();
        expect(safeExecutionDetailsSpy).toHaveBeenCalledWith(
            {
                isRejection: false,
                safeAddress,
                safeTxHash: '0xff54',
                transaction,
            },
            undefined,
        );
        expect(transactionExecutionDetailsSpy).not.toHaveBeenCalled();
        expect(safeTransactionVotingSpy).not.toHaveBeenCalled();
        expect(safeTransactionSimulationSpy).not.toHaveBeenCalled();
    });

    it('renders an execution of a Safe account without a Safe transaction hash as a block-explorer row', () => {
        const transaction = generateWorkspaceTransaction({
            side: TransactionSide.EXECUTION,
        });

        render(
            createTestComponent({
                transaction,
                account: generateWorkspaceAccount({
                    type: WorkspaceAccountType.SAFE,
                }),
            }),
        );

        expect(screen.queryByRole('button')).not.toBeInTheDocument();
        expect(screen.getByRole('link')).toHaveAttribute('target', '_blank');
    });

    it('ignores the Safe transaction hash of an execution of a DAO account', async () => {
        const dao = generateDao();
        const transaction = generateWorkspaceTransaction({
            side: TransactionSide.EXECUTION,
            safeTxHash: '0xff54',
        });

        render(
            createTestComponent({
                transaction,
                dao,
                account: generateWorkspaceAccount({
                    type: WorkspaceAccountType.DAO,
                }),
            }),
        );

        await userEvent.click(
            screen.getByRole('button', { name: /status\.executed/ }),
        );

        expect(screen.getByText('execution-detail')).toBeInTheDocument();
        expect(safeExecutionDetailsSpy).not.toHaveBeenCalled();
    });

    describe('with a queued transaction that needs caution', () => {
        const safeTxHash = '0x2632';
        const queuedTransaction = generateSafeMultisigTransaction({
            safeTxHash,
            operation: 1,
        });

        beforeEach(() => {
            mockQueue([generateSafeMultisigTransaction(), queuedTransaction]);
        });

        const queryWarning = () =>
            screen.queryByRole('img', { name: /externalCode.label/ });

        it('marks the collapsed row and hands the transaction to its actions', async () => {
            const transaction = generateWorkspacePendingTransaction({
                safeTxHash,
            });
            render(createTestComponent({ transaction }));

            expect(queryWarning()).toBeInTheDocument();
            expect(useSafePendingTransactionsSpy).toHaveBeenCalledWith(
                {
                    urlParams: {
                        network: transaction.network,
                        address: transaction.account.address,
                    },
                    queryParams: { limit: safeQueueReadLimit },
                },
                { enabled: true },
            );

            await userEvent.click(screen.getByRole('button'));
            expect(safeExecutionDetailsSpy).toHaveBeenCalledWith(
                expect.objectContaining({ queuedTransaction }),
                undefined,
            );
        });

        it('looks the transaction up on its own when it is past the first page of the queue', () => {
            mockQueue([generateSafeMultisigTransaction()], '100');
            useSafePendingTransactionSpy.mockReturnValue(
                generateReactQueryResultSuccess({ data: queuedTransaction }),
            );
            const transaction = generateWorkspacePendingTransaction({
                safeTxHash,
            });
            render(createTestComponent({ transaction }));

            expect(queryWarning()).toBeInTheDocument();
            expect(useSafePendingTransactionSpy).toHaveBeenCalledWith(
                {
                    urlParams: {
                        network: transaction.network,
                        address: transaction.account.address,
                        safeTxHash,
                    },
                    queryParams: { limit: safeQueueReadLimit },
                },
                { enabled: true },
            );
        });

        it.each([
            {
                reason: 'it is on the first page',
                hash: safeTxHash,
                next: '100',
            },
            {
                reason: 'the queue has no other page',
                hash: '0xother',
                next: null,
            },
        ])(
            'does not look the transaction up on its own when $reason',
            ({ hash, next }) => {
                mockQueue([queuedTransaction], next);
                render(
                    createTestComponent({
                        transaction: generateWorkspacePendingTransaction({
                            safeTxHash: hash,
                        }),
                    }),
                );

                expect(useSafePendingTransactionSpy).toHaveBeenCalledWith(
                    expect.anything(),
                    { enabled: false },
                );
            },
        );

        it('does not mark another transaction of the Safe', () => {
            render(
                createTestComponent({
                    transaction: generateWorkspacePendingTransaction({
                        safeTxHash: '0xother',
                    }),
                }),
            );

            expect(queryWarning()).not.toBeInTheDocument();
        });

        it('neither marks an executed transaction nor reads the queue for it', () => {
            render(
                createTestComponent({
                    transaction: generateWorkspaceTransaction({
                        side: TransactionSide.EXECUTION,
                        safeTxHash,
                    }),
                    account: generateWorkspaceAccount({
                        type: WorkspaceAccountType.SAFE,
                    }),
                }),
            );

            expect(queryWarning()).not.toBeInTheDocument();
            expect(useSafePendingTransactionsSpy).toHaveBeenCalledWith(
                expect.anything(),
                { enabled: false },
            );
        });
    });

    describe('after a Safe state change', () => {
        const invalidateQueriesSpy = jest.spyOn(
            QueryClient.prototype,
            'invalidateQueries',
        );

        beforeEach(() => {
            jest.useFakeTimers();
            invalidateQueriesSpy.mockResolvedValue();
        });

        afterEach(() => {
            jest.useRealTimers();
            invalidateQueriesSpy.mockReset();
        });

        const expandAndChangeSafeState = async (
            change:
                | 'onSafeStateChange'
                | 'onRejectionSigned' = 'onSafeStateChange',
        ) => {
            const user = userEvent.setup({
                advanceTimers: jest.advanceTimersByTime,
            });
            await user.click(screen.getByRole('button'));
            const votingProps = safeTransactionVotingSpy.mock.calls[0][0];
            act(() => votingProps[change]?.());
            invalidateQueriesSpy.mockClear();
        };

        it('refreshes the transactions until the row reflects the change', async () => {
            const transaction = generateWorkspacePendingTransaction({
                confirmations: 1,
            });
            const { rerender } = render(createTestComponent({ transaction }));
            await expandAndChangeSafeState();

            act(() => jest.advanceTimersByTime(4000));
            expect(invalidateQueriesSpy).toHaveBeenCalledTimes(2);

            rerender(
                createTestComponent({
                    transaction: { ...transaction, confirmations: 2 },
                }),
            );
            act(() => jest.advanceTimersByTime(4000));
            expect(invalidateQueriesSpy).toHaveBeenCalledTimes(2);
        });

        it('keeps refreshing after a confirmation or an execution when only the nonce rivals of the row change', async () => {
            const transaction = generateWorkspacePendingTransaction();
            const { rerender } = render(
                createTestComponent({
                    transaction,
                    nonceRivalsState: '0xdef:1',
                }),
            );
            await expandAndChangeSafeState();

            // The Safe sync drops the rival before the execution of the row is indexed.
            rerender(createTestComponent({ transaction }));
            act(() => jest.advanceTimersByTime(4000));
            expect(invalidateQueriesSpy).toHaveBeenCalledTimes(2);
        });

        it('refreshes the transactions after a rejection until the nonce rivals of the row reflect it', async () => {
            const transaction = generateWorkspacePendingTransaction();
            const { rerender } = render(createTestComponent({ transaction }));
            await expandAndChangeSafeState('onRejectionSigned');

            act(() => jest.advanceTimersByTime(4000));
            expect(invalidateQueriesSpy).toHaveBeenCalledTimes(2);

            rerender(
                createTestComponent({
                    transaction,
                    nonceRivalsState: '0xdef:1',
                }),
            );
            act(() => jest.advanceTimersByTime(4000));
            expect(invalidateQueriesSpy).toHaveBeenCalledTimes(2);

            // The rival leaving the list brings the row back to the state it was awaited from.
            rerender(createTestComponent({ transaction }));
            act(() => jest.advanceTimersByTime(4000));
            expect(invalidateQueriesSpy).toHaveBeenCalledTimes(2);
        });

        it('stops refreshing the transactions when the row never reflects the change', async () => {
            const transaction = generateWorkspacePendingTransaction();
            render(createTestComponent({ transaction }));
            await expandAndChangeSafeState();

            act(() => jest.advanceTimersByTime(5 * 60_000));
            expect(invalidateQueriesSpy).toHaveBeenCalledTimes(60);
        });
    });
});
