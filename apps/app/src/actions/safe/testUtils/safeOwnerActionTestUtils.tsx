import {
    GukModulesProvider,
    type ProposalActionComponent,
} from '@aragon/gov-ui-kit';
import { render } from '@testing-library/react';
import { FormProvider, type UseFormReturn, useForm } from 'react-hook-form';
import { getAddress } from 'viem';
import type { IProposalActionData } from '@/modules/governance/components/createProposalForm';
import { generateProposalAction } from '@/modules/governance/testUtils';
import { ReactQueryWrapper } from '@/shared/testUtils';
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
            <ReactQueryWrapper>
                <FormProvider {...methods}>
                    <Component action={action} chainId={1} index={index} />
                </FormProvider>
            </ReactQueryWrapper>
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
