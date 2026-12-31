import { Dialog, GukModulesProvider } from '@aragon/gov-ui-kit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { type Hex, UserRejectedRequestError } from 'viem';
import { ApplicationDialogId } from '@/modules/application/constants/applicationDialogId';
import * as walletAccountApi from '@/modules/application/hooks/useWalletAccount';
import {
    generateSafeConfirmation,
    generateSafeMultisigTransaction,
} from '@/plugins/safeMultisigPlugin/testUtils';
import { Network } from '@/shared/api/daoService';
import * as safeServiceApi from '@/shared/api/safeService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import * as networkSwitchApi from '@/shared/hooks/useNetworkSwitch';
import {
    generateDialogContext,
    generateReactQueryResultSuccessWithData,
} from '@/shared/testUtils';
import { monitoringUtils } from '@/shared/utils/monitoringUtils';
import { pendingTransactionManager } from '@/shared/utils/pendingTransactionManager';
import { plausibleAnalyticsUtils } from '@/shared/utils/plausibleAnalyticsUtils';
import { SafeExecutionOutcome } from '../../utils/safeExecutionOutcomeUtils';
import { safeProtocolKitUtils } from '../../utils/safeProtocolKitUtils';
import {
    type IQueuedSafeTransaction,
    type ISafeSettledExecution,
    SafeExecutionPendingError,
    SafeExecutionResult,
    SafeExecutionSubmissionError,
    SafeOperationError,
    safeTransactionOperationUtils,
} from '../../utils/safeTransactionOperationUtils';
import { SafeExecuteTransactionDialog } from './safeExecuteTransactionDialog';

