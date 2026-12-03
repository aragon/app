import { act, renderHook } from '@testing-library/react';
import * as IpfsMutations from '@/shared/api/ipfsService/mutations';
import {
    generateReactQueryMutationResultIdle,
    generateReactQueryMutationResultSuccess,
} from '@/shared/testUtils';
import { type IUsePinMetadataParams, usePinMetadata } from './usePinMetadata';

describe('usePinMetadata hook', () => {
    const usePinJsonSpy = jest.spyOn(IpfsMutations, 'usePinJson');
    const usePinFileSpy = jest.spyOn(IpfsMutations, 'usePinFile');

    const pinJson = jest.fn();
    const pinFile = jest.fn();
    const onError = jest.fn();

    const file = new File(['image'], 'logo.png');
    const buildMetadata = (avatarCid?: string) => ({
        name: 'Treasury',
        avatar: avatarCid,
    });

    type PinJsonResult = ReturnType<typeof IpfsMutations.usePinJson>;
    type PinFileResult = ReturnType<typeof IpfsMutations.usePinFile>;

    const mockPinJson = (result?: Partial<PinJsonResult>) =>
        usePinJsonSpy.mockReturnValue({
            ...generateReactQueryMutationResultIdle(),
            ...result,
            mutate: pinJson,
        } as PinJsonResult);

    const mockPinFile = (result?: Partial<PinFileResult>) =>
        usePinFileSpy.mockReturnValue({
            ...generateReactQueryMutationResultIdle(),
            ...result,
            mutate: pinFile,
        } as PinFileResult);

    beforeEach(() => {
        mockPinJson();
        mockPinFile();
    });

    afterEach(() => {
        usePinJsonSpy.mockReset();
        usePinFileSpy.mockReset();
        pinJson.mockReset();
        pinFile.mockReset();
    });

    const renderPinMetadata = (params?: Partial<IUsePinMetadataParams>) =>
        renderHook(() => usePinMetadata({ buildMetadata, ...params })).result
            .current;

    it('pins the metadata alone when there is no logo', () => {
        const { pinMetadata } = renderPinMetadata();
        act(() => pinMetadata({ onError }));

        expect(pinFile).not.toHaveBeenCalled();
        expect(pinJson).toHaveBeenCalledWith(
            { body: { name: 'Treasury', avatar: undefined } },
            { onError },
        );
    });

    it('calls back once the metadata is pinned', () => {
        const onSuccess = jest.fn();
        renderPinMetadata({ onSuccess });

        expect(usePinJsonSpy).toHaveBeenCalledWith({ onSuccess });
    });

    it('pins the logo first, then the metadata referencing it', () => {
        pinFile.mockImplementation(
            (
                _params: unknown,
                options: { onSuccess: (result: { IpfsHash: string }) => void },
            ) => options.onSuccess({ IpfsHash: 'QmLogo' }),
        );
        const { pinMetadata } = renderPinMetadata({ avatarFile: file });
        act(() => pinMetadata({ onError }));

        expect(pinFile).toHaveBeenCalledWith(
            { body: file },
            expect.objectContaining({ onError }),
        );
        expect(pinJson).toHaveBeenCalledWith(
            { body: { name: 'Treasury', avatar: 'QmLogo' } },
            { onError },
        );
    });

    it('does not pin again a logo pinned by an earlier attempt', () => {
        mockPinFile(
            generateReactQueryMutationResultSuccess({
                data: { IpfsHash: 'QmLogo' },
            }) as Partial<PinFileResult>,
        );
        const { pinMetadata } = renderPinMetadata({ avatarFile: file });
        act(() => pinMetadata({ onError }));

        expect(pinFile).not.toHaveBeenCalled();
        expect(pinJson).toHaveBeenCalledWith(
            { body: { name: 'Treasury', avatar: 'QmLogo' } },
            { onError },
        );
    });

    it('returns the CIDs of the pinned metadata and logo', () => {
        mockPinJson(
            generateReactQueryMutationResultSuccess({
                data: { IpfsHash: 'QmMetadata' },
            }) as Partial<PinJsonResult>,
        );
        mockPinFile(
            generateReactQueryMutationResultSuccess({
                data: { IpfsHash: 'QmLogo' },
            }) as Partial<PinFileResult>,
        );

        const result = renderPinMetadata({ avatarFile: file });
        expect(result.metadataCid).toEqual('QmMetadata');
        expect(result.avatarCid).toEqual('QmLogo');
        expect(result.status).toEqual('success');
    });

    it.each([
        ['error', 'success', 'error'],
        ['success', 'error', 'error'],
        ['pending', 'idle', 'pending'],
        ['success', 'pending', 'pending'],
        ['success', 'idle', 'idle'],
    ] as const)(
        'reports a logo pin %s and a metadata pin %s as %s',
        (avatarStatus, metadataStatus, expected) => {
            mockPinFile({ status: avatarStatus } as Partial<PinFileResult>);
            mockPinJson({ status: metadataStatus } as Partial<PinJsonResult>);

            expect(renderPinMetadata({ avatarFile: file }).status).toEqual(
                expected,
            );
        },
    );

    it('reports the metadata pin alone when there is no logo', () => {
        mockPinJson({ status: 'pending' } as Partial<PinJsonResult>);

        expect(renderPinMetadata().status).toEqual('pending');
    });
});
