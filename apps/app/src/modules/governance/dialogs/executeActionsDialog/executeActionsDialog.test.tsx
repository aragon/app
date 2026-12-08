import { Dialog, GukModulesProvider } from '@aragon/gov-ui-kit';
import * as ReactQuery from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import * as Wagmi from 'wagmi';
import * as DaoService from '@/shared/api/daoService';
import { Network } from '@/shared/api/daoService';
import * as BlockNavigation from '@/shared/components/blockNavigationContext';
import type { IDialogLocation } from '@/shared/components/dialogProvider';
import { DialogProvider } from '@/shared/components/dialogProvider/dialogProvider';
import { DialogAddressBoundary } from '@/shared/components/dialogRoot';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { DaoRouteContext } from '@/shared/hooks/useDaoRoute';
import {
    generateDao,
    generateReactQueryResultSuccess,
} from '@/shared/testUtils';
import {
    AddressBookWrapper,
    expectSigningAddress,
} from '@/shared/testUtils/addressBookTestUtils';
import { plausibleAnalyticsUtils } from '@/shared/utils/plausibleAnalyticsUtils';
import { testLogger } from '@/test/utils';
import { GovernanceDialogId } from '../../constants/governanceDialogId';
import { governanceDialogsDefinitions } from '../../constants/governanceDialogsDefinitions';
import { ExecuteActionsDialog } from './executeActionsDialog';
import type {
    IExecuteActionsDialogParams,
    IExecuteActionsDialogProps,
} from './executeActionsDialog.api';

jest.mock('next/navigation', () => ({
    ...jest.requireActual('next/navigation'),
    useParams: jest.fn(() => ({})),
}));

jest.mock('@tanstack/react-query', () => ({
    __esModule: true,
    ...jest.requireActual<typeof ReactQuery>('@tanstack/react-query'),
}));

const shownAddress = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';

// Puts an address in the dialog's content, to check how it shows there.
jest.mock('@/shared/components/networkSwitchAlert', () => ({
    NetworkSwitchAlert: () => {
        const { AddressOutput } =
            jest.requireActual<typeof import('@aragon/gov-ui-kit')>(
                '@aragon/gov-ui-kit',
            );

        return <AddressOutput address={shownAddress} />;
    },
}));

