import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as daoService from '@/shared/api/daoService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { DialogProvider } from '@/shared/components/dialogProvider';
import {
    generateDao,
    generateDialogContext,
    generateReactQueryResultSuccess,
} from '@/shared/testUtils';
import { GovernanceDialogId } from '../../../constants/governanceDialogId';
import type { IWalletConnectActionDialogParams } from '../../../dialogs/walletConnectActionDialog';
import { generateProposalAction } from '../../../testUtils';
import { ImportedContractAbisProvider } from '../../importedContractAbisProvider';
import type { IActionComposerProps } from './actionComposer';
import { ActionComposer } from './actionComposer';

describe('ActionComposer', () => {
    const useDaoSpy = jest.spyOn(daoService, 'useDao');

    beforeEach(() => {
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: generateDao() }),
        );
    });

    afterEach(() => {
        useDaoSpy.mockReset();
    });

    const createTestComponent = (props?: Partial<IActionComposerProps>) => {
        const completeProps: IActionComposerProps = {
            daoId: 'dao-1',
            onAddAction: jest.fn(),
            ...props,
        };

        return (
            <GukModulesProvider>
                <DialogProvider>
                    <ImportedContractAbisProvider>
                        <ActionComposer {...completeProps} />
                    </ImportedContractAbisProvider>
                </DialogProvider>
            </GukModulesProvider>
        );
    };

    it('renders WalletConnect button by default', () => {
        render(createTestComponent());
        expect(
            screen.getByRole('button', { name: /walletConnect/i }),
        ).toBeInTheDocument();
    });

    // WalletConnect requests become actions of the list being built, which shows their addresses in full: they never
    // go to the wallet on their own.
    it('adds the actions of WalletConnect requests to the actions being built', async () => {
        const open = jest.fn();
        const useDialogContextSpy = jest
            .spyOn(dialogProvider, 'useDialogContext')
            .mockReturnValue(generateDialogContext({ open }));
        const onAddAction = jest.fn();
        const action = generateProposalAction();
        render(createTestComponent({ onAddAction }));

        await userEvent.click(
            screen.getByRole('button', { name: /walletConnect/i }),
        );
        const [dialogId, { params }] = open.mock.calls[0] as [
            string,
            { params: IWalletConnectActionDialogParams },
        ];
        params.onAddActionsClick([action]);

        expect(dialogId).toEqual(GovernanceDialogId.WALLET_CONNECT_ACTION);
        expect(onAddAction).toHaveBeenCalledWith([
            { ...action, daoId: 'dao-1', meta: undefined },
        ]);

        useDialogContextSpy.mockRestore();
    });

    it('does not render WalletConnect button when hideWalletConnect is true', () => {
        render(createTestComponent({ hideWalletConnect: true }));
        expect(
            screen.queryByRole('button', { name: /walletConnect/i }),
        ).not.toBeInTheDocument();
    });

    it('leaves the authorized-actions switch off when no allowlist restricts the actions', () => {
        render(createTestComponent());

        expect(screen.getByRole('switch')).not.toBeChecked();
    });

    it('turns the authorized-actions switch on when an allowlist is given', () => {
        render(createTestComponent({ allowedActions: [] }));

        expect(screen.getByRole('switch')).toBeChecked();
    });

    // The switch also gates the import and WalletConnect buttons, so defaulting it on where the
    // caller cannot afford that takes both away.
    it('honours an overridden initial switch state and keeps the import buttons reachable', () => {
        render(
            createTestComponent({
                allowedActions: [],
                initialOnlyShowAuthorizedActions: false,
            }),
        );

        expect(screen.getByRole('switch')).not.toBeChecked();
        expect(
            screen.getByRole('button', {
                name: 'app.governance.createProposalForm.actionsImportExport.importButton',
            }),
        ).toBeInTheDocument();
        expect(
            screen.getByRole('button', { name: /walletConnect/i }),
        ).toBeInTheDocument();
    });

    it('hides the import and WalletConnect buttons while the switch is on', () => {
        render(createTestComponent({ allowedActions: [] }));

        expect(
            screen.queryByRole('button', {
                name: 'app.governance.createProposalForm.actionsImportExport.importButton',
            }),
        ).not.toBeInTheDocument();
        expect(
            screen.queryByRole('button', { name: /walletConnect/i }),
        ).not.toBeInTheDocument();
    });

    it('allows spaces while typing in the action search input', async () => {
        const user = userEvent.setup();
        render(createTestComponent());

        await user.click(
            screen.getByRole('button', {
                name: 'app.governance.actionComposer.addAction.default',
            }),
        );

        const input = screen.getByRole('combobox');
        await user.type(input, 'Set metadata');

        expect(input).toHaveValue('Set metadata');
    });
});
