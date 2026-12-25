import { renderHook } from '@testing-library/react';
import * as Wagmi from 'wagmi';
import { Network } from '@/shared/api/daoService';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { useIsContractWallet } from './useIsContractWallet';

describe('useIsContractWallet hook', () => {
    const useBytecodeSpy = jest.spyOn(Wagmi, 'useBytecode');

    const address = '0x1111111111111111111111111111111111111111';
    const network = Network.ETHEREUM_SEPOLIA;

    afterEach(() => {
        useBytecodeSpy.mockReset();
    });

    it.each([
        { label: 'a contract', code: '0x6080604052', expected: true },
        { label: 'an account without code', code: null, expected: false },
        {
            label: 'an account that delegates to a contract (EIP-7702)',
            code: `0xef0100${'22'.repeat(20)}`,
            expected: false,
        },
        { label: 'code not read yet', code: undefined, expected: false },
    ])('returns $expected for $label', ({ code, expected }) => {
        useBytecodeSpy.mockReturnValue({ data: code } as never);
        const { result } = renderHook(() =>
            useIsContractWallet({ address, network }),
        );

        expect(result.current).toEqual(expected);
    });

    it('reads the code on the network of the Safe', () => {
        useBytecodeSpy.mockReturnValue({ data: undefined } as never);
        renderHook(() => useIsContractWallet({ address, network }));

        expect(useBytecodeSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                address,
                chainId: networkDefinitions[network].id,
            }),
        );
    });
});
