import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { QueryClient } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import { TransactionSide } from '@/modules/finance/api/financeService';
import * as transactionExecutionActions from '@/modules/finance/components/transactionExecutionActions';
import { generateTransaction } from '@/modules/finance/testUtils';
import { generateSafeMultisigTransaction } from '@/plugins/safeMultisigPlugin/testUtils';
import { Network } from '@/shared/api/daoService';
import * as safeService from '@/shared/api/safeService';
import {
    generateReactQueryResultError,
    generateReactQueryResultLoading,
    generateReactQueryResultSuccess,
} from '@/shared/testUtils';
import {
    type ISafeExecutionDetailsProps,
    SafeExecutionDetails,
} from './safeExecutionDetails';

describe('<SafeExecutionDetails /> component', () => {
    const useSafeTransactionActionsSpy = jest.spyOn(
        safeService,
        'useSafeTransactionActions',
    );
    const transactionExecutionActionsSpy = jest.spyOn(
        transactionExecutionActions,
        'TransactionExecutionActions',
    );

    const safeAddress = '0xeB88A1D01306Bd9d8442673ee78770f2665B008F';
    const to = '0xE5e5f0c2e1B5F1b8f2C0a1D3a4B5c6D7e8F90123';

    const mockActions = (data?: Partial<safeService.ISafeTransactionActions>) =>
        useSafeTransactionActionsSpy.mockReturnValue(
            generateReactQueryResultSuccess<
                safeService.ISafeTransactionActions,
                Error
            >({
                data: {
                    decoding: false,
                    actions: [],
                    rawActions: [],
                    ...data,
                },
            }),
        );

    beforeEach(() => {
        mockActions();
        transactionExecutionActionsSpy.mockReturnValue(
            <div>execution-actions</div>,
        );
    });

    afterEach(() => {
        useSafeTransactionActionsSpy.mockReset();
        transactionExecutionActionsSpy.mockReset();
    });

    const createTestComponent = (
        props?: Partial<ISafeExecutionDetailsProps>,
        queryClient?: QueryClient,
    ) => {
        const completeProps: ISafeExecutionDetailsProps = {
            transaction: generateTransaction({
                side: TransactionSide.EXECUTION,
            }),
            safeAddress,
            safeTxHash: '0xff54',
            ...props,
        };

        return (
            <GukModulesProvider queryClient={queryClient}>
                <SafeExecutionDetails {...completeProps} />
            </GukModulesProvider>
        );
    };

    it('requests the actions of the Safe transaction', () => {
        const transaction = generateTransaction({
            side: TransactionSide.EXECUTION,
            network: Network.ETHEREUM_SEPOLIA,
        });

        render(createTestComponent({ transaction }));

        expect(useSafeTransactionActionsSpy).toHaveBeenCalledWith(
            {
                urlParams: {
                    network: Network.ETHEREUM_SEPOLIA,
                    address: safeAddress,
                    safeTxHash: '0xff54',
                },
            },
            { enabled: true, refetchInterval: expect.any(Function) },
        );
    });

    it('says a rejection is one instead of reading and listing its actions', () => {
        mockActions({
            rawActions: [{ to: safeAddress, data: '0x', value: '0' }],
        });
        render(createTestComponent({ isRejection: true }));

        expect(
            screen.getByText(/safeExecutionDetails.rejection.heading/),
        ).toBeInTheDocument();
        expect(screen.queryByText('execution-actions')).not.toBeInTheDocument();
        expect(useSafeTransactionActionsSpy).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({ enabled: false }),
        );
        // The summary counts no action either.
        expect(screen.getByText('0')).toBeInTheDocument();
    });

    it('renders the executor and no proposal', () => {
        const fromAddress = '0x6818013d7B2D49D7396BA9733b59C539A639f3ED';
        const transaction = generateTransaction({
            side: TransactionSide.EXECUTION,
            fromAddress,
        });

        render(createTestComponent({ transaction }));

        expect(screen.getByText('Executed by')).toBeInTheDocument();
        expect(screen.queryByText('Proposal')).not.toBeInTheDocument();
    });

    it('renders only the actions of a pending Safe transaction, which has no onchain execution yet', () => {
        const transaction = {
            ...generateTransaction({ side: TransactionSide.EXECUTION }),
            transactionHash: null,
            blockTimestamp: null,
        };

        render(createTestComponent({ transaction }));

        expect(screen.queryByText('Executed by')).not.toBeInTheDocument();
        expect(screen.getByText('execution-actions')).toBeInTheDocument();
    });

    it('attributes the raw calls to the Safe while the actions are being decoded', () => {
        mockActions({
            decoding: true,
            rawActions: [{ to, data: '0x1234', value: '5' }],
        });

        render(createTestComponent());

        expect(transactionExecutionActionsSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                actionCount: 1,
                actions: [expect.objectContaining({ from: safeAddress, to })],
                isLoading: false,
            }),
            undefined,
        );
    });

    it('falls back to the action count of the transaction while the actions are loading', () => {
        useSafeTransactionActionsSpy.mockReturnValue(
            generateReactQueryResultLoading() as ReturnType<
                typeof safeService.useSafeTransactionActions
            >,
        );
        const transaction = generateTransaction({
            side: TransactionSide.EXECUTION,
            actionCount: 4,
        });

        render(createTestComponent({ transaction }));

        expect(screen.getByText('4')).toBeInTheDocument();
        expect(transactionExecutionActionsSpy).toHaveBeenCalledWith(
            expect.objectContaining({ actionCount: 4, isLoading: true }),
            undefined,
        );
    });

    it('reports the actions as not loaded when they could not be read', () => {
        useSafeTransactionActionsSpy.mockReturnValue(
            generateReactQueryResultError({
                error: new Error('error'),
            }) as ReturnType<typeof safeService.useSafeTransactionActions>,
        );

        render(createTestComponent());

        expect(transactionExecutionActionsSpy).toHaveBeenCalledWith(
            expect.objectContaining({ isError: true }),
            undefined,
        );
    });

    it('keeps the actions already read when a later read fails', () => {
        useSafeTransactionActionsSpy.mockReturnValue({
            ...generateReactQueryResultSuccess<
                safeService.ISafeTransactionActions,
                Error
            >({
                data: { decoding: true, actions: [], rawActions: [] },
            }),
            error: new Error('error'),
            isError: true,
            isRefetchError: true,
            isSuccess: false,
            status: 'error',
        });

        render(createTestComponent());

        expect(transactionExecutionActionsSpy).toHaveBeenCalledWith(
            expect.objectContaining({ isError: false }),
            undefined,
        );
    });

    it('marks the actions of a queued transaction with their warnings', () => {
        const queuedTransaction = generateSafeMultisigTransaction({
            operation: 1,
        });
        render(createTestComponent({ queuedTransaction }));

        expect(transactionExecutionActionsSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                actionWarnings: [
                    [
                        {
                            message:
                                'app.safe.safeTransactionWarning.action.externalCode.title',
                            description:
                                'app.safe.safeTransactionWarning.action.externalCode.description',
                        },
                    ],
                ],
            }),
            undefined,
        );
    });

    describe('when the backend has not read the transaction yet', () => {
        const getActionsSpy = jest.spyOn(
            safeService.safeService,
            'getSafeTransactionActions',
        );
        const { useSafeTransactionActions } = jest.requireActual<
            typeof safeService
        >('@/shared/api/safeService/queries');

        const transaction = {
            ...generateTransaction({ side: TransactionSide.EXECUTION }),
            actionCount: null,
        };
        const buildError = (code: safeService.SafeServiceErrorCode) =>
            new safeService.SafeServiceError(code, 'error', 404);

        // The app does not retry a failed query either.
        const renderDetails = () =>
            render(
                createTestComponent(
                    { transaction },
                    new QueryClient({
                        defaultOptions: { queries: { retry: 0 } },
                    }),
                ),
            );
        const wait = (duration: number) =>
            act(() => jest.advanceTimersByTimeAsync(duration));
        const getActionsProps = () =>
            transactionExecutionActionsSpy.mock.lastCall?.[0];

        beforeEach(() => {
            jest.useFakeTimers();
            useSafeTransactionActionsSpy.mockImplementation(
                useSafeTransactionActions,
            );
        });

        afterEach(() => {
            jest.useRealTimers();
            getActionsSpy.mockReset();
        });

        it('keeps loading the actions until they arrive', async () => {
            getActionsSpy.mockRejectedValue(
                buildError(safeService.SafeServiceErrorCode.NOT_FOUND),
            );
            renderDetails();
            await wait(0);

            // The first read failed, and the next one has not started.
            expect(getActionsSpy).toHaveBeenCalledTimes(1);
            expect(screen.getByText('Loading actions data')).toBeVisible();
            expect(getActionsProps()).toMatchObject({
                actionCount: 1,
                isLoading: true,
                isError: false,
            });

            getActionsSpy.mockResolvedValue({
                decoding: false,
                actions: [],
                rawActions: [
                    { to, data: '0x12', value: '0' },
                    { to, data: '0x34', value: '0' },
                ],
            });
            await wait(2500);

            expect(screen.getByText('2')).toBeInTheDocument();
            expect(getActionsProps()).toMatchObject({
                actionCount: 2,
                isLoading: false,
            });
        });

        it('reports the actions as not loaded after ten reads', async () => {
            getActionsSpy.mockRejectedValue(
                buildError(safeService.SafeServiceErrorCode.NOT_FOUND),
            );
            renderDetails();
            await wait(17_000);
            expect(getActionsSpy).toHaveBeenCalledTimes(9);
            expect(getActionsProps()).toMatchObject({ isError: false });

            await wait(60_000);
            expect(getActionsSpy).toHaveBeenCalledTimes(10);
            expect(getActionsProps()).toMatchObject({
                isError: true,
                isLoading: false,
            });
            expect(screen.queryByText('Total actions')).not.toBeInTheDocument();
        });

        it('reports any other error at once', async () => {
            getActionsSpy.mockRejectedValue(
                buildError(safeService.SafeServiceErrorCode.UPSTREAM_ERROR),
            );
            renderDetails();
            await wait(10_000);

            expect(getActionsSpy).toHaveBeenCalledTimes(1);
            expect(getActionsProps()).toMatchObject({ isError: true });
        });
    });
});
