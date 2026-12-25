import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { SafeActionType } from '@/actions/safe/types/enum/safeActionType';
import * as proposalActionsEditor from '@/modules/governance/components/proposalActionsEditor';
import * as useProposalActionsEditor from '@/modules/governance/hooks/useProposalActionsEditor';
import * as useProposalActionsPreset from '@/modules/governance/hooks/useProposalActionsPreset';
import * as useSimulateActions from '@/modules/governance/hooks/useSimulateActions';
import { generateProposalAction } from '@/modules/governance/testUtils';
import { Network } from '@/shared/api/daoService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { WizardPage } from '@/shared/components/wizards/wizardPage';
import { FormWrapper, generateDialogContext } from '@/shared/testUtils';
import { plausibleAnalyticsUtils } from '@/shared/utils/plausibleAnalyticsUtils';
import { SafeDialogId } from '../../constants/safeDialogId';
import * as safeOwnerGuard from '../../hooks/useSafeOwnerGuard';
import {
    type ISafeCreateTransactionWizardProps,
    SafeCreateTransactionWizard,
} from './safeCreateTransactionWizard';
import { safeCreateTransactionWizardId } from './safeCreateTransactionWizardDefinitions';

describe('<SafeCreateTransactionWizard /> component', () => {
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    const proposalActionsEditorSpy = jest.spyOn(
        proposalActionsEditor,
        'ProposalActionsEditor',
    );
    const containerSpy = jest.spyOn(WizardPage, 'Container');
    const stepSpy = jest.spyOn(WizardPage, 'Step');
    const trackSpy = jest.spyOn(plausibleAnalyticsUtils, 'track');
    const useSimulateActionsSpy = jest.spyOn(
        useSimulateActions,
        'useSimulateActions',
    );
    const useProposalActionsPresetSpy = jest.spyOn(
        useProposalActionsPreset,
        'useProposalActionsPreset',
    );
    const useProposalActionsEditorSpy = jest.spyOn(
        useProposalActionsEditor,
        'useProposalActionsEditor',
    );
    const useSafeOwnerGuardSpy = jest.spyOn(
        safeOwnerGuard,
        'useSafeOwnerGuard',
    );
    const checkOwner = jest.fn();
    const handleDownloadActions = jest.fn();
    const handleRemoveAllActions = jest.fn();

    // The one instance of the actions, shared by the editor and the footer.
    const mockEditor = (actionCount: number) => {
        const editor = {
            actionsMerged: new Array(actionCount).fill(
                generateProposalAction(),
            ),
            handleDownloadActions,
            handleRemoveAllActions,
            isPinning: false,
            hasPinErrors: false,
        };
        useProposalActionsEditorSpy.mockReturnValue(
            editor as unknown as ReturnType<
                typeof useProposalActionsEditor.useProposalActionsEditor
            >,
        );
        return editor;
    };

    const safeAddress = '0x0000000000000000000000000000000000000001';
    const network = Network.ETHEREUM_SEPOLIA;
    const actions = [generateProposalAction()];
    const safePrivateProps = {
        targetNetwork: network,
        targetAddress: safeAddress,
    };

    const openMock = jest.fn();

    /**
     * The wizard container submits whatever actions the form holds, so the test stands in for it with a form that
     * submits the given ones.
     */
    const mockContainer = (submittedActions = actions) =>
        containerSpy.mockImplementation((props) => (
            <form
                onSubmit={(event) => {
                    event.preventDefault();
                    props.onSubmit?.({ actions: submittedActions });
                }}
            >
                {props.children}
                <button type="submit">{props.submitLabel}</button>
            </form>
        ));

    beforeEach(() => {
        useDialogContextSpy.mockReturnValue(
            generateDialogContext({ open: openMock }),
        );
        proposalActionsEditorSpy.mockReturnValue(<div>actions editor</div>);
        stepSpy.mockImplementation((props) => (
            <div>
                {props.children}
                {props.footerTools}
            </div>
        ));
        trackSpy.mockImplementation(() => undefined);
        useSimulateActionsSpy.mockReturnValue(undefined);
        useSafeOwnerGuardSpy.mockReturnValue({ check: checkOwner });
        checkOwner.mockImplementation(({ onSuccess }) => onSuccess());
        mockEditor(0);
        useProposalActionsPresetSpy.mockReturnValue([]);
        mockContainer();
    });

    afterEach(() => {
        useDialogContextSpy.mockReset();
        proposalActionsEditorSpy.mockReset();
        containerSpy.mockReset();
        stepSpy.mockReset();
        trackSpy.mockReset();
        useSimulateActionsSpy.mockReset();
        useProposalActionsEditorSpy.mockReset();
        handleDownloadActions.mockReset();
        handleRemoveAllActions.mockReset();
        useProposalActionsPresetSpy.mockReset();
        useSafeOwnerGuardSpy.mockReset();
        checkOwner.mockReset();
        openMock.mockReset();
    });

    const createTestComponent = (
        props?: Partial<ISafeCreateTransactionWizardProps>,
        formActions: unknown[] = [],
    ) => {
        const completeProps: ISafeCreateTransactionWizardProps = {
            network,
            safeAddress,
            ...props,
        };

        return (
            <FormWrapper defaultValues={{ actions: formActions }}>
                <SafeCreateTransactionWizard {...completeProps} />
            </FormWrapper>
        );
    };

    it('composes the actions for the network of the Safe, outside any DAO, with the Safe as the account running them', () => {
        render(createTestComponent());

        expect(screen.getByText('actions editor')).toBeInTheDocument();
        expect(proposalActionsEditorSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                network,
                accountAddress: safeAddress,
                showMoreMenu: false,
            }),
            undefined,
        );
    });

    it('offers the actions of the Safe itself', () => {
        render(createTestComponent());

        const { accountActions } = proposalActionsEditorSpy.mock.calls[0][0];
        expect(accountActions?.groups).toEqual([
            expect.objectContaining({ id: safeAddress, address: safeAddress }),
        ]);
        expect(
            accountActions?.items.map(({ defaultValue }) => defaultValue?.type),
        ).toEqual([
            SafeActionType.ADD_OWNER,
            SafeActionType.REMOVE_OWNER,
            SafeActionType.SWAP_OWNER,
        ]);
    });

    it('offers no next step until there is an action', () => {
        render(createTestComponent());

        expect(stepSpy).toHaveBeenLastCalledWith(
            expect.objectContaining({ disableNext: true }),
            undefined,
        );
    });

    // Footer: [More] [Simulate transaction] [Create transaction], Create being the plain submit of the step.
    it('offers More, Simulate transaction and Create transaction in the footer', async () => {
        const simulate = jest.fn();
        useSimulateActionsSpy.mockReturnValue(simulate);
        mockEditor(1);
        render(createTestComponent(undefined, actions));

        expect(useSimulateActionsSpy).toHaveBeenLastCalledWith({
            network,
            target: { type: 'safe', safeAddress },
            formId: safeCreateTransactionWizardId,
            onSimulated: expect.any(Function),
        });
        expect(
            screen.getByRole('button', {
                name: 'app.safe.safeCreateTransactionWizard.submitLabel',
            }),
        ).toBeInTheDocument();

        await userEvent.click(
            screen.getByRole('button', {
                name: 'app.safe.safeCreateTransactionWizard.simulate',
            }),
        );
        expect(simulate).toHaveBeenCalled();
    });

    it('downloads and removes all the actions from the More menu', async () => {
        mockEditor(1);
        render(createTestComponent(undefined, actions));

        const openMore = () =>
            userEvent.click(
                screen.getByRole('button', {
                    name: /app.governance.actionComposer.moreActions/,
                }),
            );
        await openMore();
        await userEvent.click(
            screen.getByRole('menuitem', {
                name: /app.governance.actionComposer.downloadAsJSON/,
            }),
        );
        await openMore();
        await userEvent.click(
            screen.getByRole('menuitem', {
                name: /app.governance.actionComposer.removeAllActions/,
            }),
        );

        expect(handleDownloadActions).toHaveBeenCalled();
        expect(handleRemoveAllActions).toHaveBeenCalled();
    });

    it('hides Simulate transaction where the network has no simulation, and More without actions', () => {
        render(createTestComponent());

        expect(
            screen.queryByRole('button', {
                name: 'app.safe.safeCreateTransactionWizard.simulate',
            }),
        ).not.toBeInTheDocument();
        expect(
            screen.queryByRole('button', {
                name: /app.governance.actionComposer.moreActions/,
            }),
        ).not.toBeInTheDocument();
    });

    it('enables the next step once there is an action', () => {
        render(createTestComponent(undefined, actions));

        expect(stepSpy).toHaveBeenLastCalledWith(
            expect.objectContaining({ disableNext: undefined }),
            undefined,
        );
    });

    it('opens the create dialog of the Safe with the composed actions', async () => {
        const onCreated = jest.fn();
        render(createTestComponent({ onCreated }));

        await userEvent.click(
            screen.getByRole('button', {
                name: 'app.safe.safeCreateTransactionWizard.submitLabel',
            }),
        );

        expect(openMock).toHaveBeenCalledWith(SafeDialogId.CREATE_TRANSACTION, {
            params: {
                network,
                safeAddress,
                actions,
                prepareActions: {},
                simulation: undefined,
                onCreated,
            },
        });
        expect(trackSpy).toHaveBeenCalledWith(
            'wizard_submit',
            { flow: 'safe_create_transaction', actionCount: actions.length },
            safePrivateProps,
        );
    });

    it('opens no create dialog for a wallet that is not an owner of the Safe', async () => {
        checkOwner.mockImplementation(() => undefined);
        render(createTestComponent());

        await userEvent.click(
            screen.getByRole('button', {
                name: 'app.safe.safeCreateTransactionWizard.submitLabel',
            }),
        );

        expect(useSafeOwnerGuardSpy).toHaveBeenCalledWith({
            network,
            safeAddress,
        });
        expect(checkOwner).toHaveBeenCalledWith(
            expect.objectContaining({ action: 'create' }),
        );
        expect(openMock).not.toHaveBeenCalled();
    });

    it('gives the wizard events the Safe as private props', () => {
        render(createTestComponent());

        expect(containerSpy).toHaveBeenLastCalledWith(
            expect.objectContaining({
                analytics: {
                    flow: 'safe_create_transaction',
                    privateProps: safePrivateProps,
                },
            }),
            undefined,
        );
    });

    it('opens with the actions of the preset the URL names, sent from the Safe', () => {
        const presetActions = [
            {
                ...generateProposalAction({ from: safeAddress }),
                meta: undefined,
            },
        ];
        useProposalActionsPresetSpy.mockReturnValue(presetActions);
        render(createTestComponent());

        expect(useProposalActionsPresetSpy).toHaveBeenCalledWith({
            accountAddress: safeAddress,
        });
        expect(containerSpy).toHaveBeenLastCalledWith(
            expect.objectContaining({
                defaultValues: { actions: presetActions },
            }),
            undefined,
        );
    });

    it('hands the latest simulation to the create dialog', async () => {
        render(createTestComponent(undefined, actions));
        const { onSimulated } = useSimulateActionsSpy.mock.lastCall![0];
        const first = {
            actions: [{ to: '0x1', data: '0x' as const, value: '0' }],
            status: 'failed' as const,
        };
        const latest = { ...first, status: 'success' as const };
        onSimulated?.(first);
        onSimulated?.(latest);

        await userEvent.click(
            screen.getByRole('button', {
                name: 'app.safe.safeCreateTransactionWizard.submitLabel',
            }),
        );

        expect(openMock).toHaveBeenCalledWith(SafeDialogId.CREATE_TRANSACTION, {
            params: expect.objectContaining({ simulation: latest }),
        });
    });
});
