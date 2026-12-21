import { act, renderHook, waitFor } from '@testing-library/react';
import * as ReactHookForm from 'react-hook-form';
import { parseUnits, zeroAddress } from 'viem';
import { Network } from '@/shared/api/daoService';
import * as DialogProvider from '@/shared/components/dialogProvider';
import { generateDialogContext, generateFormContext } from '@/shared/testUtils';
import { formErrorUtils } from '@/shared/utils/formErrorUtils';
import { ProposalActionType } from '../../api/governanceService';
import * as CreateProposalProvider from '../../components/createProposalForm/createProposalFormProvider';
import { GovernanceDialogId } from '../../constants/governanceDialogId';
import { expectTransferRule } from '../../testUtils';
import { proposalActionPreparationUtils } from '../../utils/proposalActionPreparationUtils';
import {
    type IUseSimulateActionsParams,
    useSimulateActions,
} from './useSimulateActions';

describe('useSimulateActions hook', () => {
    const { prepareActions: realPrepareActions } =
        proposalActionPreparationUtils;
    const action = { to: '0xto', data: '0xdata', value: '0' };

    const useFormContextSpy = jest.spyOn(ReactHookForm, 'useFormContext');
    const useWatchSpy = jest.spyOn(ReactHookForm, 'useWatch');
    const useDialogContextSpy = jest.spyOn(DialogProvider, 'useDialogContext');
    const useCreateProposalFormContextSpy = jest.spyOn(
        CreateProposalProvider,
        'useCreateProposalFormContext',
    );
    const prepareActionsSpy = jest.spyOn(
        proposalActionPreparationUtils,
        'prepareActions',
    );

    beforeEach(() => {
        useFormContextSpy.mockReturnValue(
            generateFormContext({
                getValues: jest.fn().mockReturnValue([action]),
            }),
        );
        useWatchSpy.mockReturnValue([action]);
        useDialogContextSpy.mockReturnValue(generateDialogContext());
        useCreateProposalFormContextSpy.mockReturnValue({
            prepareActions: {},
            addPrepareAction: jest.fn(),
        });
    });

    afterEach(() => {
        useFormContextSpy.mockReset();
        useWatchSpy.mockReset();
        useDialogContextSpy.mockReset();
        useCreateProposalFormContextSpy.mockReset();
        prepareActionsSpy.mockReset();
    });

    // The preparation the editor shares, here straight on the preparation utils (spied above), with no failure state.
    const prepare: IUseSimulateActionsParams['prepare'] = (actions) =>
        proposalActionPreparationUtils.prepareActions({
            actions: actions as never,
            prepareActions: {},
        });

    const renderTestHook = (params?: Partial<IUseSimulateActionsParams>) =>
        renderHook(() =>
            useSimulateActions({
                network: Network.ETHEREUM_MAINNET,
                target: { type: 'plugin', pluginAddress: '0xplugin' },
                formId: 'wizardId',
                prepare,
                ...params,
            }),
        );

    it('returns undefined when there are no actions', () => {
        useWatchSpy.mockReturnValue([]);
        const { result } = renderTestHook();
        expect(result.current).toBeUndefined();
    });

    it('returns undefined when there is no target', () => {
        const { result } = renderTestHook({ target: undefined });
        expect(result.current).toBeUndefined();
    });

    it('returns undefined when the network is not supported by Tenderly', () => {
        const { result } = renderTestHook({ network: Network.CITREA_MAINNET });
        expect(result.current).toBeUndefined();
    });

    it('returns the simulate action when watched actions exist on a supported network', () => {
        const { result } = renderTestHook();
        expect(result.current).toEqual(expect.any(Function));
    });

    // A real form: one required field of the first action, and one outside the actions (the title).
    const renderWithForm = (params: {
        actions: Record<string, unknown>[];
        emptyRequired?: 'action' | 'title';
        prepare?: IUseSimulateActionsParams['prepare'];
    }) => {
        const actualForm =
            jest.requireActual<typeof ReactHookForm>('react-hook-form');
        useFormContextSpy.mockImplementation(actualForm.useFormContext);
        useWatchSpy.mockImplementation(actualForm.useWatch as never);
        const Wrapper: React.FC<{ children?: React.ReactNode }> = (props) => {
            const form = ReactHookForm.useForm({
                defaultValues: { actions: params.actions, title: '' },
            });
            return (
                <ReactHookForm.FormProvider {...form}>
                    <form id="wizardId">
                        {params.emptyRequired === 'action' && (
                            <input
                                {...form.register(
                                    'actions.0.receiver' as 'title',
                                    {
                                        required: true,
                                    },
                                )}
                            />
                        )}
                        {params.emptyRequired === 'title' && (
                            <input
                                {...form.register('title', { required: true })}
                            />
                        )}
                    </form>
                    {props.children}
                </ReactHookForm.FormProvider>
            );
        };
        return renderHook(
            () =>
                useSimulateActions({
                    network: Network.ETHEREUM_MAINNET,
                    target: { type: 'plugin', pluginAddress: '0xplugin' },
                    formId: 'wizardId',
                    prepare: params.prepare ?? prepare,
                }),
            { wrapper: Wrapper },
        );
    };

    it('does not simulate, and takes the user to the first error, while an action is incomplete', async () => {
        const open = jest.fn();
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));
        const focusFirstErrorSpy = jest
            .spyOn(formErrorUtils, 'focusFirstError')
            .mockImplementation(() => undefined);
        const { result } = renderWithForm({
            actions: [action],
            emptyRequired: 'action',
        });

        await act(async () => {
            await result.current?.();
        });

        expect(open).not.toHaveBeenCalled();
        await waitFor(() =>
            expect(focusFirstErrorSpy).toHaveBeenCalledWith(
                {
                    actions: [
                        {
                            receiver: expect.objectContaining({
                                type: 'required',
                            }),
                        },
                    ],
                },
                document.getElementById('wizardId'),
            ),
        );
        focusFirstErrorSpy.mockRestore();
    });

    // Simulating is not submitting: only the actions are checked.
    it('simulates even when a field outside the actions is invalid', async () => {
        const open = jest.fn();
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));
        prepareActionsSpy.mockResolvedValue([action as never]);
        const { result } = renderWithForm({
            actions: [action],
            emptyRequired: 'title',
        });

        await act(async () => {
            await result.current?.();
        });

        await waitFor(() => expect(open).toHaveBeenCalled());
    });

    it('simulates each transfer as the call it commits to', async () => {
        prepareActionsSpy.mockImplementation(realPrepareActions);
        const open = jest.fn();
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));
        const receiver = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266';
        const transfer = {
            type: ProposalActionType.TRANSFER,
            to: zeroAddress,
            value: '0',
            data: '0x',
            asset: { token: { address: zeroAddress, decimals: 18 } },
            receiver: { address: receiver },
            amount: '2',
        };
        const { result } = renderWithForm({ actions: [transfer] });

        await act(async () => {
            await result.current?.();
        });

        await waitFor(() => expect(open).toHaveBeenCalled());
        const [[, { params }]] = open.mock.calls;
        expectTransferRule(params.actions[0], {
            receiver,
            amount: parseUnits('2', 18),
        });
    });

    it.each([
        { type: 'plugin' as const, pluginAddress: '0xplugin' },
        { type: 'dao' as const, daoAddress: '0xdao', from: '0xwallet' },
        { type: 'safe' as const, safeAddress: '0xsafe' },
    ])(
        'opens the simulate dialog with the prepared actions for the $type target on a valid form',
        async (target) => {
            const open = jest.fn();
            const preparedActions = [
                { to: '0xto', data: '0xdata' as const, value: '0' },
            ];
            useDialogContextSpy.mockReturnValue(
                generateDialogContext({ open }),
            );
            useFormContextSpy.mockReturnValue(
                generateFormContext({
                    getValues: jest.fn().mockReturnValue([action]),
                    trigger: jest.fn().mockResolvedValue(true),
                }),
            );
            prepareActionsSpy.mockResolvedValue(preparedActions);

            const { result } = renderTestHook({ target, formId: 'execId' });
            await result.current?.();

            await waitFor(() =>
                expect(open).toHaveBeenCalledWith(
                    GovernanceDialogId.SIMULATE_ACTIONS,
                    {
                        params: {
                            network: Network.ETHEREUM_MAINNET,
                            target,
                            actions: preparedActions,
                            formId: 'execId',
                        },
                    },
                ),
            );
        },
    );

    it('opens no simulation when the preparation fails, which reports it itself', async () => {
        const open = jest.fn();
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));
        const { result } = renderWithForm({
            actions: [action],
            prepare: () => Promise.resolve(undefined),
        });

        await act(async () => {
            await result.current?.();
        });

        expect(open).not.toHaveBeenCalled();
    });
});
