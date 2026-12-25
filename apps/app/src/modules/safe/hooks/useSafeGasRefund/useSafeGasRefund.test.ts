import { renderHook } from '@testing-library/react';
import { zeroAddress } from 'viem';
import { generateSafeMultisigTransaction } from '@/plugins/safeMultisigPlugin/testUtils';
import { Network } from '@/shared/api/daoService';
import type { ISafeMultisigTransaction } from '@/shared/api/safeService';
import * as useTokenModule from '@/shared/hooks/useToken';
import { useSafeGasRefund } from './useSafeGasRefund';

describe('useSafeGasRefund hook', () => {
    const useTokenSpy = jest.spyOn(useTokenModule, 'useToken');

    const gasToken = '0x0000000000000000000000000000000000000abc';

    const mockToken = (result?: Partial<useTokenModule.IUseTokenResult>) =>
        useTokenSpy.mockReturnValue({
            data: null,
            isError: false,
            isLoading: false,
            ...result,
        });

    beforeEach(() => {
        mockToken();
    });

    afterEach(() => {
        useTokenSpy.mockReset();
    });

    const renderTestHook = (transaction?: Partial<ISafeMultisigTransaction>) =>
        renderHook(() =>
            useSafeGasRefund({
                network: Network.ETHEREUM_SEPOLIA,
                transaction: generateSafeMultisigTransaction({
                    safeTxGas: '150000',
                    baseGas: '50000',
                    gasPrice: '10000000000',
                    gasToken: zeroAddress,
                    refundReceiver: zeroAddress,
                    ...transaction,
                }),
            }),
        ).result.current;

    it('describes no refund for a transaction without a gas price', () => {
        expect(renderTestHook({ gasPrice: '0' })).toBeUndefined();
        expect(useTokenSpy).toHaveBeenCalledWith(
            expect.objectContaining({ enabled: false }),
        );
    });

    it('gives the price of the gas and the fixed part in the native token, paid to whoever executes', () => {
        expect(renderTestHook()).toEqual(
            'app.safe.safeGasRefund.toExecutor (price=0.00000001 ETH,fixed=0.0005 ETH)',
        );
        expect(useTokenSpy).toHaveBeenCalledWith(
            expect.objectContaining({ enabled: false }),
        );
    });

    it('still gives the price when the transaction sets no gas limits', () => {
        expect(renderTestHook({ safeTxGas: '0', baseGas: '0' })).toEqual(
            'app.safe.safeGasRefund.toExecutor (price=0.00000001 ETH,fixed=0 ETH)',
        );
    });

    it('says the refund goes to the refund receiver when the transaction names one', () => {
        expect(renderTestHook({ refundReceiver: gasToken })).toEqual(
            'app.safe.safeGasRefund.toReceiver (price=0.00000001 ETH,fixed=0.0005 ETH)',
        );
    });

    it('gives a refund paid in another token in the units of that token', () => {
        mockToken({
            data: {
                name: 'USD Coin',
                symbol: 'USDC',
                decimals: 6,
                totalSupply: null,
            },
        });

        expect(renderTestHook({ gasToken, gasPrice: '20' })).toEqual(
            'app.safe.safeGasRefund.toExecutor (price=0.00002 USDC,fixed=1 USDC)',
        );
        expect(useTokenSpy).toHaveBeenCalledWith(
            expect.objectContaining({ address: gasToken, enabled: true }),
        );
    });

    it('still describes the refund when the gas token cannot be read, but not while it is read', () => {
        mockToken({ isLoading: true });
        expect(renderTestHook({ gasToken, gasPrice: '20' })).toBeUndefined();

        mockToken({ isError: true });
        expect(renderTestHook({ gasToken, gasPrice: '20' })).toMatch(
            /unknownToken \(amount=20\).*unknownToken \(amount=1000000\)/,
        );
    });
});