describe('<SafeExecuteTransactionDialog /> component', () => {
    const dialogId = 'execute-transaction';
    // Not an owner: any wallet can execute.
    const sender = '0x0000000000000000000000000000000000000099';
    const owner = '0x0000000000000000000000000000000000000011';
    const safeAddress = '0x0000000000000000000000000000000000000001';
    const network = Network.ETHEREUM_SEPOLIA;
    const chainId = networkDefinitions[network].id;
    const safeTxHash = `0x${'1'.repeat(64)}`;
    const firstHash = `0x${'4'.repeat(64)}` as Hex;
    const secondHash = `0x${'5'.repeat(64)}` as Hex;

    const translationKey = 'app.safe.safeExecuteTransactionDialog';
    const sharedKey = 'app.shared.transactionDialog';

    const reference = { network, safeAddress, safeTxHash };
    const readOnlyKit = { kit: 'read' } as never;
    const senderKit = { kit: 'sender' } as never;

    const transaction = generateSafeMultisigTransaction({
        safeTxHash,
        nonce: '7',
        confirmations: [generateSafeConfirmation({ owner })],
    });
    const prepared: IQueuedSafeTransaction = {
        owners: [owner],
        threshold: 1,
        currentNonce: 7,
        transaction,
        safeTransaction: { nonce: 7 } as never,
    };

    const networkSwitch: networkSwitchApi.IUseNetworkSwitchReturn = {
        requiredChainId: chainId,
        isCrossNetworkTransaction: false,
        networkName: 'Sepolia',
        switchChainStatus: 'idle',
        withNetworkSwitch: (onSend) => onSend(),
    };

    const executed = (hash = firstHash): ISafeSettledExecution => ({
        result: SafeExecutionResult.EXECUTED,
        hash,
        outcome: SafeExecutionOutcome.EXECUTION_SUCCESS,
    });
    const failed = (
        outcome: Exclude<
            SafeExecutionOutcome,
            SafeExecutionOutcome.EXECUTION_SUCCESS
        >,
        hash = firstHash,
    ): ISafeSettledExecution => ({
        result: SafeExecutionResult.FAILED,
        hash,
        outcome,
    });

    const useWalletAccountSpy = jest.spyOn(
        walletAccountApi,
        'useWalletAccount',
    );
    const useNetworkSwitchSpy = jest.spyOn(
        networkSwitchApi,
        'useNetworkSwitch',
    );
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    const usePendingSafeTransactionSpy = jest.spyOn(
        safeServiceApi,
        'useSafePendingTransaction',
    );
    const initReadOnlySpy = jest.spyOn(safeProtocolKitUtils, 'initReadOnly');
    const initForOwnerSpy = jest.spyOn(safeProtocolKitUtils, 'initForOwner');
    const getOwnerConnectionSpy = jest.spyOn(
        safeProtocolKitUtils,
        'getOwnerConnection',
    );
    const prepareSpy = jest.spyOn(
        safeTransactionOperationUtils,
        'prepareExecution',
    );
    const sendSpy = jest.spyOn(safeTransactionOperationUtils, 'send');
    const followSpy = jest.spyOn(safeTransactionOperationUtils, 'follow');
    const logErrorSpy = jest.spyOn(monitoringUtils, 'logError');
    const trackSpy = jest.spyOn(plausibleAnalyticsUtils, 'track');

    let queryClient: QueryClient;

    const open = jest.fn();
    const close = jest.fn();
    const onSafeStateChange = jest.fn();

    beforeEach(() => {
        queryClient = new QueryClient();
        useWalletAccountSpy.mockReturnValue({
            address: sender,
            chainId,
            isConnecting: false,
            isReconnecting: false,
        });
        useNetworkSwitchSpy.mockReturnValue(networkSwitch);
        useDialogContextSpy.mockReturnValue(
            generateDialogContext({ open, close }),
        );
        usePendingSafeTransactionSpy.mockReturnValue(
            generateReactQueryResultSuccessWithData(transaction),
        );
        initReadOnlySpy.mockResolvedValue(readOnlyKit);
        initForOwnerSpy.mockResolvedValue(senderKit);
        getOwnerConnectionSpy.mockReturnValue({} as never);
        prepareSpy.mockResolvedValue(prepared);
        sendSpy.mockResolvedValue({ hash: firstHash });
        followSpy.mockResolvedValue(executed());
        logErrorSpy.mockImplementation(() => undefined);
        trackSpy.mockImplementation(() => undefined);
    });

    afterEach(() => {
        jest.useRealTimers();
        act(() => pendingTransactionManager.clearActive());
        for (const spy of [
            useWalletAccountSpy,
            useNetworkSwitchSpy,
            useDialogContextSpy,
            usePendingSafeTransactionSpy,
            initReadOnlySpy,
            initForOwnerSpy,
            getOwnerConnectionSpy,
            prepareSpy,
            sendSpy,
            followSpy,
            logErrorSpy,
            trackSpy,
            open,
            close,
            onSafeStateChange,
        ]) {
            spy.mockReset();
        }
    });

    const createTestComponent = () => (
        <GukModulesProvider>
            <QueryClientProvider client={queryClient}>
                <Dialog.Root open={true}>
                    <SafeExecuteTransactionDialog
                        location={{
                            id: dialogId,
                            params: { ...reference, onSafeStateChange },
                        }}
                    />
                </Dialog.Root>
            </QueryClientProvider>
        </GukModulesProvider>
    );

    const signLabel = `${sharedKey}.footer.approve.idle`;
    const pendingLabel = `${sharedKey}.footer.approve.pending`;
    const resendLabel = `${sharedKey}.footer.approve.error`;
    const resendSlowLabel = `${sharedKey}.footer.confirm.warning`;
    const retryLabel = `${sharedKey}.footer.retry`;
    const closeLabel = `${sharedKey}.footer.cancel`;
    const doneLabel = `${translationKey}.done`;
    const notExecutableLabel = 'app.safe.safeOperationError.notExecutable';

    const findButton = (name: string) => screen.findByRole('button', { name });

    const clickSign = async (user = userEvent.setup()) =>
        user.click(await findButton(signLabel));

    /** Follows each execution until the test settles it. */
    const holdFollowing = () => {
        const settlers: [Hex, (report: ISafeSettledExecution) => void][] = [];
        followSpy.mockImplementation(
            ({ hash }) =>
                new Promise((resolve) => {
                    settlers.push([hash, resolve]);
                }),
        );

        return (hash: Hex, report: ISafeSettledExecution) =>
            act(async () =>
                settlers
                    .filter(([followedHash]) => followedHash === hash)
                    .map(([, resolve]) => resolve(report)),
            );
    };

    const events = () => trackSpy.mock.calls.map(([event]) => event);

    it('prepares, sends and follows the execution as any wallet', async () => {
        render(createTestComponent());

        expect(
            screen.getByText(`${translationKey}.description`),
        ).toBeInTheDocument();
        expect(screen.getByText('#7')).toBeInTheDocument();
        await findButton(signLabel);
        expect(prepareSpy).toHaveBeenLastCalledWith({
            ...reference,
            protocolKit: readOnlyKit,
        });
        expect(initForOwnerSpy).not.toHaveBeenCalled();

        await clickSign();
        const done = await findButton(doneLabel);

        expect(prepareSpy).toHaveBeenLastCalledWith({
            ...reference,
            protocolKit: senderKit,
        });
        expect(sendSpy).toHaveBeenCalledWith({
            ...reference,
            protocolKit: senderKit,
            safeTransaction: prepared.safeTransaction,
            confirmations: transaction.confirmations,
            sender,
            assertWallet: expect.any(Function),
        });
        expect(followSpy).toHaveBeenCalledWith(
            expect.objectContaining({ ...reference, hash: firstHash }),
        );
        expect(onSafeStateChange).toHaveBeenCalledTimes(1);
        expect(pendingTransactionManager.getActive()).toEqual([]);

        await userEvent.click(done);
        expect(close).toHaveBeenCalledWith(dialogId);
    });

    it('does not send as an account switched to in the meantime', async () => {
        render(createTestComponent());
        await clickSign();
        await findButton(doneLabel);
        const { assertWallet } = sendSpy.mock.calls[0][0];

        expect(assertWallet).not.toThrow();
        getOwnerConnectionSpy.mockReturnValue(undefined);
        expect(assertWallet).toThrow();
    });

    it('is still finished when opened again before the page is up to date', async () => {
        const { unmount } = render(createTestComponent());
        await clickSign();
        await findButton(doneLabel);
        unmount();
        prepareSpy.mockClear();

        render(createTestComponent());
        expect(await findButton(doneLabel)).toBeInTheDocument();
        expect(screen.getAllByTestId('CHECKMARK')).toHaveLength(3);
        expect(prepareSpy).not.toHaveBeenCalled();
    });

    it('finishes as normal when the calls of the transaction failed, which uses its nonce too', async () => {
        followSpy.mockResolvedValue(
            failed(SafeExecutionOutcome.EXECUTION_FAILURE),
        );
        render(createTestComponent());

        await clickSign();

        expect(await findButton(doneLabel)).toBeInTheDocument();
        expect(onSafeStateChange).toHaveBeenCalledTimes(1);
    });

    it('refreshes the page when the transaction can no longer be executed, and prepares again on retry', async () => {
        prepareSpy.mockRejectedValueOnce(
            new SafeOperationError('notExecutable'),
        );
        render(createTestComponent());

        expect(await screen.findByText(notExecutableLabel)).toBeInTheDocument();
        expect(onSafeStateChange).toHaveBeenCalledTimes(1);

        await userEvent.click(await findButton(retryLabel));
        expect(await findButton(signLabel)).toBeInTheDocument();
    });

    it('does not refresh the page when it cannot be prepared for another reason', async () => {
        prepareSpy.mockRejectedValueOnce(new Error('Down'));
        render(createTestComponent());

        expect(
            await screen.findByText(`${sharedKey}.step.PREPARE.errorLabel`),
        ).toBeInTheDocument();
        expect(onSafeStateChange).not.toHaveBeenCalled();
    });

    it.each([
        {
            result: SafeExecutionResult.NONCE_CHANGED,
            text: notExecutableLabel,
            refreshes: 1,
        },
        {
            result: SafeExecutionResult.AUTHORITY_CHANGED,
            text: notExecutableLabel,
            refreshes: 1,
        },
        {
            result: SafeExecutionResult.REJECTED,
            text: 'app.safe.safeOperationError.simulationFailed',
            refreshes: 0,
        },
        {
            result: SafeExecutionResult.CONTRACT_WALLET_UNSUPPORTED,
            text: 'app.safe.safeOperationError.contractWalletUnsupported',
            refreshes: 0,
        },
    ] as const)(
        'says why an execution refused as $result was not sent',
        async ({ result, text, refreshes }) => {
            sendSpy.mockResolvedValue({ result });
            render(createTestComponent());

            await clickSign();

            expect(await screen.findByText(text)).toBeInTheDocument();
            expect(await findButton(retryLabel)).toBeInTheDocument();
            expect(onSafeStateChange).toHaveBeenCalledTimes(refreshes);
            expect(followSpy).not.toHaveBeenCalled();
            expect(events()).toEqual([
                'safe_transaction_execute_start',
                'safe_transaction_execute_failed',
            ]);
        },
    );

    it('sends again after a rejection in the wallet', async () => {
        sendSpy.mockRejectedValueOnce(
            new UserRejectedRequestError(new Error('Rejected')),
        );
        render(createTestComponent());

        await clickSign();
        expect(
            await screen.findByText(`${sharedKey}.step.APPROVE.errorLabel`),
        ).toBeInTheDocument();
        expect(trackSpy).toHaveBeenLastCalledWith(
            'safe_transaction_execute_failed',
            expect.objectContaining({ status: 'wallet_rejected' }),
            expect.anything(),
        );

        await userEvent.click(await findButton(resendLabel));
        expect(await findButton(doneLabel)).toBeInTheDocument();
    });

    describe('unknown whether it was sent', () => {
        const uncertainLabel = `${translationKey}.uncertain`;

        const renderUncertain = async () => {
            sendSpy.mockRejectedValueOnce(
                new SafeExecutionSubmissionError('Answer lost'),
            );
            const view = render(createTestComponent());
            await clickSign();
            expect(await screen.findByText(uncertainLabel)).toBeInTheDocument();

            return view;
        };

        const confirmResend = async () => {
            await userEvent.click(await findButton(resendLabel));
            const [id, options] = open.mock.lastCall ?? [];
            expect(id).toBe(ApplicationDialogId.RETRY_TRANSACTION_WARNING);

            await act(async () => options.params.onRetry());
        };

        it('sends again only after a warning', async () => {
            await renderUncertain();

            expect(
                screen.queryByText(`${sharedKey}.step.APPROVE.errorLabel`),
            ).not.toBeInTheDocument();
            expect(events()).toEqual(['safe_transaction_execute_start']);

            await userEvent.click(await findButton(resendLabel));
            expect(sendSpy).toHaveBeenCalledTimes(1);

            await confirmResend();
            expect(await findButton(doneLabel)).toBeInTheDocument();
            expect(sendSpy).toHaveBeenCalledTimes(2);
            expect(pendingTransactionManager.getActive()).toEqual([]);
        });

        it('still warns after the dialog was closed', async () => {
            const { unmount } = await renderUncertain();
            unmount();
            render(createTestComponent());

            expect(await screen.findByText(uncertainLabel)).toBeInTheDocument();
            expect(await findButton(resendLabel)).toBeInTheDocument();
        });

        it('still warns when the wallet rejects the second one', async () => {
            await renderUncertain();
            sendSpy.mockRejectedValueOnce(
                new UserRejectedRequestError(new Error('Rejected')),
            );

            await confirmResend();
            expect(await screen.findByText(uncertainLabel)).toBeInTheDocument();
        });

        it('waits for the second one when reopened while the wallet is open', async () => {
            const { unmount } = await renderUncertain();
            sendSpy.mockReturnValueOnce(new Promise(() => undefined));
            await confirmResend();
            unmount();
            render(createTestComponent());

            expect(await findButton(pendingLabel)).toBeDisabled();
        });

        it('stops warning once the transaction can no longer be executed', async () => {
            await renderUncertain();
            prepareSpy.mockRejectedValueOnce(
                new SafeOperationError('notExecutable'),
            );

            await confirmResend();
            expect(
                await screen.findByText(notExecutableLabel),
            ).toBeInTheDocument();
            expect(onSafeStateChange).toHaveBeenCalledTimes(1);
            expect(pendingTransactionManager.getActive()).toEqual([]);
        });
    });

    it.each([
        SafeExecutionOutcome.OUTER_REVERT,
        SafeExecutionOutcome.UNMATCHED,
    ] as const)(
        'offers to send again when the nonce was not used (%s)',
        async (outcome) => {
            followSpy.mockResolvedValueOnce(failed(outcome));
            sendSpy
                .mockResolvedValueOnce({ hash: firstHash })
                .mockResolvedValue({ hash: secondHash });
            render(createTestComponent());

            await clickSign();
            expect(
                await screen.findByText(`${sharedKey}.step.CONFIRM.errorLabel`),
            ).toBeInTheDocument();
            expect(onSafeStateChange).not.toHaveBeenCalled();

            await userEvent.click(await findButton(retryLabel));
            expect(await findButton(doneLabel)).toBeInTheDocument();
            expect(followSpy).toHaveBeenLastCalledWith(
                expect.objectContaining({ hash: secondHash }),
            );
        },
    );

    it('offers to send again after the transaction is cancelled in the wallet', async () => {
        const settle = holdFollowing();
        render(createTestComponent());
        await clickSign();
        await waitFor(() => expect(followSpy).toHaveBeenCalledTimes(1));

        act(() => followSpy.mock.calls[0][0].onSubmitted?.(secondHash));
        await settle(
            firstHash,
            failed(SafeExecutionOutcome.UNMATCHED, secondHash),
        );

        expect(await findButton(retryLabel)).toBeInTheDocument();
        expect(pendingTransactionManager.getActive()).toEqual([]);
    });

    it('keeps following when the receipt cannot be read', async () => {
        jest.useFakeTimers();
        const user = userEvent.setup({
            advanceTimers: jest.advanceTimersByTime,
        });
        followSpy.mockRejectedValueOnce(
            new SafeExecutionPendingError(firstHash),
        );
        render(createTestComponent());

        await clickSign(user);
        await waitFor(() => expect(followSpy).toHaveBeenCalledTimes(1));
        await act(() => jest.advanceTimersByTimeAsync(10_000));

        expect(await findButton(doneLabel)).toBeInTheDocument();
        expect(sendSpy).toHaveBeenCalledTimes(1);
    });

    it('follows an execution sent before instead of sending another one', async () => {
        const settle = holdFollowing();
        const { unmount } = render(createTestComponent());
        await clickSign();
        await waitFor(() => expect(followSpy).toHaveBeenCalledTimes(1));
        expect(screen.getByRole('button', { name: closeLabel })).toBeDisabled();
        unmount();
        prepareSpy.mockClear();

        render(createTestComponent());
        await waitFor(() => expect(followSpy).toHaveBeenCalledTimes(2));
        expect(
            screen.getByRole('link', {
                name: `${sharedKey}.step.CONFIRM.addon`,
            }),
        ).toHaveAttribute('href', expect.stringContaining(firstHash));

        // Both dialogs follow it, and only one of them settles it.
        await settle(firstHash, executed());
        expect(await findButton(doneLabel)).toBeInTheDocument();
        expect(prepareSpy).not.toHaveBeenCalled();
        expect(sendSpy).toHaveBeenCalledTimes(1);
        expect(onSafeStateChange).toHaveBeenCalledTimes(1);
        expect(events()).toEqual([
            'safe_transaction_execute_start',
            'safe_transaction_execute_success',
        ]);
    });

    it('follows an execution confirmed in the wallet after the dialog was closed', async () => {
        let finishSending: ((value: { hash: Hex }) => void) | undefined;
        sendSpy.mockReturnValue(
            new Promise((resolve) => {
                finishSending = resolve;
            }),
        );
        const { unmount } = render(createTestComponent());

        await clickSign();
        await waitFor(() => expect(sendSpy).toHaveBeenCalled());
        await userEvent.click(screen.getByRole('button', { name: closeLabel }));
        expect(close).toHaveBeenCalledWith(dialogId);

        unmount();
        await act(async () => finishSending?.({ hash: firstHash }));
        await waitFor(() => expect(onSafeStateChange).toHaveBeenCalledTimes(1));
    });

    it('can sign again after it was closed during a network switch', async () => {
        const withNetworkSwitch = jest.fn();
        // The answer to a switch never arrives once the dialog is closed.
        useNetworkSwitchSpy.mockReturnValue({
            ...networkSwitch,
            withNetworkSwitch,
        });
        const { unmount } = render(createTestComponent());
        await clickSign();
        await waitFor(() => expect(withNetworkSwitch).toHaveBeenCalled());
        unmount();

        useNetworkSwitchSpy.mockReturnValue(networkSwitch);
        render(createTestComponent());
        await clickSign();
        expect(await findButton(doneLabel)).toBeInTheDocument();
    });

    describe('reopened while the wallet is open', () => {
        const reopen = async () => {
            let settleSending: {
                resolve: (value: { hash: Hex }) => void;
                reject: (error: unknown) => void;
            };
            sendSpy.mockReturnValueOnce(
                new Promise((resolve, reject) => {
                    settleSending = { resolve, reject };
                }),
            );
            const { unmount } = render(createTestComponent());
            await clickSign();
            await waitFor(() => expect(sendSpy).toHaveBeenCalled());
            unmount();
            render(createTestComponent());
            expect(await findButton(pendingLabel)).toBeDisabled();

            return settleSending!;
        };

        it('waits for the open request instead of sending another one, then follows it', async () => {
            const settle = holdFollowing();
            const { resolve } = await reopen();

            await act(async () => resolve({ hash: firstHash }));
            await waitFor(() => expect(followSpy).toHaveBeenCalledTimes(2));
            expect(
                screen.getByRole('link', {
                    name: new RegExp(`${sharedKey}.step.CONFIRM.addon`),
                }),
            ).toHaveAttribute('href', expect.stringContaining(firstHash));

            await settle(firstHash, executed());
            expect(await findButton(doneLabel)).toBeInTheDocument();
            expect(sendSpy).toHaveBeenCalledTimes(1);
        });

        it('can sign again once the wallet rejects the open request', async () => {
            const { reject } = await reopen();

            await act(async () =>
                reject(new UserRejectedRequestError(new Error('Rejected'))),
            );
            await clickSign();

            expect(await findButton(doneLabel)).toBeInTheDocument();
            expect(sendSpy).toHaveBeenCalledTimes(2);
        });
    });

    describe('slow confirmation', () => {
        const renderSlow = async () => {
            jest.useFakeTimers();
            const user = userEvent.setup({
                advanceTimers: jest.advanceTimersByTime,
            });
            const settle = holdFollowing();
            const { unmount } = render(createTestComponent());
            await clickSign(user);
            await waitFor(() => expect(followSpy).toHaveBeenCalled());
            act(() => jest.advanceTimersByTime(90_000));

            return { user, settle, unmount };
        };

        const resend = async (
            user: Awaited<ReturnType<typeof renderSlow>>['user'],
        ) => {
            await user.click(await findButton(resendSlowLabel));
            const [id, options] = open.mock.lastCall ?? [];
            expect(id).toBe(ApplicationDialogId.RETRY_TRANSACTION_WARNING);
            expect(options).toEqual(expect.objectContaining({ stack: true }));

            await act(async () => options.params.onRetry());
        };

        it('warns after 90 seconds, can be closed, and still finishes', async () => {
            const { settle } = await renderSlow();

            expect(
                screen.getByText(`${sharedKey}.confirmWarning.title`),
            ).toBeInTheDocument();
            expect(
                screen.getByText(`${sharedKey}.step.CONFIRM.warningLabel`),
            ).toBeInTheDocument();
            expect(
                screen.getByRole('button', { name: closeLabel }),
            ).toBeEnabled();

            await settle(firstHash, executed());
            expect(await findButton(doneLabel)).toBeInTheDocument();
        });

        it('sends again only after a warning, and finishes with whichever execution is mined', async () => {
            const { user, settle } = await renderSlow();
            sendSpy.mockResolvedValue({ hash: secondHash });

            await resend(user);
            await waitFor(() => expect(followSpy).toHaveBeenCalledTimes(2));
            expect(sendSpy).toHaveBeenCalledTimes(2);
            expect(
                screen.queryByText(`${sharedKey}.confirmWarning.title`),
            ).not.toBeInTheDocument();

            await settle(firstHash, executed(firstHash));
            expect(await findButton(doneLabel)).toBeInTheDocument();

            await settle(
                secondHash,
                failed(SafeExecutionOutcome.OUTER_REVERT, secondHash),
            );
            expect(await findButton(doneLabel)).toBeInTheDocument();
            expect(onSafeStateChange).toHaveBeenCalledTimes(1);
        });

        it('still settles the first execution when it is mined before the second is sent', async () => {
            const { user, settle } = await renderSlow();
            prepareSpy.mockRejectedValueOnce(
                new SafeOperationError('notExecutable'),
            );

            await resend(user);
            await settle(firstHash, executed());

            expect(await findButton(doneLabel)).toBeInTheDocument();
            expect(events()).toContain('safe_transaction_execute_success');
        });

        it('warns again before another one when the wallet rejects the second', async () => {
            const { user } = await renderSlow();
            sendSpy.mockRejectedValueOnce(
                new UserRejectedRequestError(new Error('Rejected')),
            );
            await resend(user);
            open.mockClear();

            await user.click(await findButton(resendLabel));
            expect(open).toHaveBeenCalledWith(
                ApplicationDialogId.RETRY_TRANSACTION_WARNING,
                expect.anything(),
            );
            expect(sendSpy).toHaveBeenCalledTimes(2);
        });

        it('settles the first execution when the answer to the second is lost', async () => {
            const { user, settle } = await renderSlow();
            sendSpy.mockRejectedValueOnce(
                new SafeExecutionSubmissionError('Answer lost'),
            );
            await resend(user);
            expect(
                await screen.findByText(`${translationKey}.uncertain`),
            ).toBeInTheDocument();

            await settle(firstHash, executed());
            expect(onSafeStateChange).toHaveBeenCalledTimes(1);
            expect(events()).toContain('safe_transaction_execute_success');
            expect(pendingTransactionManager.getActive()).toEqual([]);
        });

        it.each([
            { answer: 'confirms', followed: secondHash },
            { answer: 'rejects', followed: firstHash },
        ])(
            'waits for the second one when reopened while the wallet is open, and follows the right one when it $answer',
            async ({ answer, followed }) => {
                const { user, unmount } = await renderSlow();
                let answerWallet: () => void = () => undefined;
                sendSpy.mockReturnValueOnce(
                    new Promise((resolve, reject) => {
                        answerWallet = () =>
                            answer === 'confirms'
                                ? resolve({ hash: secondHash })
                                : reject(
                                      new UserRejectedRequestError(
                                          new Error('Rejected'),
                                      ),
                                  );
                    }),
                );
                await resend(user);
                await waitFor(() => expect(sendSpy).toHaveBeenCalledTimes(2));
                unmount();
                followSpy.mockClear();
                render(createTestComponent());

                expect(await findButton(pendingLabel)).toBeDisabled();
                expect(followSpy).not.toHaveBeenCalled();

                await act(async () => answerWallet());
                await waitFor(() =>
                    expect(followSpy).toHaveBeenLastCalledWith(
                        expect.objectContaining({ hash: followed }),
                    ),
                );
                expect(
                    screen.getByRole('link', {
                        name: new RegExp(`${sharedKey}.step.CONFIRM.addon`),
                    }),
                ).toHaveAttribute('href', expect.stringContaining(followed));
            },
        );

        it.each([
            { order: 'before', hashes: [secondHash, firstHash] },
            { order: 'after', hashes: [firstHash, secondHash] },
        ])(
            'finishes with the first execution when the second is reverted $order it',
            async ({ hashes }) => {
                const { user, settle } = await renderSlow();
                sendSpy.mockResolvedValue({ hash: secondHash });
                await resend(user);
                await waitFor(() => expect(followSpy).toHaveBeenCalledTimes(2));

                for (const hash of hashes) {
                    await settle(
                        hash,
                        hash === firstHash
                            ? executed()
                            : failed(SafeExecutionOutcome.OUTER_REVERT, hash),
                    );
                    await act(() => jest.advanceTimersByTimeAsync(0));
                }

                expect(await findButton(doneLabel)).toBeInTheDocument();
                expect(
                    screen.getByRole('link', {
                        name: new RegExp(`${sharedKey}.step.CONFIRM.addon`),
                    }),
                ).toHaveAttribute('href', expect.stringContaining(firstHash));
                expect(onSafeStateChange).toHaveBeenCalledTimes(1);
                expect(
                    events().filter(
                        (event) => event === 'safe_transaction_execute_success',
                    ),
                ).toHaveLength(1);
            },
        );

        it.each([
            {
                answer: 'is lost',
                sending: () =>
                    Promise.reject(
                        new SafeExecutionSubmissionError('Answer lost'),
                    ),
            },
            {
                answer: 'is a rejection',
                sending: () =>
                    Promise.reject(
                        new UserRejectedRequestError(new Error('Rejected')),
                    ),
            },
            {
                answer: 'is a hash',
                sending: () => Promise.resolve({ hash: secondHash }),
            },
        ])(
            'stays finished when the answer to the second $answer after the first is mined, also when reopened',
            async ({ sending }) => {
                const { user, settle, unmount } = await renderSlow();
                let answerWallet: () => void = () => undefined;
                sendSpy.mockReturnValueOnce(
                    new Promise((resolve) => {
                        answerWallet = () => resolve(sending());
                    }),
                );
                await resend(user);
                await waitFor(() => expect(sendSpy).toHaveBeenCalledTimes(2));
                unmount();
                render(createTestComponent());
                await findButton(pendingLabel);

                await settle(firstHash, executed());
                await act(async () => answerWallet());

                expect(await findButton(doneLabel)).toBeInTheDocument();
                expect(pendingTransactionManager.getActive()).toEqual([]);
                expect(onSafeStateChange).toHaveBeenCalledTimes(1);
            },
        );

        it('keeps the second execution when the wallet replaces the first one', async () => {
            const { user } = await renderSlow();
            const replacedHash = `0x${'6'.repeat(64)}` as Hex;
            sendSpy.mockResolvedValue({ hash: secondHash });
            await resend(user);
            await waitFor(() => expect(followSpy).toHaveBeenCalledTimes(2));

            const [first] = followSpy.mock.calls[0];
            act(() => first.onSubmitted?.(replacedHash));

            expect(pendingTransactionManager.getActive()).toEqual([
                [
                    expect.any(String),
                    expect.objectContaining({ hash: secondHash }),
                ],
            ]);
        });

        it('keeps the hash of a replacement, also when it is replaced again', async () => {
            await renderSlow();
            const [first] = followSpy.mock.calls[0];

            act(() => first.onSubmitted?.(`0x${'6'.repeat(64)}`));
            act(() => first.onSubmitted?.(secondHash));

            expect(pendingTransactionManager.getActive()).toEqual([
                [
                    expect.any(String),
                    expect.objectContaining({ hash: secondHash }),
                ],
            ]);
        });

        it('keeps the second execution when the first one is reverted', async () => {
            const { user, settle } = await renderSlow();
            sendSpy.mockResolvedValue({ hash: secondHash });
            await resend(user);
            await waitFor(() => expect(followSpy).toHaveBeenCalledTimes(2));

            await settle(firstHash, failed(SafeExecutionOutcome.OUTER_REVERT));

            expect(pendingTransactionManager.getActive()).toEqual([
                [
                    expect.any(String),
                    expect.objectContaining({ hash: secondHash }),
                ],
            ]);
        });
    });

    it('warns about a transaction that needs caution until it is executed', async () => {
        const riskyTransaction = {
            ...transaction,
            operation: 1,
        } as typeof transaction;
        usePendingSafeTransactionSpy.mockReturnValue(
            generateReactQueryResultSuccessWithData(riskyTransaction),
        );
        prepareSpy.mockResolvedValue({
            ...prepared,
            transaction: riskyTransaction,
        });
        render(createTestComponent());

        expect(await findButton(signLabel)).toHaveClass('bg-warning-default');
        expect(screen.getByText(/externalCode.title/)).toBeInTheDocument();

        await clickSign();
        expect(await findButton(doneLabel)).not.toHaveClass(
            'bg-warning-default',
        );
        expect(
            screen.queryByText(/externalCode.title/),
        ).not.toBeInTheDocument();
    });
});