describe('<ExecuteActionsDialog /> component', () => {
    const useConnectionSpy = jest.spyOn(Wagmi, 'useConnection');
    const useSendTransactionSpy = jest.spyOn(Wagmi, 'useSendTransaction');
    const useMutationSpy = jest.spyOn(ReactQuery, 'useMutation');
    const useDaoSpy = jest.spyOn(DaoService, 'useDao');
    const useBlockNavigationContextSpy = jest.spyOn(
        BlockNavigation,
        'useBlockNavigationContext',
    );
    const trackAnalyticsSpy = jest.spyOn(plausibleAnalyticsUtils, 'track');

    const network = Network.ETHEREUM_MAINNET;
    const daoAddress = '0x0000000000000000000000000000000000000001';

    beforeEach(() => {
        useConnectionSpy.mockReturnValue({
            address: '0x123',
        } as unknown as Wagmi.UseConnectionReturnType);
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: generateDao({ network }) }),
        );
        useSendTransactionSpy.mockReturnValue({
            mutate: jest.fn(),
        } as unknown as Wagmi.UseSendTransactionReturnType);
        useMutationSpy.mockReturnValue({
            mutate: jest.fn(),
            status: 'idle',
        } as unknown as ReactQuery.UseMutationResult);
        useBlockNavigationContextSpy.mockReturnValue({
            isBlocked: false,
            setIsBlocked: jest.fn(),
        });
        trackAnalyticsSpy.mockImplementation(() => undefined);
    });

    afterEach(() => {
        useConnectionSpy.mockReset();
        useSendTransactionSpy.mockReset();
        useMutationSpy.mockReset();
        useDaoSpy.mockReset();
        useBlockNavigationContextSpy.mockReset();
        trackAnalyticsSpy.mockReset();
    });

    const generateLocation = (
        params?: Partial<IExecuteActionsDialogParams>,
    ): IDialogLocation<IExecuteActionsDialogParams> => ({
        id: 'test',
        params: { daoId: `${network}-${daoAddress}`, actions: [], ...params },
    });
    // The DAO of the dialog, sent with its events apart from their props. No hash: the dialog completes before one.
    const daoPrivateProps = {
        targetNetwork: network,
        targetAddress: daoAddress,
    };

    const createTestComponent = (
        props?: Partial<IExecuteActionsDialogProps>,
    ) => {
        const completeProps: IExecuteActionsDialogProps = {
            location: generateLocation(),
            ...props,
        };

        return (
            <GukModulesProvider>
                <DialogProvider>
                    <Dialog.Root open={true}>
                        <ExecuteActionsDialog {...completeProps} />
                    </Dialog.Root>
                </DialogProvider>
            </GukModulesProvider>
        );
    };

    it('throws when the dialog parameters are not set', () => {
        testLogger.suppressErrors();
        const location = { id: 'test', params: undefined };
        expect(() => render(createTestComponent({ location }))).toThrow();
    });

    it('renders the title, description and prepare/submit steps', () => {
        render(createTestComponent());
        expect(
            screen.getByText(/executeActionsDialog.title/),
        ).toBeInTheDocument();
        expect(
            screen.getByText(/executeActionsDialog.step.prepare.label/),
        ).toBeInTheDocument();
        expect(
            screen.getByText(/executeActionsDialog.step.submit.label/),
        ).toBeInTheDocument();
    });

    it('shows an address in its content with its name, and the full address in the popover', async () => {
        render(
            <AddressBookWrapper names={{ [shownAddress]: 'Treasury' }}>
                <DialogAddressBoundary
                    definition={
                        governanceDialogsDefinitions[
                            GovernanceDialogId.EXECUTE_ACTIONS
                        ]
                    }
                >
                    {createTestComponent()}
                </DialogAddressBoundary>
            </AddressBookWrapper>,
        );

        await expectSigningAddress('Treasury', shownAddress);
    });

    it('auto-prepares the transaction once the DAO is loaded', async () => {
        const prepare = jest.fn();
        useMutationSpy.mockReturnValue({
            mutate: prepare,
            status: 'idle',
        } as unknown as ReactQuery.UseMutationResult);

        render(createTestComponent());

        await waitFor(() => expect(prepare).toHaveBeenCalled());
    });

    it('dispatches the transaction and completes immediately on submit, without waiting for the wallet', () => {
        const sendTransaction = jest.fn();
        const transaction = { to: '0x1', value: BigInt(0), data: '0x' };
        useSendTransactionSpy.mockReturnValue({
            mutate: sendTransaction,
        } as unknown as Wagmi.UseSendTransactionReturnType);
        // The prepared transaction is ready; the send mutation result is never awaited.
        useMutationSpy.mockReturnValue({
            mutate: jest.fn(),
            status: 'success',
            data: transaction,
        } as unknown as ReactQuery.UseMutationResult);

        render(createTestComponent());

        fireEvent.click(
            screen.getByRole('button', {
                name: /executeActionsDialog.button.submit/,
            }),
        );

        expect(sendTransaction).toHaveBeenCalledWith(
            expect.objectContaining(transaction),
            expect.anything(),
        );
        expect(trackAnalyticsSpy).toHaveBeenCalledWith(
            'transaction_start',
            {
                flow: 'direct_execute_actions',
                transactionTypeEvent: 'admin_instant_execute',
                network,
                chainId: networkDefinitions[network].id,
                actionCount: 0,
            },
            daoPrivateProps,
        );
        expect(trackAnalyticsSpy).toHaveBeenCalledWith(
            'transaction_stage',
            {
                flow: 'direct_execute_actions',
                transactionTypeEvent: 'admin_instant_execute',
                network,
                chainId: networkDefinitions[network].id,
                status: 'submitted',
                actionCount: 0,
            },
            daoPrivateProps,
        );
        expect(
            screen.getByRole('link', {
                name: /executeActionsDialog.button.success/,
            }),
        ).toBeInTheDocument();
    });

    it('links the success button to the transactions of the DAO by default, to the given success URL, or to the workspace transactions inside a workspace', () => {
        const dao = generateDao({ network, address: '0xabc' });
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: dao }),
        );
        useMutationSpy.mockReturnValue({
            mutate: jest.fn(),
            status: 'success',
            data: { to: '0x1', value: BigInt(0), data: '0x' },
        } as unknown as ReactQuery.UseMutationResult);
        const submitAndGetSuccessHref = () => {
            fireEvent.click(
                screen.getByRole('button', {
                    name: /executeActionsDialog.button.submit/,
                }),
            );

            return screen
                .getByRole('link', {
                    name: /executeActionsDialog.button.success/,
                })
                .getAttribute('href');
        };

        const { unmount } = render(createTestComponent());
        expect(submitAndGetSuccessHref()).toEqual(
            `/dao/${network}/${dao.address}/transactions`,
        );
        unmount();

        const successUrl = '/transactions?scope=ethereum-mainnet-0xabc';
        const { unmount: unmount2 } = render(
            createTestComponent({ location: generateLocation({ successUrl }) }),
        );
        expect(submitAndGetSuccessHref()).toEqual(successUrl);
        unmount2();

        render(
            <DaoRouteContext.Provider
                value={{
                    kind: 'workspace',
                    ws: 'workspace-id',
                    scope: 'scope-id',
                }}
            >
                {createTestComponent()}
            </DaoRouteContext.Provider>,
        );
        expect(submitAndGetSuccessHref()).toEqual(
            '/transactions?ws=workspace-id&scope=scope-id',
        );
    });

    it('surfaces an error and offers a retry when the wallet rejects the transaction straight away', () => {
        useSendTransactionSpy.mockReturnValue({
            mutate: jest.fn(),
            status: 'error',
        } as unknown as Wagmi.UseSendTransactionReturnType);
        useMutationSpy.mockReturnValue({
            mutate: jest.fn(),
            status: 'success',
            data: { to: '0x1', value: BigInt(0), data: '0x' },
        } as unknown as ReactQuery.UseMutationResult);

        render(createTestComponent());

        expect(
            screen.getByText(/executeActionsDialog.step.submit.errorLabel/),
        ).toBeInTheDocument();
        expect(
            screen.getByRole('button', {
                name: /transactionDialog.footer.retry/,
            }),
        ).toBeInTheDocument();

        expect(trackAnalyticsSpy).toHaveBeenCalledWith(
            'transaction_failed',
            {
                flow: 'direct_execute_actions',
                transactionTypeEvent: 'admin_instant_execute',
                network,
                chainId: networkDefinitions[network].id,
                status: 'send_error',
                actionCount: 0,
            },
            daoPrivateProps,
        );
    });

    it('pins the send to the required chain id of the DAO', () => {
        const sendTransaction = jest.fn();
        const transaction = { to: '0x1', value: BigInt(0), data: '0x' };
        useSendTransactionSpy.mockReturnValue({
            mutate: sendTransaction,
        } as unknown as Wagmi.UseSendTransactionReturnType);
        useMutationSpy.mockReturnValue({
            mutate: jest.fn(),
            status: 'success',
            data: transaction,
        } as unknown as ReactQuery.UseMutationResult);

        render(createTestComponent());

        fireEvent.click(
            screen.getByRole('button', {
                name: /executeActionsDialog.button.submit/,
            }),
        );

        expect(sendTransaction).toHaveBeenCalledWith(
            { ...transaction, chainId: networkDefinitions[network].id },
            expect.anything(),
        );
    });

    it('re-blocks navigation when an optimistically submitted transaction later fails', () => {
        const setIsBlocked = jest.fn();
        useBlockNavigationContextSpy.mockReturnValue({
            isBlocked: false,
            setIsBlocked,
        });
        useSendTransactionSpy.mockReturnValue({
            mutate: jest.fn(),
            status: 'error',
        } as unknown as Wagmi.UseSendTransactionReturnType);
        useMutationSpy.mockReturnValue({
            mutate: jest.fn(),
            status: 'success',
            data: { to: '0x1', value: BigInt(0), data: '0x' },
        } as unknown as ReactQuery.UseMutationResult);

        render(createTestComponent());

        expect(setIsBlocked).toHaveBeenCalledWith(true);
    });
});
