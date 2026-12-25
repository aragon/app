import { renderHook } from '@testing-library/react';
import * as walletAccountApi from '@/modules/application/hooks/useWalletAccount';
import { Network } from '@/shared/api/daoService';
import * as safeService from '@/shared/api/safeService';
import {
    generateReactQueryResultError,
    generateReactQueryResultLoading,
    generateReactQueryResultSuccess,
} from '@/shared/testUtils';
import { generateSafeInfoResponse } from '@/shared/testUtils/generators/safeResponse';
import { useIsSafeOwner } from './useIsSafeOwner';

describe('useIsSafeOwner hook', () => {
    const owner = '0x5f2c8A1B9D3E7c4a6b0d2e8F1a3C5b7d9e0F2A4c';
    const stranger = '0x3333333333333333333333333333333333333333';

    const useWalletAccountSpy = jest.spyOn(
        walletAccountApi,
        'useWalletAccount',
    );
    const useSafeInfoSpy = jest.spyOn(safeService, 'useSafeInfo');

    const mockWallet = (address?: string) =>
        useWalletAccountSpy.mockReturnValue({ address } as ReturnType<
            typeof walletAccountApi.useWalletAccount
        >);

    beforeEach(() => {
        mockWallet(owner);
        useSafeInfoSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateSafeInfoResponse({
                    owners: [owner.toLowerCase()],
                }),
            }),
        );
    });

    afterEach(() => {
        useWalletAccountSpy.mockReset();
        useSafeInfoSpy.mockReset();
    });

    const renderOwnerHook = () =>
        renderHook(() =>
            useIsSafeOwner({
                network: Network.ETHEREUM_SEPOLIA,
                safeAddress: '0x0000000000000000000000000000000000000001',
            }),
        ).result.current;

    it.each([
        { label: 'an owner', address: owner, isOwner: true, isLoading: false },
        {
            label: 'a wallet that is not an owner',
            address: stranger,
            isOwner: false,
            isLoading: false,
        },
        {
            label: 'a wallet still being read',
            address: undefined,
            isOwner: false,
            isLoading: true,
        },
    ])('recognises $label', ({ address, isOwner, isLoading }) => {
        mockWallet(address);

        expect(renderOwnerHook()).toEqual({
            isOwner,
            isLoading,
            isUnknown: false,
        });
    });

    it('tells owners still being read from owners that could not be read', () => {
        useSafeInfoSpy.mockReturnValue(
            generateReactQueryResultLoading() as never,
        );
        expect(renderOwnerHook()).toEqual({
            isOwner: false,
            isLoading: true,
            isUnknown: false,
        });

        useSafeInfoSpy.mockReturnValue(
            generateReactQueryResultError({ error: new Error() }) as never,
        );
        expect(renderOwnerHook()).toEqual({
            isOwner: false,
            isLoading: false,
            isUnknown: true,
        });
    });
});
