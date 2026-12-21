import { AddressInput, GukModulesProvider } from '@aragon/gov-ui-kit';
import {
    act,
    render,
    renderHook,
    screen,
    within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactNode, useState } from 'react';
import {
    FormProvider,
    type UseFormReturn,
    useController,
    useFieldArray,
    useForm,
    useFormContext,
} from 'react-hook-form';
import * as wagmi from 'wagmi';
import { TransferAssetForm } from '@/modules/finance/components/transferAssetForm';
import * as daoService from '@/shared/api/daoService';
import * as DialogProvider from '@/shared/components/dialogProvider';
import {
    type IWizardContext,
    WizardProvider,
} from '@/shared/components/wizards/wizard';
import { useFormField } from '@/shared/hooks/useFormField';
import { FormWrapper, generateDialogContext } from '@/shared/testUtils';
import { plausibleAnalyticsUtils } from '@/shared/utils/plausibleAnalyticsUtils';
import type { IProposalActionData } from '../../components/createProposalForm';
import { useProposalActionsField } from './useProposalActionsField';

describe('useProposalActionsField hook', () => {
    const trackAnalyticsSpy = jest.spyOn(plausibleAnalyticsUtils, 'track');

    beforeEach(() => {
        trackAnalyticsSpy.mockImplementation(() => undefined);
    });

    afterEach(() => {
        trackAnalyticsSpy.mockReset();
    });

    const generateAction = (
        action?: Partial<IProposalActionData>,
    ): IProposalActionData =>
        ({
            type: 'transfer',
            daoId: 'test',
            meta: undefined,
            ...action,
        }) as IProposalActionData;

    it('starts with an empty action list', () => {
        const { result } = renderHook(() => useProposalActionsField(), {
            wrapper: FormWrapper,
        });

        expect(result.current.actionsMerged).toHaveLength(0);
    });

    it('appends actions and exposes them through actionsMerged', () => {
        const { result } = renderHook(() => useProposalActionsField(), {
            wrapper: FormWrapper,
        });

        act(() => {
            result.current.handleAddAction([
                generateAction(),
                generateAction(),
            ]);
        });

        expect(result.current.actionsMerged).toHaveLength(2);
        expect(trackAnalyticsSpy).toHaveBeenCalledWith(
            'action_added_batch',
            { source: 'form', count: 2, actionCategory: 'unknown_native' },
            undefined,
        );
    });

    it('sends the private props of the wizard around with the added actions', () => {
        const privateProps = {
            targetNetwork: 'ethereum-mainnet',
            targetAddress: '0x1234567890123456789012345678901234567890',
        };
        const wrapper = ({ children }: { children?: ReactNode }) => (
            <WizardProvider
                value={
                    {
                        analytics: { flow: 'create_proposal', privateProps },
                    } as IWizardContext
                }
            >
                <FormWrapper>{children}</FormWrapper>
            </WizardProvider>
        );
        const { result } = renderHook(() => useProposalActionsField(), {
            wrapper,
        });

        act(() => {
            result.current.handleAddAction([
                generateAction({ type: 'withdraw' }),
            ]);
        });

        expect(trackAnalyticsSpy.mock.calls).toEqual([
            [
                'action_added',
                {
                    source: 'form',
                    actionCategory: 'native_withdraw',
                    count: undefined,
                },
                privateProps,
            ],
        ]);
    });

    it('tracks a single native withdrawal action', () => {
        const { result } = renderHook(() => useProposalActionsField(), {
            wrapper: FormWrapper,
        });

        act(() => {
            result.current.handleAddAction([
                generateAction({ type: 'withdraw' }),
            ]);
        });

        expect(trackAnalyticsSpy).toHaveBeenCalledWith(
            'action_added',
            { source: 'form', actionCategory: 'native_withdraw' },
            undefined,
        );
    });
    it('removes all actions', () => {
        const { result } = renderHook(() => useProposalActionsField(), {
            wrapper: FormWrapper,
        });

        act(() => {
            result.current.handleAddAction([generateAction()]);
        });
        expect(result.current.actionsMerged).toHaveLength(1);

        act(() => {
            result.current.handleRemoveAllActions();
        });
        expect(result.current.actionsMerged).toHaveLength(0);
    });

    it('disables moveUp on the first action and moveDown on the last action', () => {
        const { result } = renderHook(() => useProposalActionsField(), {
            wrapper: FormWrapper,
        });

        act(() => {
            result.current.handleAddAction([
                generateAction(),
                generateAction(),
            ]);
        });

        const first = result.current.getArrayControls(0);
        const last = result.current.getArrayControls(1);

        expect(first.moveUp?.disabled).toBe(true);
        expect(first.moveDown?.disabled).toBe(false);
        expect(last.moveUp?.disabled).toBe(false);
        expect(last.moveDown?.disabled).toBe(true);
        expect(first.remove?.disabled).toBe(false);
    });

    it('disables both move controls when there is a single action', () => {
        const { result } = renderHook(() => useProposalActionsField(), {
            wrapper: FormWrapper,
        });

        act(() => {
            result.current.handleAddAction([generateAction()]);
        });

        const controls = result.current.getArrayControls(0);

        expect(controls.moveUp?.disabled).toBe(true);
        expect(controls.moveDown?.disabled).toBe(true);
    });

    // The calldata-level repro of a reorder mixing up action values lives in
    // `actions/core/permissionManager/permissionActionReorder.test.tsx`; run it too.
    describe('reordering', () => {
        let formApi: UseFormReturn<Record<string, unknown>>;

        const addressAction = (type: string, address: string) =>
            ({
                fieldId: `field-${type}`,
                type,
                daoId: 'test',
                meta: undefined,
                addresses: [{ address }],
            }) as unknown as IProposalActionData;

        const AddressRows: React.FC<{ prefix: string }> = (props) => {
            const { prefix } = props;
            const { register } = useFormContext();
            const { fields } = useFieldArray({ name: `${prefix}.addresses` });

            return fields.map((field, index) => (
                <label key={field.id}>
                    address
                    <input
                        {...register(
                            `${prefix}.addresses.${index.toString()}.address`,
                            {
                                validate: (value: string) =>
                                    value === '' ||
                                    value.startsWith('0x') ||
                                    'INVALID',
                            },
                        )}
                    />
                </label>
            ));
        };

        // Stands in for a rendered action: reads its error by index the way the action
        // components do, while the surrounding list keys the item by its stable fieldId.
        const ActionItem: React.FC<{ index: number; type: string }> = (
            props,
        ) => {
            const { index, type } = props;
            const { getFieldState } = useFormContext();
            const prefix = `actions.${index.toString()}`;
            const { error } = getFieldState(`${prefix}.addresses.0.address`);

            return (
                <fieldset aria-label={type}>
                    {error && <p role="alert">{error.message}</p>}
                    <AddressRows prefix={prefix} />
                </fieldset>
            );
        };

        const ActionList: React.FC = () => {
            const { actionsMerged, getArrayControls } =
                useProposalActionsField();

            return (
                <div>
                    {actionsMerged.map((item, index) => (
                        <ActionItem
                            index={index}
                            key={item.fieldId}
                            type={item.type}
                        />
                    ))}
                    <button
                        onClick={() => getArrayControls(1).moveUp?.onClick?.(1)}
                        type="button"
                    >
                        move second action up
                    </button>
                </div>
            );
        };

        // Mimics leaving the action builder for the metadata step and returning to it.
        const ActionBuilder: React.FC = () => {
            const [showActions, setShowActions] = useState(true);

            return (
                <div>
                    <button
                        onClick={() => setShowActions((show) => !show)}
                        type="button"
                    >
                        toggle step
                    </button>
                    {showActions ? <ActionList /> : <p>metadata step</p>}
                </div>
            );
        };

        const TestWrapper: React.FC<{ children?: ReactNode }> = (props) => {
            const { children } = props;
            const formMethods = useForm({
                mode: 'all',
                defaultValues: {
                    actions: [
                        addressAction('removeAddresses', '0xREMOVE'),
                        addressAction('addAddresses', ''),
                    ],
                },
            });
            formApi = formMethods as unknown as UseFormReturn<
                Record<string, unknown>
            >;

            return <FormProvider {...formMethods}>{children}</FormProvider>;
        };

        const renderActionBuilder = () =>
            render(
                <TestWrapper>
                    <ActionBuilder />
                </TestWrapper>,
            );

        const expectOrder = (...types: string[]) => {
            const items = screen.getAllByRole('group');
            expect(items).toHaveLength(types.length);
            types.forEach((type, index) =>
                expect(items[index]).toHaveAccessibleName(type),
            );
        };

        const actionItem = (type: string) =>
            within(screen.getByRole('group', { name: type }));

        it('keeps a validation error on the action that owns it after a move', async () => {
            const user = userEvent.setup();
            renderActionBuilder();
            expectOrder('removeAddresses', 'addAddresses');

            await user.type(
                actionItem('addAddresses').getByLabelText('address'),
                'ASDF',
            );
            await act(async () => {
                await formApi.trigger();
            });
            expect(
                actionItem('addAddresses').getByRole('alert'),
            ).toHaveTextContent('INVALID');
            expect(
                actionItem('removeAddresses').queryByRole('alert'),
            ).toBeNull();

            await user.click(
                screen.getByRole('button', { name: 'move second action up' }),
            );

            expectOrder('addAddresses', 'removeAddresses');
            expect(
                actionItem('addAddresses').getByRole('alert'),
            ).toHaveTextContent('INVALID');
            expect(
                actionItem('removeAddresses').queryByRole('alert'),
            ).toBeNull();
        });

        it('keeps action values intact when leaving and re-entering the step after a move', async () => {
            const user = userEvent.setup();
            renderActionBuilder();

            await user.click(
                screen.getByRole('button', { name: 'move second action up' }),
            );
            await user.type(
                actionItem('addAddresses').getByLabelText('address'),
                '0xBEEF',
            );

            const toggle = screen.getByRole('button', { name: 'toggle step' });
            await user.click(toggle);
            await user.click(toggle);

            expectOrder('addAddresses', 'removeAddresses');
            expect(formApi.getValues('actions')).toEqual([
                expect.objectContaining({
                    type: 'addAddresses',
                    addresses: [{ address: '0xBEEF' }],
                }),
                expect.objectContaining({
                    type: 'removeAddresses',
                    addresses: [{ address: '0xREMOVE' }],
                }),
            ]);
        });
    });

    describe('touched state', () => {
        const receiverAction = (type: string) =>
            ({
                fieldId: `field-${type}`,
                type,
                daoId: 'test',
                meta: undefined,
                receiver: '',
            }) as unknown as IProposalActionData;

        // Stands in for an action view: a controlled field carrying the action-form validation
        // rules and rendering its error the way `useFormField` does.
        const ActionItem: React.FC<{ index: number; type: string }> = (
            props,
        ) => {
            const { index, type } = props;
            const { field, fieldState } = useController<Record<string, string>>(
                {
                    name: `actions.${index.toString()}.receiver`,
                    rules: {
                        validate: (value) =>
                            value === '' || value.startsWith('0x') || 'INVALID',
                    },
                },
            );

            return (
                <fieldset aria-label={type}>
                    {fieldState.error && (
                        <p role="alert">{fieldState.error.message}</p>
                    )}
                    <label>
                        receiver
                        <input {...field} value={field.value ?? ''} />
                    </label>
                </fieldset>
            );
        };

        const ActionList: React.FC = () => {
            const { actionsMerged, handleAddAction, getArrayControls } =
                useProposalActionsField();

            return (
                <div>
                    {actionsMerged.map((item, index) => (
                        <ActionItem
                            index={index}
                            key={item.fieldId}
                            type={item.type}
                        />
                    ))}
                    <button
                        onClick={() =>
                            handleAddAction([receiverAction('transfer')])
                        }
                        type="button"
                    >
                        add transfer action
                    </button>
                    <button
                        onClick={() => getArrayControls(0).remove?.onClick?.(0)}
                        type="button"
                    >
                        remove first action
                    </button>
                    <button
                        onClick={() => getArrayControls(1).moveUp?.onClick?.(1)}
                        type="button"
                    >
                        move second action up
                    </button>
                </div>
            );
        };

        const TestWrapper: React.FC<{
            actions?: IProposalActionData[];
            children?: ReactNode;
        }> = (props) => {
            const { actions = [], children } = props;
            // The wizard validates in `onTouched` mode: a field validates on its first blur and on
            // every change after that.
            const formMethods = useForm({
                mode: 'onTouched',
                defaultValues: { actions },
            });

            return <FormProvider {...formMethods}>{children}</FormProvider>;
        };

        const renderActionBuilder = (actions?: IProposalActionData[]) =>
            render(
                <TestWrapper actions={actions}>
                    <ActionList />
                </TestWrapper>,
            );

        const actionItem = (type: string) =>
            within(screen.getByRole('group', { name: type }));

        it('does not hand the touched state of a removed action to the action added in its place', async () => {
            const user = userEvent.setup();
            renderActionBuilder();
            const addButton = screen.getByRole('button', {
                name: 'add transfer action',
            });

            await user.click(addButton);
            await user.type(
                actionItem('transfer').getByLabelText('receiver'),
                'ASDF',
            );
            await user.tab();
            expect(actionItem('transfer').getByRole('alert')).toHaveTextContent(
                'INVALID',
            );

            await user.click(
                screen.getByRole('button', { name: 'remove first action' }),
            );
            expect(screen.queryByRole('group')).toBeNull();

            await user.click(addButton);
            expect(actionItem('transfer').queryByRole('alert')).toBeNull();

            // An untouched field validates on its first blur, not while it is being typed into.
            await user.type(
                actionItem('transfer').getByLabelText('receiver'),
                'A',
            );
            expect(actionItem('transfer').queryByRole('alert')).toBeNull();

            await user.tab();
            expect(actionItem('transfer').getByRole('alert')).toHaveTextContent(
                'INVALID',
            );
        });

        it('keeps the touched state with the action that owns it after a move', async () => {
            const user = userEvent.setup();
            renderActionBuilder([
                receiverAction('first'),
                receiverAction('second'),
            ]);

            await user.type(
                actionItem('second').getByLabelText('receiver'),
                'ASDF',
            );
            await user.tab();
            expect(actionItem('second').getByRole('alert')).toHaveTextContent(
                'INVALID',
            );

            await user.click(
                screen.getByRole('button', { name: 'move second action up' }),
            );

            // `first` now sits on the index `second` was touched at and must still count as untouched.
            await user.type(
                actionItem('first').getByLabelText('receiver'),
                'A',
            );
            expect(actionItem('first').queryByRole('alert')).toBeNull();

            // `second` stays touched: fixing its value clears the error without another blur.
            const secondReceiver =
                actionItem('second').getByLabelText('receiver');
            await user.clear(secondReceiver);
            await user.type(secondReceiver, '0xBEEF');
            expect(actionItem('second').queryByRole('alert')).toBeNull();
        });
    });

    // A just-added action must show no error the user could not have avoided, also once the form was submitted.
    describe('address fields', () => {
        const receiverA = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266';
        const useDialogContextSpy = jest.spyOn(
            DialogProvider,
            'useDialogContext',
        );

        // No ENS name behind the addresses: the input accepts them once typed.
        const useEnsNameSpy = jest.spyOn(wagmi, 'useEnsName');
        const useEnsAddressSpy = jest.spyOn(wagmi, 'useEnsAddress');

        beforeEach(() => {
            useDialogContextSpy.mockReturnValue(generateDialogContext());
            useEnsNameSpy.mockReturnValue({
                data: null,
                isLoading: false,
            } as unknown as wagmi.UseEnsNameReturnType);
            useEnsAddressSpy.mockReturnValue({
                data: null,
                isLoading: false,
            } as unknown as wagmi.UseEnsAddressReturnType);
        });

        afterEach(() => {
            useDialogContextSpy.mockReset();
            useEnsNameSpy.mockReset();
            useEnsAddressSpy.mockReset();
        });

        let formApi: UseFormReturn<{ actions: IProposalActionData[] }>;
        let list: ReturnType<typeof useProposalActionsField>;

        // An action with an address field, built as the actions build one: the field's change handler is the accept
        // of the kit's address input.
        const AddressAction: React.FC<{ index: number; name: string }> = (
            props,
        ) => {
            const { index, name } = props;
            const { onChange, value, ...field } = useFormField<
                Record<string, { address: string } | undefined>,
                'receiver'
            >('receiver', {
                label: 'receiver',
                rules: { required: true },
                fieldPrefix: `actions.[${index.toString()}]`,
            });
            const [input, setInput] = useState(value?.address);

            return (
                <AddressInput
                    chainId={1}
                    onAccept={onChange}
                    onChange={setInput}
                    placeholder={`receiver ${name}`}
                    value={input}
                    {...field}
                />
            );
        };

        const ActionList: React.FC = () => {
            list = useProposalActionsField();

            return list.actionsMerged.map((action, index) =>
                action.type === 'transfer' ? (
                    <TransferAssetForm
                        assetListParams={{
                            queryParams: { daoId: 'test' },
                        }}
                        fieldPrefix={`actions.[${index.toString()}]`}
                        key={action.fieldId}
                        network={daoService.Network.ETHEREUM_MAINNET}
                        sender={receiverA}
                    />
                ) : (
                    <AddressAction
                        index={index}
                        key={action.fieldId}
                        name={action.type}
                    />
                ),
            );
        };

        const Host: React.FC = () => {
            formApi = useForm<{ actions: IProposalActionData[] }>({
                defaultValues: { actions: [] },
            });

            return (
                <GukModulesProvider>
                    <FormProvider {...formApi}>
                        <ActionList />
                    </FormProvider>
                </GukModulesProvider>
            );
        };

        // The address input looks its value up after a short debounce, then reports it.
        const settle = () =>
            act(() => new Promise((resolve) => setTimeout(resolve, 400)));

        const submit = () =>
            act(async () => {
                await formApi.handleSubmit(() => undefined)();
            });

        const add = (...types: string[]) =>
            act(() =>
                list.handleAddAction(
                    types.map((type) => generateAction({ type })),
                ),
            );

        const errorOf = (index: number, field: string) =>
            formApi.getFieldState(
                `actions.${index.toString()}.${field}` as 'actions',
            ).error;

        const receiverOf = (type: string) =>
            (
                formApi
                    .getValues('actions')
                    .find((action) => action.type === type) as unknown as {
                    receiver?: { address: string };
                }
            ).receiver;

        // The error messages on the page, as the kit's alerts mark them.
        const shownErrors = () =>
            document.querySelectorAll(
                '[role="alert"][data-variant="critical"]',
            );

        it('shows no errors on actions added after a failed submit', async () => {
            render(<Host />);
            add('first');
            await settle();
            await submit();
            expect(errorOf(0, 'receiver')).toBeDefined();
            expect(shownErrors()).toHaveLength(1);

            add('transfer', 'second');
            await settle();

            // Only the first action's error shows: the new ones show theirs once the user acts on them or submits.
            expect(shownErrors()).toHaveLength(1);
        });

        it('still clears and flags an address the user typed then cleared', async () => {
            const user = userEvent.setup();
            render(<Host />);
            add('first');
            await settle();
            await submit();

            const input = screen.getByPlaceholderText('receiver first');
            await user.type(input, receiverA);
            await settle();
            expect(receiverOf('first')?.address).toEqual(receiverA);
            expect(errorOf(0, 'receiver')).toBeUndefined();

            await user.clear(input);
            await settle();
            expect(receiverOf('first')).toBeUndefined();
            expect(errorOf(0, 'receiver')).toBeDefined();
        });

        it('writes an address edit into its own action after a reorder', async () => {
            const user = userEvent.setup();
            render(<Host />);
            add('first', 'second');
            await settle();

            act(() => list.getArrayControls(1).moveUp?.onClick?.(1));
            await user.type(
                screen.getByPlaceholderText('receiver second'),
                receiverA,
            );
            await settle();

            expect(receiverOf('second')?.address).toEqual(receiverA);
            expect(receiverOf('first')).toBeUndefined();
        });
    });
});
