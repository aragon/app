import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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

    it('reports an owner that is not set as mandatory and one that cannot be resolved as invalid', async () => {
        const getForm = renderAction();

        await act(async () => {
            await getForm().trigger('actions.[0].owner');
        });

        expect(
            getForm().getFieldState('actions.[0].owner').error?.message,
        ).toEqual('app.shared.formField.error.required');

        await userEvent.type(screen.getAllByRole('textbox')[0], 'vitalki.eth');
        await act(async () => {
            await getForm().trigger('actions.[0].owner');
        });

        expect(
            getForm().getFieldState('actions.[0].owner').error?.message,
        ).toEqual('app.actions.safe.safeNewOwnerField.error.INVALID_ADDRESS');
    });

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
});
