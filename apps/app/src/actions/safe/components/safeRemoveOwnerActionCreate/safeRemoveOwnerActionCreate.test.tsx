import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { getAddress } from 'viem';
import * as createProposalForm from '@/modules/governance/components/createProposalForm';
import { generateSafeInfo } from '@/plugins/safeMultisigPlugin/testUtils/generators/safeInfo';
import * as safeService from '@/shared/api/safeService';
import { generateReactQueryResultSuccess } from '@/shared/testUtils';
import { SafeActionDialogId } from '../../constants/safeActionDialogId';
import {
    buildSafeOwnerFormAction,
    renderSafeOwnerActionCreate,
    renderSafeOwnerActionList,
    safeOwnerActionDialogContext,
    safeOwnerActionTestAddresses,
    selectSafeOwner,
} from '../../testUtils';
import { SafeActionType } from '../../types/enum/safeActionType';
import { SafeAddOwnerActionCreate } from '../safeAddOwnerActionCreate';
import { SafeSwapOwnerActionCreate } from '../safeSwapOwnerActionCreate';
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

    it('offers the owners the action starts from in a dialog', async () => {
        renderAction({}, [
            buildSafeOwnerFormAction(SafeActionType.ADD_OWNER, {
                owner: ownerD,
                _threshold: '2',
            }),
        ]);

        await userEvent.click(
            screen.getByRole('button', {
                name: 'app.actions.safe.safeOwnerSelectField.select',
            }),
        );

        expect(safeOwnerActionDialogContext.open).toHaveBeenCalledWith(
            SafeActionDialogId.SELECT_OWNER,
            expect.objectContaining({
                stack: true,
                params: expect.objectContaining({
                    owners: expect.arrayContaining([ownerA, ownerB, ownerD]),
                }),
            }),
        );
    });

    it('renders the threshold out of the owners left, capped at that number', () => {
        const getForm = renderAction();

        expect(
            screen.getByText(
                'app.actions.safe.safeThresholdField.totalSingle (total=1)',
            ),
        ).toBeInTheDocument();
        expect(getForm().getValues('actions.[0].threshold')).toEqual(1);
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

    describe('when the actions before it change', () => {
        const ownerX = getAddress('0x00000000000000000000000000000000000000ee');
        const components = {
            [SafeActionType.ADD_OWNER]: SafeAddOwnerActionCreate,
            [SafeActionType.REMOVE_OWNER]: SafeRemoveOwnerActionCreate,
            [SafeActionType.SWAP_OWNER]: SafeSwapOwnerActionCreate,
        };

        const swapAction = buildSafeOwnerFormAction(
            SafeActionType.SWAP_OWNER,
            {},
            {
                fieldId: 'swap',
                oldOwner: ownerA,
                newOwner: { address: ownerX },
            },
        );
        const removeAction = buildSafeOwnerFormAction(
            SafeActionType.REMOVE_OWNER,
            {},
            { fieldId: 'remove', owner: ownerX, threshold: 1 },
        );

        it('reports a picked owner that is no longer one once the action is moved, and clears it when moved back', async () => {
            const { getForm, getFieldArray } = renderSafeOwnerActionList({
                actions: [swapAction, removeAction],
                components,
            });

            act(() => getFieldArray().swap(0, 1));

            await waitFor(() =>
                expect(
                    getForm().getFieldState('actions.[0].owner').error?.message,
                ).toEqual(
                    'app.actions.safe.safeOwnerSelectField.error.notOwner',
                ),
            );

            act(() => getFieldArray().swap(0, 1));

            await waitFor(() =>
                expect(
                    getForm().getFieldState('actions.[1].owner').error,
                ).toBeUndefined(),
            );
        });

        it('clears the error of a picked owner once the owner added before it is typed back', async () => {
            const ownerY = getAddress(
                '0x00000000000000000000000000000000000000dd',
            );
            const addAction = buildSafeOwnerFormAction(
                SafeActionType.ADD_OWNER,
                {},
                {
                    fieldId: 'add',
                    owner: { address: ownerX },
                    threshold: 2,
                },
            );
            const { getForm } = renderSafeOwnerActionList({
                actions: [addAction, removeAction],
                components,
            });
            await screen.findAllByRole('textbox');

            act(() =>
                getForm().setValue('actions.[0].owner', { address: ownerY }),
            );

            await waitFor(() =>
                expect(
                    getForm().getFieldState('actions.[1].owner').error?.message,
                ).toEqual(
                    'app.actions.safe.safeOwnerSelectField.error.notOwner',
                ),
            );

            act(() =>
                getForm().setValue('actions.[0].owner', { address: ownerX }),
            );

            await waitFor(() =>
                expect(
                    getForm().getFieldState('actions.[1].owner').error,
                ).toBeUndefined(),
            );
        });

        it('clears the error of a picked owner once the action before it is fixed', async () => {
            const addAction = buildSafeOwnerFormAction(
                SafeActionType.ADD_OWNER,
                {},
                {
                    fieldId: 'add',
                    owner: { address: ownerX },
                    threshold: 2,
                },
            );
            const { getForm } = renderSafeOwnerActionList({
                actions: [addAction, removeAction],
                components,
            });
            await screen.findAllByRole('textbox');

            // The Safe rejects the first action: the second one cannot know its owners.
            act(() =>
                getForm().setValue('actions.[0].owner', { address: ownerA }),
            );
            await screen.findByText(
                'app.actions.safe.safeOwnersStatus.invalidAction (number=1)',
            );

            act(() =>
                getForm().setValue('actions.[0].owner', { address: ownerX }),
            );

            await screen.findAllByRole('textbox');
            await waitFor(() =>
                expect(
                    getForm().getFieldState('actions.[1].owner').error,
                ).toBeUndefined(),
            );
        });

        it('clears the error of a picked owner that is no longer one when another owner is picked', async () => {
            const { getForm, getFieldArray } = renderSafeOwnerActionList({
                actions: [swapAction, removeAction],
                components,
            });

            act(() => getFieldArray().swap(0, 1));
            await waitFor(() =>
                expect(
                    getForm().getFieldState('actions.[0].owner').error?.message,
                ).toEqual(
                    'app.actions.safe.safeOwnerSelectField.error.notOwner',
                ),
            );

            await selectSafeOwner(ownerB);

            await waitFor(() =>
                expect(
                    getForm().getFieldState('actions.[0].owner').error,
                ).toBeUndefined(),
            );
        });

        it('shows which action to fix first instead of its fields while an action before it cannot run', async () => {
            // Adding an existing owner: the owners after it cannot be known.
            const addExistingOwnerAction = buildSafeOwnerFormAction(
                SafeActionType.ADD_OWNER,
                {},
                { fieldId: 'add', owner: { address: ownerA }, threshold: 2 },
            );
            renderSafeOwnerActionList({
                actions: [
                    addExistingOwnerAction,
                    { ...removeAction, owner: ownerB },
                ],
                components,
            });

            expect(
                await screen.findByText(
                    'app.actions.safe.safeOwnersStatus.invalidAction (number=1)',
                ),
            ).toBeInTheDocument();
            expect(
                screen.queryByRole('button', {
                    name: 'app.actions.safe.safeOwnerSelectField.select',
                }),
            ).not.toBeInTheDocument();
        });
    });
});
