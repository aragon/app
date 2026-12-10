import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as createProposalForm from '@/modules/governance/components/createProposalForm';
import { generateSafeInfo } from '@/plugins/safeMultisigPlugin/testUtils/generators/safeInfo';
import * as safeService from '@/shared/api/safeService';
import { generateReactQueryResultSuccess } from '@/shared/testUtils';
import { safeOwnerListSentinel } from '../../constants/safeOwnerListSentinel';
import {
    buildSafeOwnerFormAction,
    renderSafeOwnerActionCreate,
    safeOwnerActionTestAddresses,
} from '../../testUtils';
import { SafeActionType } from '../../types/enum/safeActionType';
import { SafeRemoveOwnerActionCreate } from './safeRemoveOwnerActionCreate';

describe('<SafeRemoveOwnerActionCreate /> component', () => {
    const useSafeInfoSpy = jest.spyOn(safeService, 'useSafeInfo');
    const useCreateProposalFormContextSpy = jest.spyOn(
        createProposalForm,
        'useCreateProposalFormContext',
    );

    const { safeAddress, ownerA, ownerB, ownerD } =
        safeOwnerActionTestAddresses;
    const addPrepareAction = jest.fn();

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

    beforeEach(() => {
        mockOwners([ownerA, ownerB], 2);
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

    const renderAction = (
        fields: Record<string, unknown> = {},
        precedingActions: Record<string, unknown>[] = [],
    ) =>
        renderSafeOwnerActionCreate({
            Component: SafeRemoveOwnerActionCreate,
            actions: [
                ...precedingActions,
                buildSafeOwnerFormAction(
                    SafeActionType.REMOVE_OWNER,
                    {},
                    fields,
                ),
            ],
            index: precedingActions.length,
        });

    it('offers the owners the action starts from', () => {
        renderAction({}, [
            buildSafeOwnerFormAction(SafeActionType.ADD_OWNER, {
                owner: ownerD,
                _threshold: '2',
            }),
        ]);

        expect(screen.getAllByRole('radio')).toHaveLength(3);
    });

    it('renders the threshold out of the owners left, capped at that number', () => {
        const getForm = renderAction();

        expect(
            screen.getByText(
                'app.actions.safe.safeThresholdField.total (total=1)',
            ),
        ).toBeInTheDocument();
        expect(getForm().getValues('actions.[0].threshold')).toEqual(1);
    });

    it('registers the function preparing the action', () => {
        renderAction();

        expect(addPrepareAction).toHaveBeenCalledWith(
            SafeActionType.REMOVE_OWNER,
            expect.any(Function),
        );
    });

    it('sets the picked owner and the owner before it in the parameters of the action', async () => {
        const getForm = renderAction();

        await userEvent.click(screen.getAllByRole('radio')[1]);

        expect(getForm().getValues('actions.[0].owner')).toEqual(ownerB);
        expect(getForm().getValues('actions.[0].inputData.parameters')).toEqual(
            [
                { name: 'prevOwner', type: 'address', value: ownerA },
                { name: 'owner', type: 'address', value: ownerB },
                { name: '_threshold', type: 'uint256', value: '1' },
            ],
        );
    });

    it('sets the list sentinel as previous owner of the first owner', async () => {
        const getForm = renderAction();

        await userEvent.click(screen.getAllByRole('radio')[0]);

        expect(
            getForm().getValues('actions.[0].inputData.parameters.0.value'),
        ).toEqual(safeOwnerListSentinel);
    });

    it('requires an owner to be picked', async () => {
        const getForm = renderAction();

        await act(async () => {
            await getForm().trigger('actions.[0].owner');
        });

        expect(
            getForm().getFieldState('actions.[0].owner').error,
        ).toBeDefined();
    });

    it('does not allow removing the last owner of the Safe', async () => {
        mockOwners([ownerA], 1);
        const getForm = renderAction({ owner: ownerA });

        await act(async () => {
            await getForm().trigger('actions.[0].owner');
        });

        expect(
            getForm().getFieldState('actions.[0].owner').error?.message,
        ).toEqual('app.actions.safe.safeOwnerSelectField.error.lastOwner');
        expect(
            screen.queryByText(/app.actions.safe.safeThresholdField.total/),
        ).not.toBeInTheDocument();
    });
});
