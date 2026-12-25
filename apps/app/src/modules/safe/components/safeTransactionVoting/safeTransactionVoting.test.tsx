import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import * as connectedWalletGuardApi from '@/modules/application/hooks/useConnectedWalletGuard';
import * as walletAccountApi from '@/modules/application/hooks/useWalletAccount';
import {
    generateSafeConfirmation,
    generateSafeMultisigTransaction,
} from '@/plugins/safeMultisigPlugin/testUtils';
import { Network } from '@/shared/api/daoService';
import type { ISafeMultisigTransaction } from '@/shared/api/safeService';
import * as safeService from '@/shared/api/safeService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import {
    generateDialogContext,
    generateReactQueryResultError,
    generateReactQueryResultLoading,
    generateReactQueryResultSuccess,
    generateReactQueryResultSuccessWithData,
} from '@/shared/testUtils';
import { generateSafeInfo } from '@/shared/testUtils/generators/safeInfo';
import {
    generateSafeInfoResponse,
    generateSafeQueueResponse,
} from '@/shared/testUtils/generators/safeResponse';
import { SafeDialogId } from '../../constants/safeDialogId';
import * as contractWalletApi from '../../hooks/useIsContractWallet';
import * as safeOwnerGuard from '../../hooks/useSafeOwnerGuard';
import { safeTransactionUtils } from '../../utils/safeTransactionUtils';
import {
    type ISafeTransactionVotingProps,
    SafeTransactionVoting,
} from './safeTransactionVoting';

