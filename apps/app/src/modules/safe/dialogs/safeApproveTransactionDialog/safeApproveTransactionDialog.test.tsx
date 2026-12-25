import { Dialog, GukModulesProvider } from '@aragon/gov-ui-kit';
import { QueryClient } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import type { TransactionReceipt } from 'viem';
import * as walletAccountApi from '@/modules/application/hooks/useWalletAccount';
import {
    generateSafeConfirmation,
    generateSafeMultisigTransaction,
} from '@/plugins/safeMultisigPlugin/testUtils';
import { Network } from '@/shared/api/daoService';
import { SafeServiceKey } from '@/shared/api/safeService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import type { ITransactionDialogProps } from '@/shared/components/transactionDialog';
import * as transactionDialog from '@/shared/components/transactionDialog';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { generateDialogContext, ReactQueryWrapper } from '@/shared/testUtils';
import type { ISafeSignatureDialogProps } from '../../components/safeSignatureDialog';
import * as safeSignatureDialog from '../../components/safeSignatureDialog';
import * as contractWalletApi from '../../hooks/useIsContractWallet';
import { safeProtocolKitUtils } from '../../utils/safeProtocolKitUtils';
import {
    type IPreparedSafeTransaction,
    SafeOperationError,
    SafeSignatureSubmission,
    safeTransactionOperationUtils,
} from '../../utils/safeTransactionOperationUtils';
import { SafeApproveTransactionDialog } from './safeApproveTransactionDialog';
import type { ISafeApproveTransactionDialogParams } from './safeApproveTransactionDialog.api';

