import {
    GukModulesProvider,
    type ProposalActionComponent,
} from '@aragon/gov-ui-kit';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
    FormProvider,
    type UseFieldArrayReturn,
    type UseFormReturn,
    useFieldArray,
    useForm,
    useFormContext,
    useWatch,
} from 'react-hook-form';
import { getAddress } from 'viem';
import type { IProposalActionData } from '@/modules/governance/components/createProposalForm';
import { generateProposalAction } from '@/modules/governance/testUtils';
import { DialogContext } from '@/shared/components/dialogProvider/dialogProvider';
import { generateDialogContext, ReactQueryWrapper } from '@/shared/testUtils';
import { safeActionTypeAbi } from '../constants/safeActionTypeAbi';
import type { SafeActionType } from '../types/enum/safeActionType';

/**
 * Addresses used by the Safe owner action tests, checksummed as the Safe returns them.
 */
export const safeOwnerActionTestAddresses = {
    safeAddress: getAddress('0x00000000000000000000000000000000000000f1'),
    ownerA: getAddress('0x000000000000000000000000000000000000000a'),
    ownerB: getAddress('0x000000000000000000000000000000000000000b'),
    ownerD: getAddress('0x000000000000000000000000000000000000000d'),
};

/**
 * Builds a Safe owner action of the form, with the given parameter values in its `inputData`.
 */
export const buildSafeOwnerFormAction = (
    type: SafeActionType,
    values: Record<string, string> = {},
    fields: Record<string, unknown> = {},
) => {
    const abi = safeActionTypeAbi[type];

    return {
        type,
        from: safeOwnerActionTestAddresses.safeAddress,
        to: safeOwnerActionTestAddresses.safeAddress,
        data: '',
        value: '0',
        inputData: {
            function: abi.name,
            contract: 'Safe',
            parameters: abi.inputs.map(({ name, type: paramType }) => ({
                name,
                type: paramType,
                value: values[name] ?? '',
            })),
        },
        ...fields,
    };
};

/**
 * Builds a Safe owner action as the backend decodes it from a Safe transaction: it reads no ABI behind the Safe proxy,
 * so the action has no known type or contract, and its parameters are named by position (`param0`, `param1`…).
 */
export const buildBackendSafeOwnerAction = (
    type: SafeActionType,
    values: string[],
): IProposalActionData => {
    const abi = safeActionTypeAbi[type];

    return generateProposalAction({
        type: 'Unknown',
        to: safeOwnerActionTestAddresses.safeAddress,
        inputData: {
            function: abi.name,
            contract: '',
            parameters: abi.inputs.map(({ type: paramType }, index) => ({
                name: `param${index.toString()}`,
                type: paramType,
                value: values[index],
            })),
        },
    }) as IProposalActionData;
};

export interface IRenderSafeOwnerActionCreateParams {
    /**
     * Create component to render.
     */
    Component: ProposalActionComponent<IProposalActionData>;
    /**
     * Actions of the form.
     */
    actions: Record<string, unknown>[];
    /**
     * Index of the action the component renders.
     */
    index: number;
}

/**
 * Dialog context of the rendered actions: the dialogs they open are not rendered, `selectSafeOwner` plays the pick.
 */
export const safeOwnerActionDialogContext = generateDialogContext();

/**
 * Opens the owner picker of the action field with the given label button and picks the owner in it, as the dialog does.
 * @param owner - Address of the owner to pick.
 * @param index - Index of the owner picker button on the page, for actions with more than one.
 */
export const selectSafeOwner = async (owner: string, index = 0) => {
    const buttons = screen.getAllByRole('button', {
        name: /safeOwnerSelectField\.(select|change)$/,
    });
    await userEvent.click(buttons[index]);

    const options = jest
        .mocked(safeOwnerActionDialogContext.open)
        .mock.calls.at(-1)?.[1];
    const params = options?.params as {
        onOwnerSelected: (owner: string) => void;
    };

    act(() => {
        params.onOwnerSelected(owner);
    });
};

interface ISafeOwnerActionTestFormProps
    extends IRenderSafeOwnerActionCreateParams {
    /**
     * Called with the form on every render.
     */
    onRender: (form: UseFormReturn) => void;
}

