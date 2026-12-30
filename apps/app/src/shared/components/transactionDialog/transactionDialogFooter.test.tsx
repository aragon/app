import { IconType } from '@aragon/gov-ui-kit';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { TransactionReceipt } from 'viem';
import { TransactionType } from '@/shared/api/transactionService';
import { generateDialogContext } from '@/shared/testUtils';
import { testLogger } from '@/test/utils';
import * as useDialogContext from '../dialogProvider';
import {
    type ITransactionDialogStep,
    TransactionDialogStep,
} from './transactionDialog.api';
import {
    type ITransactionDialogFooterProps,
    TransactionDialogFooter,
} from './transactionDialogFooter';

describe('<TransactionDialogFooter /> component', () => {
    const useDialogContextSpy = jest.spyOn(
        useDialogContext,
        'useDialogContext',
    );

    beforeEach(() => {
        useDialogContextSpy.mockReturnValue(generateDialogContext());
    });

    const createTestComponent = (
        props?: Partial<ITransactionDialogFooterProps>,
    ) => {
        const completeProps: ITransactionDialogFooterProps = {
            submitLabel: 'label',
            onError: jest.fn(),
            successLink: { href: '', label: '' },
            ...props,
        };

        return <TransactionDialogFooter {...completeProps} />;
    };

    it('renders a button with the specified label and a cancel button', () => {
        const submitLabel = 'next-step';
        render(createTestComponent({ submitLabel }));
        expect(
            screen.getByRole('button', { name: submitLabel }),
        ).toBeInTheDocument();
        const cancelButton = screen.getByRole('button', {
            name: /transactionDialog.footer.cancel/,
        });
        expect(cancelButton).toBeInTheDocument();
        expect(cancelButton).not.toBeDisabled();
    });

    it('closes the dialog on cancel button click and calls the onCancelClick property', async () => {
        const close = jest.fn();
        const onCancelClick = jest.fn();
        useDialogContextSpy.mockReturnValue(generateDialogContext({ close }));
        render(createTestComponent({ onCancelClick }));
        await userEvent.click(
            screen.getByRole('button', {
                name: /transactionDialog.footer.cancel/,
            }),
        );
        expect(close).toHaveBeenCalled();
        expect(onCancelClick).toHaveBeenCalled();
    });

    it('closes only its own dialog when given a dialog id', async () => {
        const close = jest.fn();
        const onClick = jest.fn();
        const txReceipt = { from: '0x123' } as unknown as TransactionReceipt;
        const activeStep = {
            id: TransactionDialogStep.CONFIRM,
            meta: { state: 'success' },
        } as unknown as ITransactionDialogStep;
        useDialogContextSpy.mockReturnValue(generateDialogContext({ close }));

        const { rerender } = render(
            createTestComponent({
                dialogId: 'DIALOG',
                txReceipt,
                activeStep,
                successLink: { label: 'Continue', onClick },
            }),
        );
        await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
        expect(close).toHaveBeenCalledWith('DIALOG');
        expect(onClick).toHaveBeenCalledWith(txReceipt);

        close.mockClear();
        rerender(createTestComponent({ dialogId: 'DIALOG' }));
        await userEvent.click(
            screen.getByRole('button', {
                name: /transactionDialog.footer.cancel/,
            }),
        );
        expect(close).toHaveBeenCalledWith('DIALOG');
    });

    it('closes all dialogs on success when no dialog id is given', async () => {
        const close = jest.fn();
        const activeStep = {
            id: TransactionDialogStep.CONFIRM,
            meta: { state: 'success' },
        } as unknown as ITransactionDialogStep;
        useDialogContextSpy.mockReturnValue(generateDialogContext({ close }));

        render(
            createTestComponent({
                activeStep,
                successLink: { label: 'Continue', onClick: jest.fn() },
            }),
        );
        await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
        expect(close).toHaveBeenCalledWith(undefined);
    });

    it('uses receipt-free custom completion without closing the dialog', async () => {
        const close = jest.fn();
        const onClick = jest.fn();
        const completion = { label: 'Done', onClick };
        useDialogContextSpy.mockReturnValue(generateDialogContext({ close }));

        render(
            createTestComponent({
                mode: 'custom',
                isComplete: true,
                completion,
                activeStep: {
                    id: 'REVIEW',
                    meta: { state: 'error' },
                } as ITransactionDialogStep,
            }),
        );

        await userEvent.click(screen.getByRole('button', { name: 'Done' }));

        expect(onClick).toHaveBeenCalledTimes(1);
        expect(close).not.toHaveBeenCalled();
    });

    it.each(['idle', 'pending', 'error', 'warning'] as const)(
        'labels the primary action of a custom step in its %s state with the label of the step',
        (state) => {
            const activeStep = {
                id: 'SIGN',
                meta: { state, actionLabel: 'Sign message' },
            } as ITransactionDialogStep;
            render(createTestComponent({ mode: 'custom', activeStep }));

            expect(
                screen.getByRole('button', { name: 'Sign message' }),
            ).toBeInTheDocument();
        },
    );

    it('labels the completion of a custom flow with its own label, not with the one of the last step', () => {
        const activeStep = {
            id: 'SIGN',
            meta: { state: 'success', actionLabel: 'Sign message' },
        } as ITransactionDialogStep;
        render(
            createTestComponent({
                mode: 'custom',
                isComplete: true,
                completion: { label: 'Done' },
                activeStep,
            }),
        );

        expect(
            screen.getByRole('button', { name: 'Done' }),
        ).toBeInTheDocument();
    });

    it('labels the dismissal with the given label', () => {
        render(
            createTestComponent({
                mode: 'custom',
                dismissLabel: 'Continue in background',
            }),
        );

        expect(
            screen.getByRole('button', { name: 'Continue in background' }),
        ).toBeInTheDocument();
    });

    it('keeps completion disabled while a caller-owned gate is active', async () => {
        const onClick = jest.fn();

        render(
            createTestComponent({
                mode: 'custom',
                isComplete: true,
                completion: { label: 'Done', onClick },
                primaryActionDisabled: true,
            }),
        );

        const primaryButton = screen.getByRole('button', { name: 'Done' });
        expect(primaryButton).toBeDisabled();
        await userEvent.click(primaryButton);
        expect(onClick).not.toHaveBeenCalled();
    });

    it('disables the custom primary action while caller gates are unresolved', async () => {
        const action = jest.fn();
        render(
            createTestComponent({
                mode: 'custom',
                activeStep: {
                    id: 'REVIEW',
                    order: 0,
                    meta: { label: 'review', state: 'idle', action },
                },
                primaryActionDisabled: true,
            }),
        );

        const primaryButton = screen.getByRole('button', { name: 'label' });
        expect(primaryButton).toBeDisabled();
        await userEvent.click(primaryButton);
        expect(action).not.toHaveBeenCalled();
    });

    it('uses the scoped custom dismissal handler and disables it when requested', async () => {
        const close = jest.fn();
        const onDismiss = jest.fn();
        useDialogContextSpy.mockReturnValue(generateDialogContext({ close }));

        const { rerender } = render(
            createTestComponent({
                mode: 'custom',
                onDismiss,
            }),
        );

        await userEvent.click(
            screen.getByRole('button', {
                name: /transactionDialog.footer.cancel/,
            }),
        );
        expect(onDismiss).toHaveBeenCalledTimes(1);
        expect(close).not.toHaveBeenCalled();

        rerender(
            createTestComponent({
                mode: 'custom',
                disableCancel: true,
                onDismiss,
            }),
        );
        expect(
            screen.getByRole('button', {
                name: /transactionDialog.footer.cancel/,
            }),
        ).toBeDisabled();
    });

    it('disables the cancel button when the active step is confirm and its state is pending', () => {
        const activeStep = {
            id: TransactionDialogStep.CONFIRM,
            meta: { state: 'pending' },
        } as ITransactionDialogStep;
        render(createTestComponent({ activeStep }));
        expect(
            screen.getByRole('button', {
                name: /transactionDialog.footer.cancel/,
            }),
        ).toBeDisabled();
    });

    it('disables the cancel button when the active step is confirm and its state is success', () => {
        const activeStep = {
            id: TransactionDialogStep.CONFIRM,
            meta: { state: 'success' },
        } as ITransactionDialogStep;
        render(createTestComponent({ activeStep }));
        expect(
            screen.getByRole('button', {
                name: /transactionDialog.footer.cancel/,
            }),
        ).toBeDisabled();
    });

    it.each([{ state: 'idle' }, { state: 'pending' }, { state: 'error' }])(
        'renders the custom approve label when active step is approve and state is $state',
        ({ state }) => {
            const activeStep = {
                id: TransactionDialogStep.APPROVE,
                meta: { state },
            } as ITransactionDialogStep;
            render(createTestComponent({ activeStep }));
            expect(
                screen.getByRole('button', {
                    name: new RegExp(
                        `transactionDialog.footer.approve.${state}`,
                    ),
                }),
            ).toBeInTheDocument();
        },
    );

    it('keeps the cancel button enabled and offers a retry action when the confirm step warns', async () => {
        const confirmAction = jest.fn();
        const onError = jest.fn();
        const activeStep = {
            id: TransactionDialogStep.CONFIRM,
            meta: { state: 'warning', action: confirmAction },
        } as unknown as ITransactionDialogStep;
        render(createTestComponent({ activeStep, onError }));

        expect(
            screen.getByRole('button', {
                name: /transactionDialog.footer.cancel/,
            }),
        ).not.toBeDisabled();

        const retryButton = screen.getByRole('button', {
            name: /transactionDialog.footer.confirm.warning/,
        });
        expect(screen.getByTestId(IconType.RELOAD)).toBeInTheDocument();
        await userEvent.click(retryButton);
        expect(confirmAction).toHaveBeenCalledWith({ onError });
    });

    it('renders default retry label and icon when step is not approve and state is error', () => {
        const activeStep = {
            id: TransactionDialogStep.PREPARE,
            meta: { state: 'error' },
        } as ITransactionDialogStep;
        render(createTestComponent({ activeStep }));
        expect(
            screen.getByRole('button', {
                name: /transactionDialog.footer.retry/,
            }),
        ).toBeInTheDocument();
        expect(screen.getByTestId(IconType.RELOAD)).toBeInTheDocument();
    });

    it('renders a loading button when state is pending', () => {
        const activeStep = {
            id: TransactionDialogStep.PREPARE,
            meta: { state: 'pending' },
        } as ITransactionDialogStep;
        render(createTestComponent({ activeStep }));
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    it('calls the step action and passes the onError callback on submit button click', async () => {
        const approveAction = jest.fn();
        const onError = jest.fn();
        const submitLabel = 'submit';
        const activeStep = {
            id: TransactionDialogStep.PREPARE,
            meta: { state: 'idle', action: approveAction, onError },
        } as unknown as ITransactionDialogStep;
        render(createTestComponent({ submitLabel, activeStep, onError }));
        await userEvent.click(
            screen.getByRole('button', { name: submitLabel }),
        );
        expect(approveAction).toHaveBeenCalledWith({ onError });
    });

    it('does not throw error on submit click when activeStep has no action', async () => {
        const submitLabel = 'submit';
        const activeStep = {
            id: TransactionDialogStep.PREPARE,
            meta: { state: 'idle', action: undefined },
        } as unknown as ITransactionDialogStep;
        render(createTestComponent({ submitLabel, activeStep }));
        await userEvent.click(
            screen.getByRole('button', { name: submitLabel }),
        );
        expect(
            screen.getByRole('button', { name: submitLabel }),
        ).toBeInTheDocument();
    });

    it('renders the success link label on transaction success', () => {
        const successLink = {
            label: 'View proposal',
            href: '/proposal/my-proposal',
        };
        const activeStep = {
            id: TransactionDialogStep.CONFIRM,
            meta: { state: 'success' },
        } as unknown as ITransactionDialogStep;
        render(createTestComponent({ successLink, activeStep }));
        const link = screen.getByRole('link', { name: successLink.label });
        expect(link).toBeInTheDocument();
        expect(link.getAttribute('href')).toEqual(successLink.href);
    });

    it('supports success href to be a function to build the link based on the transaction receipt', () => {
        const txReceipt = { from: '0x123' } as unknown as TransactionReceipt;
        const href = ({ receipt }: { receipt?: TransactionReceipt }) =>
            `/custom-href-${receipt!.from}`;
        const successLink = { label: 'View proposal', href };
        const activeStep = {
            id: TransactionDialogStep.CONFIRM,
            meta: { state: 'success' },
        } as ITransactionDialogStep;
        render(createTestComponent({ txReceipt, successLink, activeStep }));
        expect(screen.getByRole('link').getAttribute('href')).toEqual(
            href({ receipt: txReceipt }),
        );
    });

    it('supports success href as a function that builds the link based on a slug for proposals', () => {
        const proposalSlug = 'tokenvoting';
        const transactionType = TransactionType.PROPOSAL_CREATE;
        const href = ({ slug }: { slug?: string }) => `/custom-href-${slug!}`;
        const successLink = { label: 'View proposal', href };
        const activeStep = {
            id: TransactionDialogStep.INDEXING,
            meta: { state: 'success' },
        } as ITransactionDialogStep;

        render(
            createTestComponent({
                proposalSlug,
                successLink,
                activeStep,
                transactionType,
            }),
        );

        expect(screen.getByRole('link').getAttribute('href')).toEqual(
            href({ slug: proposalSlug }),
        );
    });

    it('closes the dialog on success link click', async () => {
        testLogger.suppressErrors(); // suppress navigation not implemented error
        const href = () => '/custom-link';
        const successLink = { label: 'View proposal', href };
        const close = jest.fn();
        useDialogContextSpy.mockReturnValue(generateDialogContext({ close }));
        const activeStep = {
            id: TransactionDialogStep.CONFIRM,
            meta: { state: 'success' },
        } as unknown as ITransactionDialogStep;
        render(createTestComponent({ successLink, activeStep }));
        await userEvent.click(screen.getByText(successLink.label));
        expect(close).toHaveBeenCalled();
    });

    describe('shouldProceedAnywayFeature', () => {
        // Fake timers outside of this block causes issues with other tests
        beforeEach(() => {
            jest.useFakeTimers();
        });

        // Restore real timers so the RTL cleanup unmount and subsequent tests
        // don't run under leaked fake timers (improper teardown).
        afterEach(() => {
            jest.clearAllTimers();
            jest.useRealTimers();
        });

        it('changes the cancel button text to "Proceed anyway" after 14 seconds in the indexing step', () => {
            const activeStep = {
                id: TransactionDialogStep.INDEXING,
                meta: { state: 'pending' },
            } as ITransactionDialogStep;

            render(createTestComponent({ activeStep }));

            // Cancel button is the default button
            expect(
                screen.getByRole('button', {
                    name: /transactionDialog.footer.cancel/,
                }),
            ).toBeInTheDocument();

            // simulate 8 seconds passing
            act(() => jest.advanceTimersByTime(14_000));

            // Cancel button should now be Proceed anyway
            expect(
                screen.getByRole('link', {
                    name: /transactionDialog.footer.proceedAnyway/,
                }),
            ).toBeInTheDocument();
        });

        it('the proceed anyway button has the correct fallback href', () => {
            testLogger.suppressErrors(); // suppress navigation not implemented error
            const transactionType = TransactionType.PROPOSAL_CREATE;

            const close = jest.fn();
            const indexingFallbackUrl = '/proposals';

            useDialogContextSpy.mockReturnValue(
                generateDialogContext({ close }),
            );

            const activeStep = {
                id: TransactionDialogStep.INDEXING,
                meta: { state: 'pending' },
            } as ITransactionDialogStep;

            render(
                createTestComponent({
                    activeStep,
                    transactionType,
                    indexingFallbackUrl,
                }),
            );

            act(() => jest.advanceTimersByTime(14_000));

            const proceedButton = screen.getByRole('link', {
                name: /transactionDialog.footer.proceedAnyway/,
            });
            expect(proceedButton).toHaveAttribute('href', indexingFallbackUrl);
        });

        it('runs the proceed-anyway callback with the receipt instead of navigating', () => {
            const close = jest.fn();
            const onProceedAnyway = jest.fn();
            const txReceipt = {
                from: '0x123',
            } as unknown as TransactionReceipt;
            useDialogContextSpy.mockReturnValue(
                generateDialogContext({ close }),
            );
            const activeStep = {
                id: TransactionDialogStep.INDEXING,
                meta: { state: 'pending' },
            } as ITransactionDialogStep;

            render(
                createTestComponent({
                    activeStep,
                    dialogId: 'DIALOG',
                    txReceipt,
                    onProceedAnyway,
                    indexingFallbackUrl: '/proposals',
                }),
            );
            act(() => jest.advanceTimersByTime(14_000));

            const proceed = screen.getByRole('button', {
                name: /transactionDialog.footer.proceedAnyway/,
            });
            expect(proceed).not.toHaveAttribute('href');
            fireEvent.click(proceed);

            expect(close).toHaveBeenCalledWith('DIALOG');
            expect(onProceedAnyway).toHaveBeenCalledWith(txReceipt);
        });
    });
});
