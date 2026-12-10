import { act, screen } from '@testing-library/react';
import * as createProposalForm from '@/modules/governance/components/createProposalForm';
import { generateSafeInfo } from '@/plugins/safeMultisigPlugin/testUtils/generators/safeInfo';
import * as safeService from '@/shared/api/safeService';
import {
    generateReactQueryResultError,
    generateReactQueryResultLoading,
    generateReactQueryResultSuccess,
} from '@/shared/testUtils';
import {
    buildSafeOwnerFormAction,
    renderSafeOwnerActionCreate,
    safeOwnerActionTestAddresses,
} from '../../testUtils';
import { SafeActionType } from '../../types/enum/safeActionType';
import { SafeAddOwnerActionCreate } from './safeAddOwnerActionCreate';

describe('<SafeAddOwnerActionCreate /> component', () => {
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

    const renderAction = (
        fields: Record<string, unknown> = {},
        precedingActions: Record<string, unknown>[] = [],
    ) =>
        renderSafeOwnerActionCreate({
            Component: SafeAddOwnerActionCreate,
            actions: [
                ...precedingActions,
                buildSafeOwnerFormAction(SafeActionType.ADD_OWNER, {}, fields),
            ],
            index: precedingActions.length,
        });

    const validateOwner = async (getForm: ReturnType<typeof renderAction>) => {
        const fieldName = `actions.[${(getForm().getValues('actions').length - 1).toString()}].owner`;

        await act(async () => {
            await getForm().trigger(fieldName);
        });

        return getForm().getFieldState(fieldName).error?.message;
    };

    it('shows a loading status while the Safe owners load', () => {
        useSafeInfoSpy.mockReturnValue(
            generateReactQueryResultLoading() as ReturnType<
                typeof safeService.useSafeInfo
            >,
        );
        renderAction();

        expect(
            screen.getByText('app.actions.safe.safeOwnersStatus.loading'),
        ).toBeInTheDocument();
    });

    it('shows an error status when the Safe owners cannot be read', () => {
        useSafeInfoSpy.mockReturnValue(
            generateReactQueryResultError({ error: new Error() }),
        );
        renderAction();

        expect(
            screen.getByText('app.actions.safe.safeOwnersStatus.error'),
        ).toBeInTheDocument();
    });

    it('renders the new owner input and the threshold out of the owners after the action, set to the current threshold', () => {
        const getForm = renderAction();

        expect(
            screen.getByText('app.actions.safe.safeAddOwnerActionCreate.owner'),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                'app.actions.safe.safeThresholdField.total (total=3)',
            ),
        ).toBeInTheDocument();
        expect(getForm().getValues('actions.[0].threshold')).toEqual(2);
    });

    it('registers the function preparing the action', () => {
        renderAction();

        expect(addPrepareAction).toHaveBeenCalledWith(
            SafeActionType.ADD_OWNER,
            expect.any(Function),
        );
    });

    it('keeps the parameters of the action in step with its fields', () => {
        const getForm = renderAction({
            owner: { address: ownerD },
            threshold: 3,
        });

        expect(getForm().getValues('actions.[0].inputData.parameters')).toEqual(
            [
                { name: 'owner', type: 'address', value: ownerD },
                { name: '_threshold', type: 'uint256', value: '3' },
            ],
        );
    });

    it('sets the default threshold in the parameters of the action', () => {
        const getForm = renderAction({ owner: { address: ownerD } });

        expect(
            getForm().getValues('actions.[0].inputData.parameters.1.value'),
        ).toEqual('2');
    });

    it('accepts an address that is not an owner yet', async () => {
        const getForm = renderAction({ owner: { address: ownerD } });

        expect(await validateOwner(getForm)).toBeUndefined();
    });

    it('rejects an address that is already an owner', async () => {
        const getForm = renderAction({ owner: { address: ownerA } });

        expect(await validateOwner(getForm)).toEqual(
            'app.actions.safe.safeNewOwnerField.error.ALREADY_OWNER',
        );
    });

    it('rejects an owner added by an earlier action', async () => {
        const getForm = renderAction({ owner: { address: ownerD } }, [
            buildSafeOwnerFormAction(SafeActionType.ADD_OWNER, {
                owner: ownerD,
                _threshold: '2',
            }),
        ]);

        expect(await validateOwner(getForm)).toEqual(
            'app.actions.safe.safeNewOwnerField.error.ALREADY_OWNER',
        );
    });

    it('rejects the Safe itself', async () => {
        const getForm = renderAction({ owner: { address: safeAddress } });

        expect(await validateOwner(getForm)).toEqual(
            'app.actions.safe.safeNewOwnerField.error.RESERVED_ADDRESS',
        );
    });
});