const SafeOwnerActionTestForm: React.FC<ISafeOwnerActionTestFormProps> = (
    props,
) => {
    const { Component, actions, index, onRender } = props;

    const methods = useForm({ defaultValues: { actions } });
    onRender(methods as unknown as UseFormReturn);

    const action = generateProposalAction(
        actions[index] as Partial<IProposalActionData>,
    ) as IProposalActionData;

    return (
        <GukModulesProvider>
            <DialogContext.Provider value={safeOwnerActionDialogContext}>
                <ReactQueryWrapper>
                    <FormProvider {...methods}>
                        <Component action={action} chainId={1} index={index} />
                    </FormProvider>
                </ReactQueryWrapper>
            </DialogContext.Provider>
        </GukModulesProvider>
    );
};

/**
 * Renders a Safe owner create component inside a form holding the given actions, and returns a getter of the form.
 */
export const renderSafeOwnerActionCreate = (
    params: IRenderSafeOwnerActionCreateParams,
): (() => UseFormReturn) => {
    let form: UseFormReturn | undefined;
    const handleRender = (renderedForm: UseFormReturn) => {
        form = renderedForm;
    };

    render(<SafeOwnerActionTestForm {...params} onRender={handleRender} />);

    return () => {
        if (form == null) {
            throw new Error('renderSafeOwnerActionCreate: form not rendered.');
        }

        return form;
    };
};

/**
 * Controls of the actions rendered by `renderSafeOwnerActionList`.
 */
export interface ISafeOwnerActionListControls {
    /**
     * Returns the form.
     */
    getForm: () => UseFormReturn;
    /**
     * Returns the field array of the actions, to move, remove or add actions as the actions editor does.
     */
    getFieldArray: () => UseFieldArrayReturn;
}

export interface IRenderSafeOwnerActionListParams {
    /**
     * Actions of the form, each with a `fieldId`.
     */
    actions: Record<string, unknown>[];
    /**
     * Create components keyed by action type.
     */
    components: Record<string, ProposalActionComponent<IProposalActionData>>;
}

interface ISafeOwnerActionTestListProps
    extends Pick<IRenderSafeOwnerActionListParams, 'components'> {
    /**
     * Called with the controls on every render.
     */
    onRender: (controls: ISafeOwnerActionListControls) => void;
}

const SafeOwnerActionTestList: React.FC<ISafeOwnerActionTestListProps> = (
    props,
) => {
    const { components, onRender } = props;

    const form = useFormContext();
    const fieldArray = useFieldArray({ name: 'actions' });
    const watchedActions = useWatch<Record<string, IProposalActionData[]>>({
        name: 'actions',
    });

    onRender({
        getForm: () => form,
        getFieldArray: () => fieldArray,
    });

    // Rendered as the actions editor renders them: keyed by `fieldId`, merged with their watched values.
    return fieldArray.fields.map((field, index) => {
        const { fieldId, type } = field as unknown as IProposalActionData;
        const Component = components[type];

        if (fieldId == null) {
            return null;
        }

        const action = generateProposalAction({
            ...field,
            ...watchedActions?.find((current) => current.fieldId === fieldId),
        }) as IProposalActionData;

        return (
            <Component
                action={action}
                chainId={1}
                index={index}
                key={fieldId}
            />
        );
    });
};

const SafeOwnerActionListTestForm: React.FC<
    IRenderSafeOwnerActionListParams &
        Pick<ISafeOwnerActionTestListProps, 'onRender'>
> = (props) => {
    const { actions, components, onRender } = props;

    const methods = useForm({ defaultValues: { actions }, mode: 'onTouched' });

    return (
        <GukModulesProvider>
            <DialogContext.Provider value={safeOwnerActionDialogContext}>
                <ReactQueryWrapper>
                    <FormProvider {...methods}>
                        <SafeOwnerActionTestList
                            components={components}
                            onRender={onRender}
                        />
                    </FormProvider>
                </ReactQueryWrapper>
            </DialogContext.Provider>
        </GukModulesProvider>
    );
};

/**
 * Renders the Safe owner actions of a form as the actions editor does, keyed by `fieldId`, and returns controls to
 * move, remove and add them.
 */
export const renderSafeOwnerActionList = (
    params: IRenderSafeOwnerActionListParams,
): ISafeOwnerActionListControls => {
    const { actions, components } = params;

    let controls: ISafeOwnerActionListControls | undefined;
    const handleRender = (renderedControls: ISafeOwnerActionListControls) => {
        controls = renderedControls;
    };

    render(
        <SafeOwnerActionListTestForm
            actions={actions}
            components={components}
            onRender={handleRender}
        />,
    );

    const getControls = () => {
        if (controls == null) {
            throw new Error('renderSafeOwnerActionList: list not rendered.');
        }

        return controls;
    };

    return {
        getForm: () => getControls().getForm(),
        getFieldArray: () => getControls().getFieldArray(),
    };
};
