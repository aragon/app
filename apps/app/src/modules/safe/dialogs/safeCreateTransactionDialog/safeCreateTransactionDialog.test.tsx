import { render } from '@testing-library/react';
import { generateProposalAction } from '@/modules/governance/testUtils';
import { proposalActionPreparationUtils } from '@/modules/governance/utils/proposalActionPreparationUtils';
import { Network } from '@/shared/api/daoService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { generateDialogContext } from '@/shared/testUtils';
import type { ISafeSignatureDialogProps } from '../../components/safeSignatureDialog';
import * as safeSignatureDialog from '../../components/safeSignatureDialog';
import { safeTransactionOperationUtils } from '../../utils/safeTransactionOperationUtils';
import { SafeCreateTransactionDialog } from './safeCreateTransactionDialog';
import type { ISafeCreateTransactionDialogParams } from './safeCreateTransactionDialog.api';

describe('<SafeCreateTransactionDialog /> component', () => {
    const dialogId = 'create-transaction';
    const network = Network.ETHEREUM_SEPOLIA;
    const safeAddress = '0x0000000000000000000000000000000000000001';
    const actions = [
        { ...generateProposalAction({ data: '0x12' }), meta: undefined },
    ];
    const calls = [{ to: '0x1', data: '0x34' as const, value: '0' }];
    const authorityParams = { protocolKit: {} as never, owner: '0x11' };

    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    // The signature dialog has its own tests; this dialog decides what it signs and where it leads.
    const signatureDialogSpy = jest.spyOn(
        safeSignatureDialog,
        'SafeSignatureDialog',
    );
    const prepareActionsSpy = jest.spyOn(
        proposalActionPreparationUtils,
        'prepareActions',
    );
    const prepareProposalSpy = jest.spyOn(
        safeTransactionOperationUtils,
        'prepareProposal',
    );
    const prepareRejectionSpy = jest.spyOn(
        safeTransactionOperationUtils,
        'prepareRejection',
    );

    const close = jest.fn();

    beforeEach(() => {
        useDialogContextSpy.mockReturnValue(generateDialogContext({ close }));
        signatureDialogSpy.mockReturnValue(null);
        prepareActionsSpy.mockResolvedValue(calls);
        prepareProposalSpy.mockResolvedValue({} as never);
        prepareRejectionSpy.mockResolvedValue({} as never);
    });

    afterEach(() => {
        useDialogContextSpy.mockReset();
        signatureDialogSpy.mockReset();
        prepareActionsSpy.mockReset();
        prepareProposalSpy.mockReset();
        prepareRejectionSpy.mockReset();
        close.mockReset();
    });

    const renderDialog = (
        params?: Partial<ISafeCreateTransactionDialogParams>,
    ) => {
        const completeParams: ISafeCreateTransactionDialogParams = {
            network,
            safeAddress,
            actions,
            ...params,
        };
        render(
            <SafeCreateTransactionDialog
                location={{ id: dialogId, params: completeParams }}
            />,
        );

        return signatureDialogSpy.mock
            .lastCall?.[0] as ISafeSignatureDialogProps;
    };

    it('creates a transaction from the actions, which are prepared once', async () => {
        const prepareActions = { custom: jest.fn() };
        const { action, prepare } = renderDialog({ prepareActions });

        await prepare(authorityParams);
        await prepare(authorityParams);

        expect(action).toBe('create');
        expect(prepareActionsSpy).toHaveBeenCalledTimes(1);
        expect(prepareActionsSpy).toHaveBeenCalledWith({
            actions,
            prepareActions,
        });
        expect(prepareProposalSpy).toHaveBeenCalledTimes(2);
        expect(prepareProposalSpy).toHaveBeenLastCalledWith({
            ...authorityParams,
            network,
            safeAddress,
            calls,
        });
    });

    it('prepares the actions again after a failure', async () => {
        prepareActionsSpy.mockRejectedValueOnce(new Error('Down'));
        const { prepare } = renderDialog();

        await expect(prepare(authorityParams)).rejects.toThrow('Down');
        await prepare(authorityParams);

        expect(prepareProposalSpy).toHaveBeenCalledTimes(1);
    });

    it('rejects a nonce', async () => {
        const { action, prepare } = renderDialog({
            actions: undefined,
            rejectedNonce: '12',
        });

        await prepare(authorityParams);

        expect(action).toBe('reject');
        expect(prepareRejectionSpy).toHaveBeenCalledWith({
            ...authorityParams,
            rejectedNonce: '12',
        });
        expect(prepareProposalSpy).not.toHaveBeenCalled();
    });

    it('reports the simulation only when it ran the calls of the transaction', async () => {
        const { prepare, getAnalyticsProps } = renderDialog({
            simulation: { actions: calls, status: 'success' } as never,
        });
        await prepare(authorityParams);

        expect(getAnalyticsProps({} as never)).toEqual({
            actionCount: 1,
            simulationStatus: 'success',
        });

        const other = renderDialog({
            simulation: { actions, status: 'success' } as never,
        });
        await other.prepare(authorityParams);

        expect(other.getAnalyticsProps({} as never)).toEqual({
            actionCount: 1,
            simulationStatus: 'not_run',
        });
    });

    it.each([
        { label: 'hands over to the caller', isSubmitted: true, calls: 1 },
        { label: 'keeps the caller where it is', isSubmitted: false, calls: 0 },
    ])(
        '$label when left with submitted: $isSubmitted',
        ({ isSubmitted, calls: expectedCalls }) => {
            const onCreated = jest.fn();
            renderDialog({ onCreated }).onClose(isSubmitted);

            expect(close).toHaveBeenCalledWith(dialogId);
            expect(onCreated).toHaveBeenCalledTimes(expectedCalls);
        },
    );
});
