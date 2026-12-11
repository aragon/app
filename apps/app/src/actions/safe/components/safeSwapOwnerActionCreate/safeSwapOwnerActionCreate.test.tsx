import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as createProposalForm from '@/modules/governance/components/createProposalForm';
import { generateSafeInfo } from '@/plugins/safeMultisigPlugin/testUtils/generators/safeInfo';
import * as safeService from '@/shared/api/safeService';
import { generateReactQueryResultSuccess } from '@/shared/testUtils';
import { SafeActionDialogId } from '../../constants/safeActionDialogId';
import {
    buildSafeOwnerFormAction,
    renderSafeOwnerActionCreate,
    safeOwnerActionDialogContext,
    safeOwnerActionTestAddresses,
    selectSafeOwner,
} from '../../testUtils';
import { SafeActionType } from '../../types/enum/safeActionType';
import { SafeSwapOwnerActionCreate } from './safeSwapOwnerActionCreate';

describe('<SafeSwapOwnerActionCreate /> component', () => {
    const useSafeInfoSpy = jest.spyOn(safeService, 'useSafeInfo');
    const useCreateProposalFormContextSpy = jest.spyOn(
        createProposalForm,
        'useCreateProposalFormContext',
    );

    const { safeAddress, ownerA, ownerB, ownerD } =
        safeOwnerActionTestAddresses;
    const addPrepareAction = jest.fn();

    beforeEach(() => {
        useSafeInfoSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateSafeInfo({
                    address: safeAddress,
                    owners: [ownerA, ownerB],
                    threshold: 2,
                }),
            }),
        );
        useCreateProposalFormContextSpy.mockReturnValue({
            addPrepareAction,
        } as unknown as ReturnType<
            typeof createProposalForm.useCreateProposalFormContext
        >);
    });

    afterEach(() => {
        useSafeInfoSpy.mockReset();
        useCreateProposalFormContextSpy.mockReset();
        addPrepareAction.mockReset();
    });

    const renderAction = (fields: Record<string, unknown> = {}) =>
        renderSafeOwnerActionCreate({
            Component: SafeSwapOwnerActionCreate,
            actions: [
                buildSafeOwnerFormAction(SafeActionType.SWAP_OWNER, {}, fields),
            ],
            index: 0,
        });

    const getError = async (
        getForm: ReturnType<typeof renderAction>,
        field: string,
    ) => {
        const fieldName = `actions.[0].${field}`;

        await act(async () => {
            await getForm().trigger(fieldName);
        });

        return getForm().getFieldState(fieldName).error?.message;
    };

    it('offers the owners to replace in a dialog and renders the new owner input, without a threshold', async () => {
        renderAction();

        await userEvent.click(
            screen.getByRole('button', {
                name: 'app.actions.safe.safeOwnerSelectField.select',
            }),
        );
        expect(safeOwnerActionDialogContext.open).toHaveBeenCalledWith(
            SafeActionDialogId.SELECT_OWNER,
            expect.objectContaining({
                params: expect.objectContaining({ owners: [ownerA, ownerB] }),
            }),
        );
        expect(
            screen.getByText(
                'app.actions.safe.safeSwapOwnerActionCreate.newOwner',
            ),
        ).toBeInTheDocument();
        expect(
            screen.queryByText(/app.actions.safe.safeThresholdField.total/),
        ).not.toBeInTheDocument();
    });

    it('registers the function preparing the action', () => {
        renderAction();

        expect(addPrepareAction).toHaveBeenCalledWith(
            SafeActionType.SWAP_OWNER,
            expect.any(Function),
        );
    });

    it('sets the replaced owner, the owner before it and the new owner in the parameters of the action', async () => {
        const getForm = renderAction({ newOwner: { address: ownerD } });

        await selectSafeOwner(ownerB);

        expect(getForm().getValues('actions.[0].inputData.parameters')).toEqual(
            [
                { name: 'prevOwner', type: 'address', value: ownerA },
                { name: 'oldOwner', type: 'address', value: ownerB },
                { name: 'newOwner', type: 'address', value: ownerD },
            ],
        );
    });

    it('accepts a new owner that is not an owner yet', async () => {
        const getForm = renderAction({ newOwner: { address: ownerD } });

        expect(await getError(getForm, 'newOwner')).toBeUndefined();
    });

    it('rejects a new owner that is already an owner', async () => {
        const getForm = renderAction({ newOwner: { address: ownerB } });

        expect(await getError(getForm, 'newOwner')).toEqual(
            'app.actions.safe.safeNewOwnerField.error.ALREADY_OWNER',
        );
    });

    it('requires an owner to replace', async () => {
        const getForm = renderAction();

        expect(await getError(getForm, 'oldOwner')).toBeDefined();
    });
});