describe('<SafeTransactionVoting /> component', () => {
    const ownerOne = '0x1111111111111111111111111111111111111111' as const;
    const ownerTwo = '0x2222222222222222222222222222222222222222';
    const nonOwner = '0x3333333333333333333333333333333333333333' as const;
    const safeAddress = '0x5F2c8A1b9D3e7C4a6B0d2E8f1A3c5B7d9E0f2A4c';
    const safeTxHash = '0xabc';
    const rejectionTxHash = '0xdef';

    const useSafeInfoSpy = jest.spyOn(safeService, 'useSafeInfo');
    const useSafePendingTransactionSpy = jest.spyOn(
        safeService,
        'useSafePendingTransaction',
    );
    const useSafePendingTransactionsSpy = jest.spyOn(
        safeService,
        'useSafePendingTransactions',
    );
    const isRejectionSpy = jest.spyOn(safeTransactionUtils, 'isRejection');
    const useWalletAccountSpy = jest.spyOn(
        walletAccountApi,
        'useWalletAccount',
    );
    const useConnectedWalletGuardSpy = jest.spyOn(
        connectedWalletGuardApi,
        'useConnectedWalletGuard',
    );
    const useIsContractWalletSpy = jest.spyOn(
        contractWalletApi,
        'useIsContractWallet',
    );
    const useSafeOwnerGuardSpy = jest.spyOn(
        safeOwnerGuard,
        'useSafeOwnerGuard',
    );
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');

    const open = jest.fn();
    const checkWalletConnection = jest.fn();
    const checkOwner = jest.fn();

    const mockSafe = (params: {
        transaction?: ISafeMultisigTransaction;
        queue?: ISafeMultisigTransaction[];
        nonce?: string;
        threshold?: number;
    }) => {
        const { transaction, queue = [], nonce = '10', threshold = 2 } = params;

        useSafePendingTransactionsSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateSafeQueueResponse({ results: queue }),
            }),
        );

        useSafeInfoSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateSafeInfoResponse({
                    ...generateSafeInfo({
                        owners: [ownerOne, ownerTwo],
                        threshold,
                        nonce,
                    }),
                }),
            }),
        );
        useSafePendingTransactionSpy.mockReturnValue(
            generateReactQueryResultSuccessWithData(transaction ?? null),
        );
    };

    const mockWallet = (address?: `0x${string}`) =>
        useWalletAccountSpy.mockReturnValue({
            address,
            chainId: 1,
            isConnecting: false,
            isReconnecting: false,
        });

    const generateTransaction = (
        signers: string[],
        nonce = '10',
    ): ISafeMultisigTransaction =>
        generateSafeMultisigTransaction({
            safeTxHash,
            nonce,
            confirmations: signers.map((owner) =>
                generateSafeConfirmation({ owner }),
            ),
        });

    const generateRejection = (
        signers: string[],
        nonce?: string,
    ): ISafeMultisigTransaction => ({
        ...generateTransaction(signers, nonce),
        safeTxHash: rejectionTxHash,
    });

    beforeEach(() => {
        isRejectionSpy.mockImplementation(
            (params) => params.safeTxHash === rejectionTxHash,
        );
        useSafePendingTransactionsSpy.mockReturnValue(
            generateReactQueryResultLoading() as ReturnType<
                typeof safeService.useSafePendingTransactions
            >,
        );
        mockWallet(ownerOne);
        useIsContractWalletSpy.mockReturnValue(false);
        useConnectedWalletGuardSpy.mockReturnValue({
            check: checkWalletConnection,
            result: true,
        });
        checkWalletConnection.mockImplementation(({ onSuccess } = {}) =>
            onSuccess?.(),
        );
        useSafeOwnerGuardSpy.mockReturnValue({ check: checkOwner });
        checkOwner.mockImplementation(({ onSuccess }) => onSuccess());
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));
    });

    afterEach(() => {
        jest.clearAllMocks();
        useSafeInfoSpy.mockReset();
        useSafePendingTransactionSpy.mockReset();
        useSafePendingTransactionsSpy.mockReset();
        isRejectionSpy.mockReset();
    });

    const createTestComponent = (
        props?: Partial<ISafeTransactionVotingProps>,
    ) => {
        const completeProps: ISafeTransactionVotingProps = {
            network: Network.ETHEREUM_SEPOLIA,
            safeAddress,
            safeTxHash,
            ...props,
        };

        return (
            <GukModulesProvider>
                <SafeTransactionVoting {...completeProps} />
            </GukModulesProvider>
        );
    };

    it('renders the breakdown, votes and settings tabs of the transaction', () => {
        mockSafe({ transaction: generateTransaction([ownerTwo]) });
        render(createTestComponent());

        expect(
            screen.getByRole('tab', { name: 'Breakdown' }),
        ).toBeInTheDocument();
        expect(screen.getByRole('tab', { name: 'Votes' })).toBeInTheDocument();
        expect(
            screen.getByRole('tab', { name: 'Settings' }),
        ).toBeInTheDocument();
    });

    it('lists the technical details of the transaction after the settings of the Safe, and no gas refund without one', async () => {
        mockSafe({ transaction: generateTransaction([ownerTwo]) });
        render(createTestComponent());
        await userEvent.click(screen.getByRole('tab', { name: 'Settings' }));

        const terms = screen
            .getAllByRole('term')
            .map(({ textContent }) => textContent);
        expect(terms[0]).toMatch(/safeSettings\.safe$/);
        expect(terms).toContain('app.safe.safeTransactionDetails.safeTxHash');
        expect(terms).not.toContain('app.safe.safeGasRefund.term');
    });

    it('starts the settings with the gas refund the transaction pays', async () => {
        mockSafe({
            transaction: {
                ...generateTransaction([ownerTwo]),
                gasPrice: '1',
            },
        });
        render(createTestComponent());
        await userEvent.click(screen.getByRole('tab', { name: 'Settings' }));

        expect(screen.getAllByRole('term')[0]).toHaveTextContent(
            'app.safe.safeGasRefund.term',
        );
    });

    it('opens the approval once the wallet is known to be an owner', async () => {
        const onSafeStateChange = jest.fn();
        mockSafe({ transaction: generateTransaction([ownerTwo]) });
        render(createTestComponent({ onSafeStateChange }));

        await userEvent.click(
            screen.getByRole('button', {
                name: /safeTransactionVoting.approve/,
            }),
        );

        expect(checkOwner).toHaveBeenCalledWith(
            expect.objectContaining({ action: 'approve' }),
        );
        expect(open).toHaveBeenCalledWith(SafeDialogId.APPROVE_TRANSACTION, {
            params: {
                action: 'approve',
                network: Network.ETHEREUM_SEPOLIA,
                safeAddress,
                safeTxHash,
                onSafeStateChange,
            },
        });
    });

    it('opens the rejection of the transaction nonce once the wallet is known to be an owner', async () => {
        const onSafeStateChange = jest.fn();
        const onRejectionSigned = jest.fn();
        mockSafe({ transaction: generateTransaction([ownerTwo], '12') });
        render(createTestComponent({ onSafeStateChange, onRejectionSigned }));

        await userEvent.click(
            screen.getByRole('button', {
                name: /safeTransactionVoting.reject/,
            }),
        );

        expect(checkOwner).toHaveBeenCalledWith(
            expect.objectContaining({ action: 'reject' }),
        );
        expect(open).toHaveBeenCalledWith(SafeDialogId.CREATE_TRANSACTION, {
            params: {
                network: Network.ETHEREUM_SEPOLIA,
                safeAddress,
                rejectedNonce: '12',
                onCreated: onRejectionSigned,
            },
        });
    });

    it.each([
        { label: 'the owner already approved', signers: [ownerOne] },
        { label: 'is ready to execute', signers: [ownerOne, ownerTwo] },
        {
            label: 'waits for an earlier nonce',
            signers: [ownerOne, ownerTwo],
            nonce: '12',
        },
    ])('offers the rejection of a transaction that $label', (params) => {
        const { signers, nonce } = params;
        mockSafe({ transaction: generateTransaction(signers, nonce) });
        render(createTestComponent());

        expect(
            screen.getByRole('button', {
                name: /safeTransactionVoting.reject/,
            }),
        ).toBeEnabled();
    });

    it('does not offer to reject a rejection, and reads no queue for it', () => {
        mockSafe({ transaction: generateRejection([ownerTwo]) });
        render(createTestComponent({ safeTxHash: rejectionTxHash }));

        expect(isRejectionSpy).toHaveBeenCalledWith({
            safeTxHash: rejectionTxHash,
            nonce: '10',
            safeAddress,
            chainId: networkDefinitions[Network.ETHEREUM_SEPOLIA].id,
        });
        expect(
            screen.getByRole('button', {
                name: /safeTransactionVoting.approve/,
            }),
        ).toBeInTheDocument();
        expect(
            screen.queryByRole('button', {
                name: /safeTransactionVoting.reject/,
            }),
        ).not.toBeInTheDocument();
        expect(useSafePendingTransactionsSpy).toHaveBeenLastCalledWith(
            expect.anything(),
            expect.objectContaining({ enabled: false }),
        );
    });

    it('reports the rejection queued on the nonce of the transaction, which the owner can approve', async () => {
        const onRejectionSigned = jest.fn();
        mockSafe({
            transaction: generateTransaction([ownerTwo]),
            queue: [generateRejection([ownerTwo])],
        });
        render(createTestComponent({ onRejectionSigned }));

        expect(
            screen.getByText(/safeTransactionVoting.rejectionQueued.title/),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                /rejectionQueued.description \(approvals=1,threshold=2,nonce=10\)/,
            ),
        ).toBeInTheDocument();

        await userEvent.click(
            screen.getByRole('button', {
                name: /safeTransactionVoting\.reject$/,
            }),
        );
        expect(checkOwner).toHaveBeenCalledWith(
            expect.objectContaining({ action: 'reject' }),
        );
        expect(open).toHaveBeenCalledWith(SafeDialogId.APPROVE_TRANSACTION, {
            params: {
                action: 'reject',
                network: Network.ETHEREUM_SEPOLIA,
                safeAddress,
                safeTxHash: rejectionTxHash,
                onSafeStateChange: onRejectionSigned,
            },
        });
    });

    it.each([
        {
            label: 'could not be read',
            queue: generateReactQueryResultError({
                error: new Error('Upstream error'),
            }),
        },
        {
            label: 'is longer than one read',
            queue: generateReactQueryResultSuccess({
                data: generateSafeQueueResponse({ next: '/next-page' }),
            }),
        },
    ])(
        'blocks the rejection and explains why when the queue $label',
        (params) => {
            mockSafe({ transaction: generateTransaction([ownerTwo]) });
            useSafePendingTransactionsSpy.mockReturnValue(
                params.queue as ReturnType<
                    typeof safeService.useSafePendingTransactions
                >,
            );
            render(createTestComponent());

            expect(
                screen.getByRole('button', {
                    name: /safeTransactionVoting\.reject$/,
                }),
            ).toBeDisabled();
            expect(
                screen.getByText(/safeTransactionVoting.queueUnknown/),
            ).toBeInTheDocument();
        },
    );

    it('blocks the rejection without an alert while the queue is loading', () => {
        mockSafe({ transaction: generateTransaction([ownerTwo]) });
        useSafePendingTransactionsSpy.mockReturnValue(
            generateReactQueryResultLoading() as ReturnType<
                typeof safeService.useSafePendingTransactions
            >,
        );
        render(createTestComponent());

        expect(
            screen.getByRole('button', {
                name: /safeTransactionVoting\.reject$/,
            }),
        ).toBeDisabled();
        expect(
            screen.queryByText(/safeTransactionVoting.queueUnknown/),
        ).not.toBeInTheDocument();
    });

    it('blocks the first rejection of a contract wallet and explains why, but not the approval', () => {
        useIsContractWalletSpy.mockReturnValue(true);
        mockSafe({ transaction: generateTransaction([ownerTwo]) });
        render(createTestComponent());

        expect(
            screen.getByRole('button', {
                name: /safeTransactionVoting\.reject$/,
            }),
        ).toBeDisabled();
        expect(
            screen.getByRole('button', {
                name: /safeTransactionVoting\.approve$/,
            }),
        ).toBeEnabled();
        expect(
            screen.getByText(/safeTransactionVoting.contractWalletUnsupported/),
        ).toBeInTheDocument();
    });

    it('blocks the execution of a contract wallet whose own approval would not be tied to the transaction', () => {
        useIsContractWalletSpy.mockReturnValue(true);
        const approvedOnchain = generateSafeConfirmation({
            owner: ownerOne,
            signature: `0x${'a'.repeat(128)}01`,
        });
        mockSafe({
            transaction: {
                ...generateTransaction([]),
                confirmations: [approvedOnchain],
            },
            queue: [generateRejection([ownerTwo])],
            threshold: 1,
        });
        render(createTestComponent());

        expect(
            screen.getByRole('button', {
                name: /safeTransactionVoting.execute/,
            }),
        ).toBeDisabled();
        expect(
            screen.getByText(/safeTransactionVoting.contractWalletUnsupported/),
        ).toBeInTheDocument();
    });

    it('renders a disabled rejection signed button when the connected owner already signed the rejection', () => {
        mockSafe({
            transaction: generateTransaction([ownerTwo]),
            queue: [generateRejection([ownerOne])],
        });
        render(createTestComponent());

        expect(
            screen.getByRole('button', {
                name: /safeTransactionVoting\.rejected$/,
            }),
        ).toBeDisabled();
        expect(
            screen.queryByRole('button', {
                name: /safeTransactionVoting\.reject$/,
            }),
        ).not.toBeInTheDocument();
    });

    it.each([
        {
            label: 'queued on another nonce',
            transaction: generateTransaction([ownerTwo]),
            rejectionNonce: '11',
        },
        {
            label: 'of a transaction whose nonce was used',
            transaction: generateTransaction([ownerTwo], '9'),
            rejectionNonce: '9',
        },
    ])('does not report a rejection $label', (params) => {
        const { transaction, rejectionNonce } = params;
        mockSafe({
            transaction,
            queue: [generateRejection([ownerOne], rejectionNonce)],
        });
        render(createTestComponent());

        expect(
            screen.queryByText(/safeTransactionVoting.rejectionQueued/),
        ).not.toBeInTheDocument();
        expect(
            screen.queryByRole('button', {
                name: /safeTransactionVoting\.rejected$/,
            }),
        ).not.toBeInTheDocument();
    });

    it('offers the approval to a disconnected viewer', () => {
        mockWallet(undefined);
        mockSafe({ transaction: generateTransaction([ownerTwo]) });
        render(createTestComponent());

        expect(
            screen.getByRole('button', {
                name: /safeTransactionVoting.approve/,
            }),
        ).toBeInTheDocument();
    });

    it('renders a disabled approved button when the connected owner already approved', () => {
        mockSafe({ transaction: generateTransaction([ownerOne]) });
        render(createTestComponent());

        expect(
            screen.getByRole('button', {
                name: /safeTransactionVoting.approved/,
            }),
        ).toBeDisabled();
    });

    it.each(['approve', 'reject'])(
        'offers to %s to a wallet that is not an owner, which the owner check then stops',
        async (action) => {
            checkOwner.mockImplementation(() => undefined);
            mockWallet(nonOwner);
            mockSafe({ transaction: generateTransaction([ownerTwo]) });
            render(createTestComponent());

            await userEvent.click(
                screen.getByRole('button', {
                    name: `app.safe.safeTransactionVoting.${action}`,
                }),
            );

            expect(checkOwner).toHaveBeenCalledWith(
                expect.objectContaining({ action }),
            );
            expect(open).not.toHaveBeenCalled();
        },
    );

    it.each([
        { label: 'an owner', wallet: ownerOne },
        { label: 'a wallet that is not an owner', wallet: nonOwner },
    ])(
        'offers the execution of an approved transaction to $label',
        async ({ wallet }) => {
            mockWallet(wallet);
            mockSafe({
                transaction: generateTransaction([ownerOne, ownerTwo]),
            });
            render(createTestComponent());

            const executeButton = screen.getByRole('button', {
                name: /safeTransactionVoting.execute/,
            });
            expect(executeButton).toBeEnabled();

            await userEvent.click(executeButton);
            expect(checkOwner).not.toHaveBeenCalled();
            expect(open).toHaveBeenCalledWith(
                SafeDialogId.EXECUTE_TRANSACTION,
                expect.anything(),
            );
        },
    );

    it('disables the execution and explains why while an earlier nonce is queued', () => {
        mockSafe({
            transaction: generateTransaction([ownerOne, ownerTwo], '12'),
            nonce: '10',
        });
        render(createTestComponent());

        expect(
            screen.getByRole('button', {
                name: /safeTransactionVoting.execute/,
            }),
        ).toBeDisabled();
        expect(
            screen.getByText(
                /safeTransactionVoting.waitingForNonce.title \(currentNonce=10\)/,
            ),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                /safeTransactionVoting.waitingForNonce.description \(nonce=12\)/,
            ),
        ).toBeInTheDocument();
    });

    it.each([
        { label: 'an owner who has not approved', wallet: ownerOne },
        { label: 'a disconnected viewer', wallet: undefined },
    ])(
        'offers one more approval to $label while the transaction waits for its nonce',
        async ({ wallet }) => {
            mockWallet(wallet);
            mockSafe({
                transaction: generateTransaction([ownerTwo], '12'),
                nonce: '10',
                threshold: 1,
            });
            render(createTestComponent());

            await userEvent.click(
                screen.getByRole('button', {
                    name: /safeTransactionVoting\.approve$/,
                }),
            );
            expect(open).toHaveBeenCalledWith(
                SafeDialogId.APPROVE_TRANSACTION,
                expect.anything(),
            );
            expect(
                screen.queryByRole('button', {
                    name: /safeTransactionVoting.execute/,
                }),
            ).not.toBeInTheDocument();
        },
    );

    it('does not claim that a transaction whose nonce was used has been replaced', () => {
        mockSafe({
            transaction: generateTransaction([ownerTwo], '9'),
            nonce: '10',
        });
        render(createTestComponent());

        expect(
            screen.getByText(/safeTransactionVoting.outcomeUnknown/),
        ).toBeInTheDocument();
        expect(
            screen.queryByRole('button', { name: /safeTransactionVoting/ }),
        ).not.toBeInTheDocument();
    });

    it('ignores the confirmations of addresses that are no longer owners', () => {
        mockSafe({
            transaction: generateTransaction([ownerOne, nonOwner]),
        });
        render(createTestComponent());

        // One current owner confirmed out of a threshold of two, so the transaction still awaits approvals.
        expect(
            screen.getByRole('button', {
                name: /safeTransactionVoting.approved/,
            }),
        ).toBeInTheDocument();
    });

    it('counts an owner listed twice once, so the threshold is not reached early', () => {
        mockSafe({ transaction: generateTransaction([ownerTwo, ownerTwo]) });
        render(createTestComponent());

        expect(
            screen.getByRole('button', {
                name: /safeTransactionVoting.approve/,
            }),
        ).toBeInTheDocument();
        expect(
            screen.queryByRole('button', {
                name: /safeTransactionVoting.execute/,
            }),
        ).not.toBeInTheDocument();
    });

    it('reports a Safe that could not be read instead of loading forever', () => {
        mockSafe({ transaction: generateTransaction([ownerTwo]) });
        useSafePendingTransactionSpy.mockReturnValue(
            generateReactQueryResultError({
                error: new Error('Upstream error'),
            }) as ReturnType<typeof safeService.useSafePendingTransaction>,
        );
        render(createTestComponent());

        expect(
            screen.getByText(/safeTransactionVoting.loadError/),
        ).toBeInTheDocument();
        expect(
            screen.queryByRole('tab', { name: 'Breakdown' }),
        ).not.toBeInTheDocument();
    });

    it('renders nothing once the transaction has left the queue', () => {
        mockSafe({});
        const { container } = render(createTestComponent());

        expect(container).toBeEmptyDOMElement();
    });

    it('renders the card without actions while the Safe is loading', () => {
        useSafeInfoSpy.mockReturnValue(
            generateReactQueryResultLoading() as ReturnType<
                typeof safeService.useSafeInfo
            >,
        );
        useSafePendingTransactionSpy.mockReturnValue(
            generateReactQueryResultLoading() as ReturnType<
                typeof safeService.useSafePendingTransaction
            >,
        );
        render(createTestComponent());

        expect(
            screen.getByRole('tab', { name: 'Breakdown' }),
        ).toBeInTheDocument();
        expect(
            screen.queryByRole('button', { name: /safeTransactionVoting/ }),
        ).not.toBeInTheDocument();
    });

    describe('with a transaction that needs caution', () => {
        const findMainButton = (name: RegExp) =>
            screen.getByRole('button', { name });

        it.each([
            { name: /safeTransactionVoting.approve/, signers: [ownerTwo] },
            {
                name: /safeTransactionVoting.execute/,
                signers: [ownerOne, ownerTwo],
            },
        ])(
            'turns only the main button into a warning that says why ($name)',
            async ({ name, signers }) => {
                const transaction = generateTransaction(signers);
                mockSafe({ transaction });
                const { rerender } = render(createTestComponent());
                expect(findMainButton(name)).toHaveClass('bg-accent-default');

                mockSafe({ transaction: { ...transaction, operation: 1 } });
                rerender(createTestComponent());
                expect(findMainButton(name)).toHaveClass('bg-warning-default');
                expect(
                    findMainButton(/safeTransactionVoting\.reject$/),
                ).toHaveClass('bg-critical-default');

                await userEvent.hover(findMainButton(name));
                expect(await screen.findByRole('tooltip')).toHaveTextContent(
                    /externalCode.label/,
                );

                await userEvent.click(findMainButton(name));
                expect(open).toHaveBeenCalled();
            },
        );
    });
});
