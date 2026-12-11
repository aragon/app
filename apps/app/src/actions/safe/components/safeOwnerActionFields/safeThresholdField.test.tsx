import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { getAddress } from 'viem';
import * as createProposalForm from '@/modules/governance/components/createProposalForm';
import { generateSafeInfo } from '@/plugins/safeMultisigPlugin/testUtils/generators/safeInfo';
import * as safeService from '@/shared/api/safeService';
import { generateReactQueryResultSuccess } from '@/shared/testUtils';
import {
    buildSafeOwnerFormAction,
    renderSafeOwnerActionList,
    safeOwnerActionTestAddresses,
} from '../../testUtils';
import { SafeActionType } from '../../types/enum/safeActionType';
import { SafeAddOwnerActionCreate } from '../safeAddOwnerActionCreate';
import { SafeRemoveOwnerActionCreate } from '../safeRemoveOwnerActionCreate';

describe('<SafeThresholdField /> component', () => {
    const useSafeInfoSpy = jest.spyOn(safeService, 'useSafeInfo');
    const useCreateProposalFormContextSpy = jest.spyOn(
        createProposalForm,
        'useCreateProposalFormContext',
    );

    const { safeAddress, ownerA, ownerB, ownerD } =
        safeOwnerActionTestAddresses;
    const ownerC = getAddress('0x000000000000000000000000000000000000000c');
    const ownerX = getAddress('0x00000000000000000000000000000000000000ee');

    const components = {
        [SafeActionType.ADD_OWNER]: SafeAddOwnerActionCreate,
        [SafeActionType.REMOVE_OWNER]: SafeRemoveOwnerActionCreate,
    };

    const mockOwners = (owners: string[], threshold: number) =>
        useSafeInfoSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateSafeInfo({
                    address: safeAddress,
                    owners,
                    threshold,
                }),
            }),
        );

    const addOwnerAction = (threshold?: number) =>
        buildSafeOwnerFormAction(
            SafeActionType.ADD_OWNER,
            {},
            { fieldId: 'add', owner: { address: ownerX }, threshold },
        );

    const removeOwnerAction = (owner: string, threshold?: number) =>
        buildSafeOwnerFormAction(
            SafeActionType.REMOVE_OWNER,
            {},
            { fieldId: 'remove', owner, threshold },
        );

    beforeEach(() => {
        useCreateProposalFormContextSpy.mockReturnValue({
            addPrepareAction: jest.fn(),
        } as unknown as ReturnType<
            typeof createProposalForm.useCreateProposalFormContext
        >);
    });

    afterEach(() => {
        useSafeInfoSpy.mockReset();
        useCreateProposalFormContextSpy.mockReset();
    });

    it('does not step the threshold above the owners the action leaves', async () => {
        mockOwners([ownerA, ownerB, ownerD], 3);
        const { getForm } = renderSafeOwnerActionList({
            actions: [addOwnerAction(3)],
            components,
        });

        const thresholdInput = screen.getAllByRole('textbox').at(-1);
        await userEvent.type(
            thresholdInput as HTMLElement,
            '{ArrowUp}{ArrowUp}{ArrowUp}',
        );

        expect(getForm().getValues('actions.0.threshold')).toEqual(4);
    });

    it('keeps a threshold the user set when an action is moved, and reports it out of range', async () => {
        mockOwners([ownerA, ownerB, ownerD], 3);
        const { getForm, getFieldArray } = renderSafeOwnerActionList({
            actions: [addOwnerAction(4), removeOwnerAction(ownerA, 3)],
            components,
        });

        act(() => getFieldArray().swap(0, 1));

        expect(getForm().getValues('actions.0.threshold')).toEqual(3);
        expect(getForm().getValues('actions.1.threshold')).toEqual(4);
        await waitFor(() =>
            expect(
                getForm().getFieldState('actions.[0].threshold').error?.type,
            ).toEqual('max'),
        );

        act(() => getFieldArray().swap(0, 1));

        expect(getForm().getValues('actions.0.threshold')).toEqual(4);
        expect(getForm().getValues('actions.1.threshold')).toEqual(3);
        await waitFor(() =>
            expect(
                getForm().getFieldState('actions.[1].threshold').error,
            ).toBeUndefined(),
        );
    });

    it('follows the suggested threshold when an earlier action it came from is removed', async () => {
        mockOwners([ownerA, ownerB, ownerC, ownerD], 2);
        const { getForm, getFieldArray } = renderSafeOwnerActionList({
            actions: [addOwnerAction(3)],
            components,
        });

        act(() => getFieldArray().append(removeOwnerAction(ownerC)));
        await waitFor(() =>
            expect(getForm().getValues('actions.1.threshold')).toEqual(3),
        );

        act(() => getFieldArray().remove(0));

        await waitFor(() =>
            expect(getForm().getValues('actions.0.threshold')).toEqual(2),
        );
        expect(
            getForm().getValues('actions.0.inputData.parameters.2.value'),
        ).toEqual('2');
    });

    it('keeps a threshold the user changed when the suggestion changes', async () => {
        mockOwners([ownerA, ownerB, ownerC, ownerD], 2);
        const { getForm, getFieldArray } = renderSafeOwnerActionList({
            actions: [addOwnerAction(3)],
            components,
        });

        act(() => getFieldArray().append(removeOwnerAction(ownerC)));
        await waitFor(() =>
            expect(getForm().getValues('actions.1.threshold')).toEqual(3),
        );
        // The last input is the threshold of the removal.
        const removeThresholdInput = screen.getAllByRole('textbox').at(-1);
        await userEvent.type(
            removeThresholdInput as HTMLElement,
            '{ArrowDown}{ArrowDown}',
        );
        expect(getForm().getValues('actions.1.threshold')).toEqual(1);

        act(() => getFieldArray().remove(0));

        await waitFor(() =>
            expect(getForm().getValues('actions.0.threshold')).toEqual(1),
        );
    });

    it('tells whether the threshold makes decisions by majority', () => {
        mockOwners([ownerA, ownerB, ownerD], 3);
        renderSafeOwnerActionList({ actions: [addOwnerAction(3)], components });

        expect(
            screen.getByText(
                'app.actions.safe.safeThresholdField.alert.majority',
            ),
        ).toBeInTheDocument();
    });

    it('warns when the threshold could make decisions by a minority', () => {
        mockOwners([ownerA, ownerB, ownerD], 1);
        renderSafeOwnerActionList({ actions: [addOwnerAction(1)], components });

        expect(
            screen.getByText(
                'app.actions.safe.safeThresholdField.alert.minority',
            ),
        ).toBeInTheDocument();
    });
});