describe('<SafeApproveTransactionDialog /> component', () => {
    const dialogId = 'approve-transaction';
    const network = Network.ETHEREUM_SEPOLIA;
    const safeAddress = '0x0000000000000000000000000000000000000001';
    const safeTxHash = `0x${'1'.repeat(64)}`;
    const owner = '0x0000000000000000000000000000000000000011';
    const formerOwner = '0x0000000000000000000000000000000000000012';
    const protocolKit = {} as never;

    const prepared: IPreparedSafeTransaction = {
        owners: [owner],
        threshold: 2,
        currentNonce: 7,
        transaction: generateSafeMultisigTransaction({
            safeTxHash,
            nonce: '7',
            confirmations: [
                generateSafeConfirmation({ owner }),
                generateSafeConfirmation({ owner: formerOwner }),
            ],
        }),
        safeTransaction: {} as never,
        isApproved: false,
    };

    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    const useWalletAccountSpy = jest.spyOn(
        walletAccountApi,
        'useWalletAccount',
    );
    const useIsContractWalletSpy = jest.spyOn(
        contractWalletApi,
        'useIsContractWallet',
    );
    const { TransactionDialog: ActualTransactionDialog } = transactionDialog;
    // Both dialogs have their own tests; this one decides which of them opens and what it does.
    const signatureDialogSpy = jest.spyOn(
        safeSignatureDialog,
        'SafeSignatureDialog',
    );
    const transactionDialogSpy = jest.spyOn(
        transactionDialog,
        'TransactionDialog',
    );
    const initReadOnlySpy = jest.spyOn(safeProtocolKitUtils, 'initReadOnly');
    const prepareApprovalSpy = jest.spyOn(
        safeTransactionOperationUtils,
        'prepareApproval',
    );
    const waitForSubmissionSpy = jest.spyOn(
        safeTransactionOperationUtils,
        'waitForSubmission',
    );

    const invalidateQueriesSpy = jest.spyOn(
        QueryClient.prototype,
        'invalidateQueries',
    );

    const close = jest.fn();
    const onSafeStateChange = jest.fn();

    beforeEach(() => {
        useDialogContextSpy.mockReturnValue(generateDialogContext({ close }));
        useWalletAccountSpy.mockReturnValue({
            address: owner,
            chainId: networkDefinitions[network].id,
            isConnecting: false,
            isReconnecting: false,
        });
        useIsContractWalletSpy.mockReturnValue(false);
        signatureDialogSpy.mockReturnValue(null);
        transactionDialogSpy.mockImplementation((props) => (
            <div>{props.children}</div>
        ));
        initReadOnlySpy.mockResolvedValue(protocolKit);
        prepareApprovalSpy.mockResolvedValue(prepared);
        waitForSubmissionSpy.mockResolvedValue(
            SafeSignatureSubmission.ACCEPTED,
        );
    });

    afterEach(() => {
        useDialogContextSpy.mockReset();
        useWalletAccountSpy.mockReset();
        useIsContractWalletSpy.mockReset();
        signatureDialogSpy.mockReset();
        transactionDialogSpy.mockReset();
        initReadOnlySpy.mockReset();
        prepareApprovalSpy.mockReset();
        waitForSubmissionSpy.mockReset();
        invalidateQueriesSpy.mockClear();
        close.mockReset();
        onSafeStateChange.mockReset();
    });

    const renderDialog = (
        params?: Partial<ISafeApproveTransactionDialogParams>,
    ) =>
        render(
            <ReactQueryWrapper>
                <SafeApproveTransactionDialog
                    location={{
                        id: dialogId,
                        params: {
                            action: 'approve',
                            network,
                            safeAddress,
                            safeTxHash,
                            onSafeStateChange,
                            ...params,
                        },
                    }}
                />
            </ReactQueryWrapper>,
        );

    const approvalParams = {
        protocolKit,
        owner,
        network,
        safeAddress,
        safeTxHash,
    };

    describe('ordinary wallet', () => {
        const signatureDialogProps = (
            params?: Partial<ISafeApproveTransactionDialogParams>,
        ) => {
            renderDialog(params);

            return signatureDialogSpy.mock
                .lastCall?.[0] as ISafeSignatureDialogProps;
        };

        it.each(['approve', 'reject'] as const)(
            'adds a signature to the queued transaction to %s',
            async (action) => {
                const { prepare, onClose, ...props } = signatureDialogProps({
                    action,
                });
                await prepare({ protocolKit, owner });

                expect(props).toEqual(
                    expect.objectContaining({
                        action,
                        isQueued: true,
                        onSafeStateChange,
                    }),
                );
                expect(prepareApprovalSpy).toHaveBeenCalledWith(approvalParams);

                onClose(true);
                expect(close).toHaveBeenCalledWith(dialogId);
            },
        );

        it('reports the approvals of the current owners before this one', () => {
            expect(signatureDialogProps().getAnalyticsProps(prepared)).toEqual({
                confirmations: 1,
                confirmationsRequired: 2,
            });
        });
    });

    describe('contract wallet', () => {
        const transactionDialogProps = () =>
            transactionDialogSpy.mock.lastCall?.[0] as ITransactionDialogProps;

        beforeEach(() => useIsContractWalletSpy.mockReturnValue(true));

        it('approves the hash of the transaction onchain once it was checked', async () => {
            renderDialog();
            const request = await act(() =>
                transactionDialogProps().prepareTransaction(),
            );

            expect(initReadOnlySpy).toHaveBeenCalledWith({
                chainId: networkDefinitions[network].id,
                safeAddress,
            });
            expect(prepareApprovalSpy).toHaveBeenCalledWith(approvalParams);
            expect(request).toEqual(
                safeTransactionOperationUtils.buildApproveHashRequest({
                    safeAddress,
                    safeTxHash,
                }),
            );
            expect(screen.getByText('#7')).toBeInTheDocument();
            expect(signatureDialogSpy).not.toHaveBeenCalled();
        });

        it('starts to check the transaction as soon as it opens', async () => {
            transactionDialogSpy.mockImplementation((props) => (
                <GukModulesProvider>
                    <Dialog.Root open={true}>
                        <ActualTransactionDialog {...props} />
                    </Dialog.Root>
                </GukModulesProvider>
            ));

            renderDialog();

            await waitFor(() =>
                expect(prepareApprovalSpy).toHaveBeenCalledWith(approvalParams),
            );
        });

        it('warns about a transaction that needs caution until it is approved', async () => {
            prepareApprovalSpy.mockResolvedValue({
                ...prepared,
                transaction: { ...prepared.transaction, operation: 1 },
            });
            renderDialog();
            await act(() => transactionDialogProps().prepareTransaction());

            expect(transactionDialogProps().hasWarning).toBeTruthy();
            expect(screen.getByText(/externalCode.title/)).toBeInTheDocument();

            await act(async () =>
                transactionDialogProps().onSuccess?.({} as TransactionReceipt),
            );
            expect(transactionDialogProps().hasWarning).toBeFalsy();
            expect(
                screen.queryByText(/externalCode.title/),
            ).not.toBeInTheDocument();
        });

        it('says that approving a queued rejection rejects a transaction', () => {
            renderDialog({ action: 'reject' });

            expect(transactionDialogProps()).toEqual(
                expect.objectContaining({
                    title: 'app.safe.safeSignatureDialog.reject.title',
                    description:
                        'app.safe.safeSignatureDialog.reject.onchainDescription',
                }),
            );
        });

        it('says why a transaction can no longer be approved', async () => {
            const error = new SafeOperationError('notExecutable');
            prepareApprovalSpy.mockRejectedValue(error);
            renderDialog();
            const { prepareTransaction, getPrepareErrorLabel } =
                transactionDialogProps();

            await expect(prepareTransaction()).rejects.toBe(error);
            expect(getPrepareErrorLabel?.(error)).toBe(
                'app.safe.safeOperationError.notExecutable',
            );
            expect(getPrepareErrorLabel?.(new Error('Down'))).toBeUndefined();
        });

        it('sends nothing when the owner already approved, and refreshes the caller', async () => {
            const syncSpy = jest
                .spyOn(safeTransactionOperationUtils, 'sync')
                .mockResolvedValue();
            prepareApprovalSpy.mockResolvedValue({
                ...prepared,
                isApproved: true,
            });
            renderDialog();

            await act(() =>
                expect(
                    transactionDialogProps().prepareTransaction(),
                ).rejects.toMatchObject({ reason: 'alreadyApproved' }),
            );
            expect(syncSpy).toHaveBeenCalledWith({
                network,
                safeAddress,
                safeTxHash,
            });
            expect(onSafeStateChange).toHaveBeenCalledTimes(1);
            expect(invalidateQueriesSpy).toHaveBeenCalledWith({
                queryKey: [SafeServiceKey.SAFE_PENDING_TRANSACTIONS],
            });
            syncSpy.mockRestore();
        });

        it('takes a mined transaction as an approval only when the Safe recorded one', () => {
            const isHashApprovedSpy = jest
                .spyOn(safeTransactionOperationUtils, 'isHashApproved')
                .mockReturnValue(false);
            const receipt = {} as TransactionReceipt;
            renderDialog();

            expect(transactionDialogProps().verifyReceipt?.(receipt)).toBe(
                false,
            );
            expect(isHashApprovedSpy).toHaveBeenCalledWith({
                receipt,
                safeAddress,
                safeTxHash,
                owner,
            });
            isHashApprovedSpy.mockRestore();
        });

        it('refreshes the caller once the service shows the mined approval', async () => {
            let finishWaiting:
                | ((value: SafeSignatureSubmission) => void)
                | undefined;
            waitForSubmissionSpy.mockReturnValue(
                new Promise((resolve) => {
                    finishWaiting = resolve;
                }),
            );
            renderDialog();
            transactionDialogProps().onSuccess?.({} as TransactionReceipt);

            expect(waitForSubmissionSpy).toHaveBeenCalledWith({
                network,
                safeAddress,
                safeTxHash,
                owner,
            });
            expect(onSafeStateChange).not.toHaveBeenCalled();

            await act(async () =>
                finishWaiting?.(SafeSignatureSubmission.ACCEPTED),
            );
            expect(onSafeStateChange).toHaveBeenCalledTimes(1);
            expect(invalidateQueriesSpy).toHaveBeenCalledWith({
                queryKey: [SafeServiceKey.SAFE_PENDING_TRANSACTIONS],
            });
        });
    });
});
