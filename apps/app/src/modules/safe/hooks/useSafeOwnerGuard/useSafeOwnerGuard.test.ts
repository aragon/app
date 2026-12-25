import { act, renderHook } from '@testing-library/react';
import * as connectedWalletGuardApi from '@/modules/application/hooks/useConnectedWalletGuard';
import { Network } from '@/shared/api/daoService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { generateDialogContext } from '@/shared/testUtils';
import { SafeDialogId } from '../../constants/safeDialogId';
import * as isSafeOwnerApi from '../useIsSafeOwner';
import { useSafeOwnerGuard } from './useSafeOwnerGuard';

describe('useSafeOwnerGuard hook', () => {
    const network = Network.ETHEREUM_SEPOLIA;
    const safeAddress = '0x0000000000000000000000000000000000000001';

    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    const useConnectedWalletGuardSpy = jest.spyOn(
        connectedWalletGuardApi,
        'useConnectedWalletGuard',
    );
    const useIsSafeOwnerSpy = jest.spyOn(isSafeOwnerApi, 'useIsSafeOwner');

    const open = jest.fn();
    const checkWallet = jest.fn();
    const onSuccess = jest.fn();
    const onError = jest.fn();

    const mockOwner = (isOwner: boolean) =>
        useIsSafeOwnerSpy.mockReturnValue({
            isOwner,
            isLoading: false,
            isUnknown: false,
        });

    beforeEach(() => {
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));
        useConnectedWalletGuardSpy.mockReturnValue({
            check: checkWallet,
            result: true,
        });
        checkWallet.mockImplementation((params) => params.onSuccess());
    });

    afterEach(() => {
        useDialogContextSpy.mockReset();
        useConnectedWalletGuardSpy.mockReset();
        useIsSafeOwnerSpy.mockReset();
        open.mockReset();
        checkWallet.mockReset();
        onSuccess.mockReset();
        onError.mockReset();
    });

    const check = () => {
        const { result } = renderHook(() =>
            useSafeOwnerGuard({ network, safeAddress }),
        );
        act(() =>
            result.current.check({ action: 'approve', onSuccess, onError }),
        );
    };

    it('lets a known owner continue without a dialog', () => {
        mockOwner(true);
        check();

        expect(onSuccess).toHaveBeenCalledTimes(1);
        expect(open).not.toHaveBeenCalled();
    });

    it('checks any other wallet in the permission dialog', () => {
        mockOwner(false);
        check();

        expect(onSuccess).not.toHaveBeenCalled();
        expect(open).toHaveBeenCalledWith(SafeDialogId.PERMISSION_CHECK, {
            params: {
                action: 'approve',
                network,
                safeAddress,
                onSuccess,
                onError,
            },
        });
    });

    it('stops when no wallet is connected', () => {
        mockOwner(false);
        checkWallet.mockImplementation((params) => params.onError());
        check();

        expect(onError).toHaveBeenCalledTimes(1);
        expect(open).not.toHaveBeenCalled();
    });
});
