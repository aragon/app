import { renderHook } from '@testing-library/react';
import * as actionSimulationService from '@/modules/governance/api/actionSimulationService';
import { generateSafeMultisigTransaction } from '@/plugins/safeMultisigPlugin/testUtils';
import { Network } from '@/shared/api/daoService';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { generateReactQueryResultSuccess } from '@/shared/testUtils';
import { safeTransactionUtils } from '../../utils/safeTransactionUtils';
import { SafeTransactionWarning } from '../../utils/safeTransactionWarningUtils';
import {
    type IUseSafeTransactionWarningsParams,
    useSafeTransactionWarnings,
} from './useSafeTransactionWarnings';

describe('useSafeTransactionWarnings hook', () => {
    const useLastSimulationSpy = jest.spyOn(
        actionSimulationService,
        'useLastSafeTransactionSimulation',
    );
    const isRejectionSpy = jest.spyOn(safeTransactionUtils, 'isRejection');

    const network = Network.ETHEREUM_SEPOLIA;
    const safeAddress = '0x0000000000000000000000000000000000000001';
    const transaction = generateSafeMultisigTransaction({ safeTxHash: '0x1' });

    const mockSimulation = (status: 'success' | 'failed') =>
        useLastSimulationSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: { status, runAt: 0, url: '' },
            }),
        );

    beforeEach(() => {
        isRejectionSpy.mockReturnValue(false);
        mockSimulation('success');
    });

    afterEach(() => {
        useLastSimulationSpy.mockReset();
        isRejectionSpy.mockReset();
    });

    const renderTestHook = (
        params?: Partial<IUseSafeTransactionWarningsParams>,
    ) =>
        renderHook(() =>
            useSafeTransactionWarnings({
                network,
                safeAddress,
                transaction,
                ...params,
            }),
        ).result.current;

    const expectSimulationRead = (enabled: boolean) =>
        expect(useLastSimulationSpy).toHaveBeenCalledWith(expect.anything(), {
            enabled,
        });

    it('gives no warning about a transaction whose last simulation succeeded', () => {
        expect(renderTestHook()).toEqual([]);
        expect(useLastSimulationSpy).toHaveBeenCalledWith(
            { urlParams: { network, safeAddress, safeTxHash: '0x1' } },
            { enabled: true },
        );
    });

    it('warns about the content of the transaction and about its failed simulation', () => {
        mockSimulation('failed');

        expect(
            renderTestHook({ transaction: { ...transaction, operation: 1 } }),
        ).toEqual([
            SafeTransactionWarning.EXTERNAL_CODE,
            SafeTransactionWarning.LIKELY_TO_FAIL,
        ]);
    });

    it('gives no warning without a transaction', () => {
        mockSimulation('failed');

        expect(renderTestHook({ transaction: undefined })).toEqual([]);
        expectSimulationRead(false);
    });

    it('reads no simulation of a rejection', () => {
        isRejectionSpy.mockReturnValue(true);
        renderTestHook();

        expect(isRejectionSpy).toHaveBeenCalledWith({
            safeTxHash: '0x1',
            nonce: transaction.nonce,
            safeAddress,
            chainId: networkDefinitions[network].id,
        });
        expectSimulationRead(false);
    });

    it('reads no simulation on a network that has none', () => {
        const unsupported = Object.values(Network).find(
            (value) => !networkDefinitions[value].tenderlySupport,
        );
        renderTestHook({ network: unsupported });

        expectSimulationRead(false);
    });
});
