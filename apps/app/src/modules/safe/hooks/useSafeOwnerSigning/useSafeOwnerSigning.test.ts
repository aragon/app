import { renderHook } from '@testing-library/react';
import { Network } from '@/shared/api/daoService';
import * as translationsProvider from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import {
    SafeProtocolKitError,
    safeProtocolKitUtils,
} from '../../utils/safeProtocolKitUtils';
import {
    SafeOperationError,
    SafeSignatureSubmission,
    safeTransactionOperationUtils,
} from '../../utils/safeTransactionOperationUtils';
import { useSafeOwnerSigning } from './useSafeOwnerSigning';

describe('useSafeOwnerSigning hook', () => {
    const owner = '0x0000000000000000000000000000000000000011';
    const safeAddress = '0x0000000000000000000000000000000000000001';
    const network = Network.ETHEREUM_SEPOLIA;
    const chainId = networkDefinitions[network].id;
    const safeTxHash = `0x${'1'.repeat(64)}`;
    const signature = `0x${'3'.repeat(130)}`;
    const submitted = { network, safeAddress, safeTxHash, owner, signature };

    const translationKey = 'app.safe.safeOwnerSigning';

    const useTranslationsSpy = jest.spyOn(
        translationsProvider,
        'useTranslations',
    );
    const initForOwnerSpy = jest.spyOn(safeProtocolKitUtils, 'initForOwner');
    const readOwnerAuthoritySpy = jest.spyOn(
        safeTransactionOperationUtils,
        'readOwnerAuthority',
    );
    const canSignSpy = jest.spyOn(safeTransactionOperationUtils, 'canSign');
    const buildSafeTransactionSpy = jest.spyOn(
        safeTransactionOperationUtils,
        'buildSafeTransaction',
    );
    const signSpy = jest.spyOn(safeTransactionOperationUtils, 'sign');
    const recheckSubmissionSpy = jest.spyOn(
        safeTransactionOperationUtils,
        'recheckSubmission',
    );

    beforeEach(() => {
        useTranslationsSpy.mockReturnValue({
            t: (key: string) => key,
        } as ReturnType<typeof translationsProvider.useTranslations>);
        signSpy.mockResolvedValue(signature);
    });

    afterEach(() => {
        useTranslationsSpy.mockReset();
        initForOwnerSpy.mockReset();
        readOwnerAuthoritySpy.mockReset();
        canSignSpy.mockReset();
        buildSafeTransactionSpy.mockReset();
        signSpy.mockReset();
        recheckSubmissionSpy.mockReset();
    });

    const renderSigningHook = () =>
        renderHook(() => useSafeOwnerSigning({ network, safeAddress })).result
            .current;

    const signAndSubmit = (
        hook: ReturnType<typeof useSafeOwnerSigning>,
        submit: jest.Mock,
    ) =>
        hook.signAndSubmit({
            protocolKit: {} as never,
            owner,
            safeTransaction: {} as never,
            safeTxHash,
            submit,
        });

    it('translates the reason of a failed check', async () => {
        initForOwnerSpy.mockRejectedValue(
            new SafeProtocolKitError('providerUnavailable'),
        );
        readOwnerAuthoritySpy.mockRejectedValue(
            new SafeOperationError('notOwner'),
        );
        buildSafeTransactionSpy.mockRejectedValue(
            new SafeOperationError('hashMismatch'),
        );
        signSpy.mockRejectedValue(new SafeProtocolKitError('walletRequired'));
        const hook = renderSigningHook();
        const submit = jest.fn();

        await expect(hook.getProtocolKit(owner)).rejects.toThrow(
            `${translationKey}.providerUnavailable`,
        );
        await expect(hook.readOwnerAuthority({} as never)).rejects.toThrow(
            `${translationKey}.notOwner`,
        );
        await expect(hook.buildSafeTransaction({} as never)).rejects.toThrow(
            `${translationKey}.hashMismatch`,
        );
        await expect(signAndSubmit(hook, submit)).rejects.toThrow(
            `${translationKey}.walletRequired`,
        );
        expect(submit).not.toHaveBeenCalled();
    });

    it('rethrows any other failure as it is', async () => {
        const failure = new Error('RPC unavailable');
        initForOwnerSpy.mockRejectedValue(failure);

        await expect(renderSigningHook().getProtocolKit(owner)).rejects.toBe(
            failure,
        );
    });

    it('refuses an owner whose signature the Safe cannot verify', async () => {
        const hook = renderSigningHook();
        const params = { owner, safeVersion: '1.3.0' };

        canSignSpy.mockResolvedValue(false);
        await expect(hook.assertCanSign(params)).rejects.toThrow(
            `${translationKey}.unsupportedContractOwner`,
        );
        expect(canSignSpy).toHaveBeenCalledWith({ ...params, chainId });

        canSignSpy.mockResolvedValue(true);
        await expect(hook.assertCanSign(params)).resolves.toBeUndefined();
    });

    it('hands over the signature of the owner and forgets it once accepted', async () => {
        const submit = jest
            .fn()
            .mockResolvedValue(SafeSignatureSubmission.ACCEPTED);
        const hook = renderSigningHook();

        await expect(signAndSubmit(hook, submit)).resolves.toBe(
            SafeSignatureSubmission.ACCEPTED,
        );
        expect(submit).toHaveBeenCalledWith(submitted);
        expect(hook.hasUncertainSignature()).toBeFalsy();

        await expect(hook.recheck()).resolves.toBeFalsy();
        expect(recheckSubmissionSpy).not.toHaveBeenCalled();
    });

    it('remembers an uncertain submission until a re-check finds it', async () => {
        const hook = renderSigningHook();
        await signAndSubmit(
            hook,
            jest.fn().mockResolvedValue(SafeSignatureSubmission.UNCERTAIN),
        );
        expect(hook.hasUncertainSignature()).toBeTruthy();

        recheckSubmissionSpy.mockResolvedValue(
            SafeSignatureSubmission.UNCERTAIN,
        );
        await expect(hook.recheck()).resolves.toBeFalsy();
        expect(recheckSubmissionSpy).toHaveBeenCalledWith(submitted);
        expect(hook.hasUncertainSignature()).toBeTruthy();

        recheckSubmissionSpy.mockResolvedValue(
            SafeSignatureSubmission.ACCEPTED,
        );
        await expect(hook.recheck()).resolves.toBeTruthy();
        expect(hook.hasUncertainSignature()).toBeFalsy();
    });
});
