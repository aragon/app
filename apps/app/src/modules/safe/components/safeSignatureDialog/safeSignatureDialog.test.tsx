import { Dialog, GukModulesProvider } from '@aragon/gov-ui-kit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { UserRejectedRequestError } from 'viem';
import * as walletAccountApi from '@/modules/application/hooks/useWalletAccount';
import { generateSafeMultisigTransaction } from '@/plugins/safeMultisigPlugin/testUtils';
import { Network } from '@/shared/api/daoService';
import {
    SafeServiceError,
    SafeServiceErrorCode,
    SafeServiceKey,
} from '@/shared/api/safeService';
import { DialogProvider } from '@/shared/components/dialogProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import * as networkSwitchApi from '@/shared/hooks/useNetworkSwitch';
import { monitoringUtils } from '@/shared/utils/monitoringUtils';
import { plausibleAnalyticsUtils } from '@/shared/utils/plausibleAnalyticsUtils';
import { safeProtocolKitUtils } from '../../utils/safeProtocolKitUtils';
import {
    type IPreparedSafeTransaction,
    SafeOperationError,
    SafeSignatureSubmission,
    safeTransactionOperationUtils,
} from '../../utils/safeTransactionOperationUtils';
import {
    type ISafeSignatureDialogProps,
    SafeSignatureDialog,
} from './safeSignatureDialog';

