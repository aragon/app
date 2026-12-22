import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { parseUnits, zeroAddress } from 'viem';
import { formErrorUtils } from '@/shared/utils/formErrorUtils';
import { monitoringUtils } from '@/shared/utils/monitoringUtils';
import { ProposalActionType } from '../../api/governanceService';
import type { IProposalActionData } from '../../components/createProposalForm/createProposalFormDefinitions';
import { CreateProposalFormProvider } from '../../components/createProposalForm/createProposalFormProvider';
import type { PrepareProposalActionMap } from '../../dialogs/publishProposalDialog';
import { expectTransferRule } from '../../testUtils';
import { proposalActionPreparationUtils } from '../../utils/proposalActionPreparationUtils';
import { proposalActionsImportExportUtils } from '../../utils/proposalActionsImportExportUtils';
import { usePrepareProposalActions } from '../usePrepareProposalActions';
import { useDownloadProposalActions } from './useDownloadProposalActions';

// Download as the editor holds it: with the preparation it shares with Simulate.
const useDownload = (params: { daoId?: string } = {}) => {
    const preparation = usePrepareProposalActions(params);
    return {
        ...preparation,
        ...useDownloadProposalActions({
            ...params,
            prepare: preparation.prepare,
        }),
    };
};

describe('useDownloadProposalActions hook', () => {
    const { prepareActions: realPrepareActions } =
        proposalActionPreparationUtils;
    const prepareActionsSpy = jest.spyOn(
        proposalActionPreparationUtils,
        'prepareActions',
    );
    const downloadActionsSpy = jest.spyOn(
        proposalActionsImportExportUtils,
        'downloadActionsAsJSON',
    );
    const logErrorSpy = jest.spyOn(monitoringUtils, 'logError');
    const focusFirstErrorSpy = jest.spyOn(formErrorUtils, 'focusFirstError');

    beforeEach(() => {
        prepareActionsSpy.mockImplementation(({ actions }) =>
            Promise.resolve(
                actions.map((action) => ({ ...action, data: '0x' as const })),
            ),
        );
        downloadActionsSpy.mockImplementation(() => undefined);
        logErrorSpy.mockImplementation(() => undefined);
    });

    afterEach(() => {
        prepareActionsSpy.mockReset();
        downloadActionsSpy.mockReset();
        logErrorSpy.mockReset();
        focusFirstErrorSpy.mockReset();
    });

    const generateAction = (
        action?: Partial<IProposalActionData>,
    ): IProposalActionData =>
        ({
            type: 'transfer',
            meta: undefined,
            ...action,
        }) as IProposalActionData;

    const createWrapper = (
        actions: IProposalActionData[] = [],
        prepareActions: PrepareProposalActionMap = {},
        // Required fields left empty: one of the first action, or one outside the actions (the title).
        emptyRequired?: 'action' | 'title',
    ) => {
        const Wrapper: React.FC<{ children?: ReactNode }> = (props) => {
            const { children } = props;

            const formMethods = useForm({
                defaultValues: { actions, title: '' },
            });
            const contextValues = {
                prepareActions,
                addPrepareAction: jest.fn(),
            };

            return (
                <FormProvider {...formMethods}>
                    <CreateProposalFormProvider value={contextValues}>
                        {emptyRequired === 'action' && (
                            <input
                                {...formMethods.register(
                                    'actions.0.receiver' as 'actions.0',
                                    { required: true },
                                )}
                            />
                        )}
                        {emptyRequired === 'title' && (
                            <input
                                {...formMethods.register('title', {
                                    required: true,
                                })}
                            />
                        )}
                        {children}
                    </CreateProposalFormProvider>
                </FormProvider>
            );
        };

        return Wrapper;
    };

    it('returns an idle state on mount', () => {
        const { result } = renderHook(() => useDownload(), {
            wrapper: createWrapper(),
        });

        expect(result.current.isPinning).toBeFalsy();
        expect(result.current.hasPinErrors).toBeFalsy();
    });

    it('prepares the form actions and downloads them into a DAO-scoped file', async () => {
        const actions = [
            generateAction(),
            generateAction({ type: 'withdraw' }),
        ];
        const prepareActions: PrepareProposalActionMap = {};
        const { result } = renderHook(
            () => useDownload({ daoId: 'ethereum-0x123' }),
            { wrapper: createWrapper(actions, prepareActions) },
        );

        await act(() => result.current.handleDownloadActions());

        expect(prepareActionsSpy).toHaveBeenCalledWith({
            actions: expect.arrayContaining([
                expect.objectContaining({ type: 'transfer' }),
                expect.objectContaining({ type: 'withdraw' }),
            ]),
            prepareActions,
        });
        expect(downloadActionsSpy).toHaveBeenCalledWith(
            expect.arrayContaining([
                expect.objectContaining({ type: 'transfer' }),
            ]),
            'dao-ethereum-0x123-actions.json',
        );
        expect(result.current.isPinning).toBeFalsy();
        expect(result.current.hasPinErrors).toBeFalsy();
    });

    it('falls back to a generic file name when the actions are composed outside a DAO context', async () => {
        const { result } = renderHook(() => useDownload(), {
            wrapper: createWrapper([generateAction()]),
        });

        await act(() => result.current.handleDownloadActions());

        expect(downloadActionsSpy).toHaveBeenCalledWith(
            expect.anything(),
            'actions.json',
        );
    });

    it('downloads nothing and takes the user to the first error while an action is incomplete', async () => {
        focusFirstErrorSpy.mockImplementation(() => undefined);
        const { result } = renderHook(() => useDownload(), {
            wrapper: createWrapper([generateAction()], {}, 'action'),
        });

        await act(() => result.current.handleDownloadActions());

        expect(prepareActionsSpy).not.toHaveBeenCalled();
        expect(downloadActionsSpy).not.toHaveBeenCalled();
        await waitFor(() => expect(focusFirstErrorSpy).toHaveBeenCalled());
    });

    // Downloading is not submitting: only the actions are checked.
    it('downloads the actions even when a field outside them is invalid', async () => {
        const { result } = renderHook(() => useDownload(), {
            wrapper: createWrapper([generateAction()], {}, 'title'),
        });

        await act(() => result.current.handleDownloadActions());

        expect(downloadActionsSpy).toHaveBeenCalled();
    });

    it('downloads each transfer as the call it commits to', async () => {
        prepareActionsSpy.mockImplementation(realPrepareActions);
        const receiver = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266';
        const transfer = {
            type: ProposalActionType.TRANSFER,
            to: zeroAddress,
            value: '0',
            data: '0x',
            asset: { token: { address: zeroAddress, decimals: 18 } },
            receiver: { address: receiver },
            amount: '1',
        } as unknown as IProposalActionData;
        const { result } = renderHook(() => useDownload(), {
            wrapper: createWrapper([transfer]),
        });

        await act(() => result.current.handleDownloadActions());

        const [[downloaded]] = downloadActionsSpy.mock.calls;
        expectTransferRule(downloaded[0], {
            receiver,
            amount: parseUnits('1', 18),
        });
    });

    it('sets the pinning flag while the actions are being prepared', async () => {
        prepareActionsSpy.mockReturnValue(new Promise(() => undefined));
        const { result } = renderHook(() => useDownload(), {
            wrapper: createWrapper([generateAction()]),
        });

        act(() => {
            void result.current.handleDownloadActions();
        });

        await waitFor(() => expect(result.current.isPinning).toBeTruthy());
        expect(downloadActionsSpy).not.toHaveBeenCalled();
    });

    it('flags the error and logs it when the action preparation fails', async () => {
        const error = new Error('prepare-error');
        prepareActionsSpy.mockRejectedValue(error);
        const { result } = renderHook(
            () => useDownload({ daoId: 'ethereum-0x123' }),
            { wrapper: createWrapper([generateAction()]) },
        );

        await act(() => result.current.handleDownloadActions());

        expect(downloadActionsSpy).not.toHaveBeenCalled();
        expect(logErrorSpy).toHaveBeenCalledWith(
            error,
            expect.objectContaining({
                context: expect.objectContaining({ daoId: 'ethereum-0x123' }),
            }),
        );
        expect(result.current.hasPinErrors).toBeTruthy();
        expect(result.current.isPinning).toBeFalsy();
    });
});
