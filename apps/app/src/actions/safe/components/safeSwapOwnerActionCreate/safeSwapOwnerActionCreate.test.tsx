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
} from '../../testUtils';
import { SafeActionType } from '../../types/enum/safeActionType';
import { SafeSwapOwnerActionCreate } from './safeSwapOwnerActionCreate';

describe('<SafeSwapOwnerActionCreate /> component', () => {
    const useSafeInfoSpy = jest.spyOn(safeService, 'useSafeInfo');
    const useCreateProposalFormContextSpy = jest.spyOn(
        createProposalForm,
        'useCreateProposalFormContext',
    );

    const { safeAddress, ownerA, ownerB } = safeOwnerActionTestAddresses;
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

    it('requires an owner to replace', async () => {
        const getForm = renderAction();

        expect(await getError(getForm, 'oldOwner')).toBeDefined();
    });
});