describe('<SafeSignatureDialog /> component', () => {
    const owner = '0x0000000000000000000000000000000000000011';
    const safeAddress = '0x0000000000000000000000000000000000000001';
    const network = Network.ETHEREUM_SEPOLIA;
    const chainId = networkDefinitions[network].id;
    const signature = `0x${'3'.repeat(130)}`;

    const translationKey = 'app.safe.safeSignatureDialog';
    const sharedKey = 'app.shared.transactionDialog';

    const useWalletAccountSpy = jest.spyOn(
        walletAccountApi,
        'useWalletAccount',
    );
    const useNetworkSwitchSpy = jest.spyOn(
        networkSwitchApi,
        'useNetworkSwitch',
    );
    const initReadOnlySpy = jest.spyOn(safeProtocolKitUtils, 'initReadOnly');
    const initForOwnerSpy = jest.spyOn(safeProtocolKitUtils, 'initForOwner');
    const isContractWalletSpy = jest.spyOn(
        safeTransactionOperationUtils,
        'isContractWallet',
    );
    const signSpy = jest.spyOn(safeTransactionOperationUtils, 'sign');
    const proposeSpy = jest.spyOn(safeTransactionOperationUtils, 'propose');
    const confirmSpy = jest.spyOn(safeTransactionOperationUtils, 'confirm');
    const waitForSubmissionSpy = jest.spyOn(
        safeTransactionOperationUtils,
        'waitForSubmission',
    );
    const syncSpy = jest.spyOn(safeTransactionOperationUtils, 'sync');
    const invalidateQueriesSpy = jest.spyOn(
        QueryClient.prototype,
        'invalidateQueries',
    );
    const logErrorSpy = jest.spyOn(monitoringUtils, 'logError');
    const trackSpy = jest.spyOn(plausibleAnalyticsUtils, 'track');

    const readOnlyKit = { kit: 'read' } as never;
    const ownerKit = { kit: 'owner' } as never;

    const generatePrepared = (
        params?: Partial<IPreparedSafeTransaction> & { nonce?: string },
    ): IPreparedSafeTransaction => {
        const { nonce = '7', ...prepared } = params ?? {};

        return {
            owners: [owner],
            threshold: 1,
            currentNonce: 7,
            transaction: generateSafeMultisigTransaction({
                nonce,
                safeTxHash: `0x${nonce.repeat(64)}`,
                submissionDate: '2024-12-24T10:30:00.000Z',
            }),
            safeTransaction: { nonce } as never,
            isApproved: false,
            ...prepared,
        };
    };

    const prepare = jest.fn();
    const onSafeStateChange = jest.fn();
    const onClose = jest.fn();

    const refusal = new SafeServiceError(
        SafeServiceErrorCode.UPSTREAM_ERROR,
        'Refused',
        422,
    );

    beforeEach(() => {
        useWalletAccountSpy.mockReturnValue({
            address: owner,
            chainId,
            isConnecting: false,
            isReconnecting: false,
        });
        useNetworkSwitchSpy.mockReturnValue({
            requiredChainId: chainId,
            isCrossNetworkTransaction: false,
            networkName: 'Sepolia',
            switchChainStatus: 'idle',
            withNetworkSwitch: (onSend) => onSend(),
        });
        initReadOnlySpy.mockResolvedValue(readOnlyKit);
        initForOwnerSpy.mockResolvedValue(ownerKit);
        isContractWalletSpy.mockResolvedValue(false);
        signSpy.mockResolvedValue(signature);
        proposeSpy.mockResolvedValue(SafeSignatureSubmission.ACCEPTED);
        confirmSpy.mockResolvedValue(SafeSignatureSubmission.ACCEPTED);
        syncSpy.mockResolvedValue(undefined);
        logErrorSpy.mockImplementation(() => undefined);
        trackSpy.mockImplementation(() => undefined);
        prepare.mockResolvedValue(generatePrepared());
    });

    afterEach(() => {
        jest.useRealTimers();
        invalidateQueriesSpy.mockClear();
        for (const spy of [
            useWalletAccountSpy,
            useNetworkSwitchSpy,
            initReadOnlySpy,
            initForOwnerSpy,
            isContractWalletSpy,
            signSpy,
            proposeSpy,
            confirmSpy,
            waitForSubmissionSpy,
            syncSpy,
            logErrorSpy,
            trackSpy,
            prepare,
            onSafeStateChange,
            onClose,
        ]) {
            spy.mockReset();
        }
    });

    const createTestComponent = (
        props?: Partial<ISafeSignatureDialogProps>,
    ) => {
        const completeProps: ISafeSignatureDialogProps = {
            action: 'approve',
            isQueued: true,
            network,
            safeAddress,
            prepare,
            getAnalyticsProps: () => ({ confirmations: 1 }),
            onSafeStateChange,
            onClose,
            ...props,
        };

        return (
            <GukModulesProvider>
                <QueryClientProvider client={new QueryClient()}>
                    <DialogProvider>
                        <Dialog.Root open={true}>
                            <SafeSignatureDialog {...completeProps} />
                        </Dialog.Root>
                    </DialogProvider>
                </QueryClientProvider>
            </GukModulesProvider>
        );
    };

    const signLabel = `${translationKey}.step.sign.label`;
    const doneLabel = `${translationKey}.done`;
    const closeLabel = `${sharedKey}.footer.cancel`;
    const retryLabel = `${sharedKey}.footer.retry`;

    const findButton = (name: string) => screen.findByRole('button', { name });

    const clickSign = async (user = userEvent.setup()) =>
        user.click(await findButton(signLabel));

    it.each([
        {
            action: 'create',
            isQueued: false,
            submitSpy: proposeSpy,
            otherSpy: confirmSpy,
        },
        {
            action: 'reject',
            isQueued: false,
            submitSpy: proposeSpy,
            otherSpy: confirmSpy,
        },
        {
            action: 'reject',
            isQueued: true,
            submitSpy: confirmSpy,
            otherSpy: proposeSpy,
        },
        {
            action: 'approve',
            isQueued: true,
            submitSpy: confirmSpy,
            otherSpy: proposeSpy,
        },
    ] as const)(
        'prepares, signs and submits the signature to $action (queued: $isQueued)',
        async ({ action, isQueued, submitSpy, otherSpy }) => {
            const prepared = generatePrepared();
            prepare.mockResolvedValue(prepared);
            render(createTestComponent({ action, isQueued }));

            expect(
                screen.getByText(`${translationKey}.${action}.description`),
            ).toBeInTheDocument();
            await clickSign();

            const done = await findButton(doneLabel);
            expect(signSpy).toHaveBeenCalledWith({
                protocolKit: ownerKit,
                owner,
                safeTransaction: prepared.safeTransaction,
                chainId,
            });
            expect(submitSpy).toHaveBeenCalledWith({
                network,
                safeAddress,
                safeTxHash: prepared.transaction.safeTxHash,
                safeTransaction: prepared.safeTransaction,
                owner,
                signature,
            });
            expect(otherSpy).not.toHaveBeenCalled();
            expect(onSafeStateChange).toHaveBeenCalledTimes(1);
            expect(invalidateQueriesSpy).toHaveBeenCalledWith({
                queryKey: [SafeServiceKey.SAFE_PENDING_TRANSACTIONS],
            });
            expect(
                screen.getByRole('button', { name: closeLabel }),
            ).toBeDisabled();

            await userEvent.click(done);
            expect(onClose).toHaveBeenCalledWith(true);
        },
    );

    it('prepares without the wallet when it opens, and again through the wallet right before signing', async () => {
        const moved = generatePrepared({ nonce: '8' });
        prepare
            .mockResolvedValueOnce(generatePrepared())
            .mockResolvedValue(moved);
        render(createTestComponent({ action: 'create', isQueued: false }));

        expect(await screen.findByText('#7')).toBeInTheDocument();
        expect(prepare).toHaveBeenLastCalledWith({
            protocolKit: readOnlyKit,
            owner,
        });
        expect(initForOwnerSpy).not.toHaveBeenCalled();

        await clickSign();
        await findButton(doneLabel);

        expect(prepare).toHaveBeenLastCalledWith({
            protocolKit: ownerKit,
            owner,
        });
        expect(screen.getByText('#8')).toBeInTheDocument();
        expect(signSpy).toHaveBeenCalledWith(
            expect.objectContaining({ safeTransaction: moved.safeTransaction }),
        );
    });

    it('shows a new transaction as a draft until it is queued', async () => {
        render(createTestComponent({ action: 'create', isQueued: false }));

        expect(await screen.findByText(/status.draft/)).toBeInTheDocument();
        await clickSign();
        await findButton(doneLabel);
        expect(screen.getByText(/status.active/)).toBeInTheDocument();
    });

    it.each([
        {
            label: 'why the transaction cannot be approved',
            error: new SafeOperationError('notExecutable'),
            text: 'app.safe.safeOperationError.notExecutable',
            refreshes: 1,
        },
        {
            label: 'any other failure to prepare',
            error: new Error('Down'),
            text: `${sharedKey}.step.PREPARE.errorLabel`,
            refreshes: 0,
        },
    ])('reports $label and prepares again on retry', async (params) => {
        const { error, text, refreshes } = params;
        prepare.mockRejectedValueOnce(error);
        render(createTestComponent());

        expect(await screen.findByText(text)).toBeInTheDocument();
        // The page still shows a transaction that can no longer be executed.
        expect(onSafeStateChange).toHaveBeenCalledTimes(refreshes);

        await userEvent.click(await findButton(retryLabel));
        expect(await findButton(signLabel)).toBeInTheDocument();
    });

    it('refuses a contract wallet, which cannot sign', async () => {
        isContractWalletSpy.mockResolvedValue(true);
        render(createTestComponent());

        expect(
            await screen.findByText(
                'app.safe.safeOperationError.contractWalletUnsupported',
            ),
        ).toBeInTheDocument();
        expect(isContractWalletSpy).toHaveBeenCalledWith(owner, chainId);
        expect(prepare).not.toHaveBeenCalled();
    });

    it('is done without a signature when the owner has already approved the transaction', async () => {
        prepare.mockResolvedValue(generatePrepared({ isApproved: true }));
        render(createTestComponent());

        expect(await findButton(doneLabel)).toBeInTheDocument();
        await waitFor(() => expect(onSafeStateChange).toHaveBeenCalledTimes(1));
        expect(syncSpy).toHaveBeenCalled();
        expect(signSpy).not.toHaveBeenCalled();
    });

    it('is done without a signature when the owner approved the transaction elsewhere in the meantime', async () => {
        prepare
            .mockResolvedValueOnce(generatePrepared())
            .mockResolvedValue(generatePrepared({ isApproved: true }));
        render(createTestComponent());

        await clickSign();

        expect(await findButton(doneLabel)).toBeInTheDocument();
        await waitFor(() => expect(onSafeStateChange).toHaveBeenCalledTimes(1));
        expect(signSpy).not.toHaveBeenCalled();
        expect(trackSpy).toHaveBeenLastCalledWith(
            'safe_transaction_sign_failed',
            expect.objectContaining({ status: 'already_confirmed' }),
            expect.anything(),
        );
    });

    it('asks to sign again after a signature rejected in the wallet', async () => {
        signSpy.mockRejectedValueOnce(
            new UserRejectedRequestError(new Error('Rejected')),
        );
        render(createTestComponent());

        await clickSign();
        expect(
            await screen.findByText(`${sharedKey}.step.APPROVE.errorLabel`),
        ).toBeInTheDocument();
        expect(confirmSpy).not.toHaveBeenCalled();

        await userEvent.click(
            await findButton(`${sharedKey}.footer.approve.error`),
        );
        expect(await findButton(doneLabel)).toBeInTheDocument();
    });

    it('reports a declined network switch like a rejected signature', async () => {
        useNetworkSwitchSpy.mockReturnValue({
            requiredChainId: chainId,
            isCrossNetworkTransaction: true,
            networkName: 'Sepolia',
            switchChainStatus: 'idle',
            withNetworkSwitch: (_onSend, onError) =>
                onError?.(new UserRejectedRequestError(new Error('Declined'))),
        });
        render(createTestComponent());

        await clickSign();

        expect(
            await screen.findByText(`${sharedKey}.step.APPROVE.errorLabel`),
        ).toBeInTheDocument();
        expect(signSpy).not.toHaveBeenCalled();
    });

    it.each([
        {
            label: 'a transaction executed in the meantime',
            error: new SafeOperationError('notExecutable'),
            text: 'app.safe.safeOperationError.notExecutable',
            button: retryLabel,
            refreshes: 1,
        },
        {
            label: 'any other failure',
            error: new Error('Down'),
            text: `${translationKey}.step.sign.errorLabel`,
            button: `${sharedKey}.footer.approve.error`,
            refreshes: 0,
        },
    ])('does not blame the wallet for $label', async (params) => {
        const { error, text, button, refreshes } = params;
        prepare
            .mockResolvedValueOnce(generatePrepared())
            .mockRejectedValue(error);
        render(createTestComponent());

        await clickSign();

        expect(await screen.findByText(text)).toBeInTheDocument();
        expect(await findButton(button)).toBeInTheDocument();
        expect(signSpy).not.toHaveBeenCalled();
        expect(onSafeStateChange).toHaveBeenCalledTimes(refreshes);
    });

    it('sends the same signature again after the service refused it', async () => {
        confirmSpy.mockRejectedValueOnce(refusal);
        render(createTestComponent());

        await clickSign();
        expect(
            await screen.findByText(`${translationKey}.step.submit.errorLabel`),
        ).toBeInTheDocument();
        expect(logErrorSpy).toHaveBeenCalledWith(refusal, expect.anything());
        expect(onSafeStateChange).not.toHaveBeenCalled();

        await userEvent.click(await findButton(retryLabel));
        expect(await findButton(doneLabel)).toBeInTheDocument();
        expect(signSpy).toHaveBeenCalledTimes(1);
        expect(confirmSpy.mock.calls[1]).toEqual(confirmSpy.mock.calls[0]);
    });

    it('reports a refused signature as not submitted when the dialog is closed', async () => {
        confirmSpy.mockRejectedValue(refusal);
        render(createTestComponent());

        await clickSign();
        await findButton(retryLabel);
        await userEvent.click(await findButton(closeLabel));

        expect(onClose).toHaveBeenCalledWith(false);
    });

    it('waits for the service when it gave no answer', async () => {
        confirmSpy.mockResolvedValue(SafeSignatureSubmission.UNCERTAIN);
        waitForSubmissionSpy.mockResolvedValue(
            SafeSignatureSubmission.ACCEPTED,
        );
        render(createTestComponent());

        await clickSign();

        expect(await findButton(doneLabel)).toBeInTheDocument();
        expect(waitForSubmissionSpy).toHaveBeenCalledWith(
            expect.objectContaining({ owner, signature }),
        );
    });

    it('offers to submit again when the service never shows the signature, which may still have landed', async () => {
        confirmSpy.mockResolvedValueOnce(SafeSignatureSubmission.UNCERTAIN);
        waitForSubmissionSpy.mockResolvedValue(
            SafeSignatureSubmission.UNCERTAIN,
        );
        render(createTestComponent());

        await clickSign();
        expect(
            await screen.findByText(`${sharedKey}.step.CONFIRM.warningLabel`),
        ).toBeInTheDocument();
        expect(onSafeStateChange).not.toHaveBeenCalled();

        await userEvent.click(screen.getByRole('button', { name: closeLabel }));
        expect(onClose).toHaveBeenCalledWith(true);

        await userEvent.click(await findButton(retryLabel));
        expect(await findButton(doneLabel)).toBeInTheDocument();
        expect(signSpy).toHaveBeenCalledTimes(1);
    });

    it('can be left while the submission is slow, which then finishes in the background', async () => {
        jest.useFakeTimers();
        const user = userEvent.setup({
            advanceTimers: jest.advanceTimersByTime,
        });
        let accept: ((value: SafeSignatureSubmission) => void) | undefined;
        confirmSpy.mockReturnValue(
            new Promise((resolve) => {
                accept = resolve;
            }),
        );
        const { unmount } = render(createTestComponent());

        await clickSign(user);
        await waitFor(() =>
            expect(
                screen.getByRole('button', { name: closeLabel }),
            ).toBeDisabled(),
        );

        act(() => jest.advanceTimersByTime(14_000));
        await user.click(
            screen.getByRole('button', {
                name: `${sharedKey}.footer.proceedAnyway`,
            }),
        );
        expect(onClose).toHaveBeenCalledWith(true);

        unmount();
        await act(async () => accept?.(SafeSignatureSubmission.ACCEPTED));
        expect(onSafeStateChange).toHaveBeenCalledTimes(1);
    });

    it('does not submit a signature given after the dialog was closed', async () => {
        let finishSigning: ((value: string) => void) | undefined;
        signSpy.mockReturnValue(
            new Promise((resolve) => {
                finishSigning = resolve;
            }),
        );
        const { unmount } = render(createTestComponent());

        await clickSign();
        await waitFor(() => expect(signSpy).toHaveBeenCalled());
        await userEvent.click(screen.getByRole('button', { name: closeLabel }));
        expect(onClose).toHaveBeenCalledWith(false);

        unmount();
        await act(async () => finishSigning?.(signature));
        await new Promise((resolve) => setTimeout(resolve, 200));
        expect(confirmSpy).not.toHaveBeenCalled();
    });

    describe('analytics', () => {
        const events = () => trackSpy.mock.calls.map(([event]) => event);

        it.each([
            {
                label: 'a new transaction',
                isQueued: false,
                flow: 'safe_transaction_create',
            },
            {
                label: 'a queued transaction',
                isQueued: true,
                flow: 'safe_transaction_sign',
            },
        ] as const)(
            'tracks an attempt to sign $label and its success once',
            async ({ isQueued, flow }) => {
                render(createTestComponent({ isQueued }));
                await clickSign();
                await findButton(doneLabel);

                expect(events()).toEqual([`${flow}_start`, `${flow}_success`]);
                expect(trackSpy).toHaveBeenCalledWith(
                    `${flow}_start`,
                    { network, confirmations: 1 },
                    expect.objectContaining({ targetAddress: safeAddress }),
                );
            },
        );

        it.each([
            {
                label: 'the checks',
                step: 'check',
                mock: () => initForOwnerSpy.mockRejectedValue(new Error('No')),
                failure: { errorClass: expect.any(String) },
            },
            {
                label: 'the wallet',
                step: 'sign',
                mock: () =>
                    signSpy.mockRejectedValue(
                        new UserRejectedRequestError(new Error('Rejected')),
                    ),
                failure: { status: 'wallet_rejected' },
            },
            {
                label: 'the service',
                step: 'submit',
                mock: () => confirmSpy.mockRejectedValue(refusal),
                failure: { errorClass: expect.any(String) },
            },
        ])(
            'tracks an attempt refused by $label as failed',
            async ({ step, mock, failure }) => {
                mock();
                render(createTestComponent());
                await clickSign();

                await waitFor(() =>
                    expect(trackSpy).toHaveBeenLastCalledWith(
                        'safe_transaction_sign_failed',
                        expect.objectContaining({ step, ...failure }),
                        expect.anything(),
                    ),
                );
            },
        );
    });

    describe('with a transaction that needs caution', () => {
        const mockTransaction = () => {
            const prepared = generatePrepared();
            prepare.mockResolvedValue({
                ...prepared,
                transaction: { ...prepared.transaction, operation: 1 },
            });
        };

        it('warns until the signature is submitted', async () => {
            mockTransaction();
            render(createTestComponent());

            expect(await findButton(signLabel)).toHaveClass(
                'bg-warning-default',
            );
            expect(screen.getByText(/externalCode.title/)).toBeInTheDocument();

            await clickSign();
            expect(await findButton(doneLabel)).not.toHaveClass(
                'bg-warning-default',
            );
            expect(
                screen.queryByText(/externalCode.title/),
            ).not.toBeInTheDocument();
        });

        it('does not warn about a transaction the owner just composed', async () => {
            mockTransaction();
            render(createTestComponent({ action: 'create', isQueued: false }));

            expect(await findButton(signLabel)).not.toHaveClass(
                'bg-warning-default',
            );
            expect(
                screen.queryByText(/externalCode.title/),
            ).not.toBeInTheDocument();
        });
    });
});
