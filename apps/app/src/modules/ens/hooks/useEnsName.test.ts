import { renderHook } from '@testing-library/react';
import {
    ContractFunctionExecutionError,
    ContractFunctionRevertedError,
    encodeErrorResult,
} from 'viem';
import { getEnsName } from 'viem/actions';
import { mainnet } from 'viem/chains';
import * as wagmi from 'wagmi';
import { useEnsName } from './useEnsName';

describe('useEnsName hook', () => {
    const useWagmiEnsNameSpy = jest.spyOn(wagmi, 'useEnsName');

    const mockEnsResult = (data: string | null | undefined) =>
        useWagmiEnsNameSpy.mockReturnValue({
            data,
            error: null,
            isLoading: false,
        } as unknown as ReturnType<typeof wagmi.useEnsName>);

    const validAddress = '0x95222290DD7278Aa3Ddd389Cc1E1d165CC4BAfe5';

    afterEach(() => {
        useWagmiEnsNameSpy.mockReset();
    });

    it('returns the full ENS name by default', () => {
        mockEnsResult('alice.aragon.eth');
        const { result } = renderHook(() => useEnsName(validAddress));
        expect(result.current.data).toBe('alice.aragon.eth');
    });

    it('strips the aragon subdomain suffix when stripAragonRegistrySuffix is set', () => {
        mockEnsResult('alice.aragon.eth');
        const { result } = renderHook(() =>
            useEnsName(validAddress, { stripAragonRegistrySuffix: true }),
        );
        expect(result.current.data).toBe('alice');
    });

    it('returns the ENS name as-is when it is not an aragon subdomain', () => {
        mockEnsResult('alice.eth');
        const { result } = renderHook(() =>
            useEnsName(validAddress, { stripAragonRegistrySuffix: true }),
        );
        expect(result.current.data).toBe('alice.eth');
    });

    it('passes through null when no ENS is resolved', () => {
        mockEnsResult(null);
        const { result } = renderHook(() =>
            useEnsName(validAddress, { stripAragonRegistrySuffix: true }),
        );
        expect(result.current.data).toBeNull();
    });

    // A reverse record is only a claim of the address owner. The ENS Universal Resolver checks that the name's forward
    // record points back and reverts with `ReverseAddressMismatch` when it does not; viem then returns no name. The
    // profile records and the delegate statement are read for this name, so these tests pin that protection.
    describe('forward check', () => {
        const reverseAddressMismatchAbi = [
            {
                type: 'error',
                name: 'ReverseAddressMismatch',
                inputs: [
                    { name: 'primary', type: 'string' },
                    { name: 'primaryAddress', type: 'bytes' },
                ],
            },
        ] as const;

        it('gets no name from viem when the claimed name does not point back to the address', async () => {
            const revert = new ContractFunctionRevertedError({
                abi: reverseAddressMismatchAbi,
                data: encodeErrorResult({
                    abi: reverseAddressMismatchAbi,
                    errorName: 'ReverseAddressMismatch',
                    args: [
                        'vitalik.eth',
                        '0xd8da6bf26964af9d7eed9e03e53415d37aa96045',
                    ],
                }),
                functionName: 'reverseWithGateways',
            });
            const readContract = jest.fn().mockRejectedValue(
                new ContractFunctionExecutionError(revert, {
                    abi: reverseAddressMismatchAbi,
                    functionName: 'reverseWithGateways',
                }),
            );

            await expect(
                getEnsName({ chain: mainnet, readContract } as never, {
                    address: validAddress,
                }),
            ).resolves.toBeNull();
            expect(readContract).toHaveBeenCalledWith(
                expect.objectContaining({
                    functionName: 'reverseWithGateways',
                }),
            );
        });

        it('keeps the check on: no strict mode and no custom resolver', () => {
            mockEnsResult('alice.eth');
            renderHook(() => useEnsName(validAddress));
            const [params] = useWagmiEnsNameSpy.mock.calls[0];
            expect(params).not.toHaveProperty('strict');
            expect(params).not.toHaveProperty('universalResolverAddress');
        });
    });

    it('skips the wagmi query when the address is invalid', () => {
        mockEnsResult(null);
        renderHook(() => useEnsName('not-an-address'));
        expect(useWagmiEnsNameSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                address: undefined,
                query: expect.objectContaining({ enabled: false }),
            }),
        );
    });
});
