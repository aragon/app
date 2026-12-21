import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useCallback, useMemo, useState } from 'react';
import * as executeSelectorsService from '@/modules/governance/api/executeSelectorsService';
import * as daoService from '@/shared/api/daoService';
import { pinJsonAction } from '@/shared/api/ipfsService/actions';
import * as DialogProvider from '@/shared/components/dialogProvider';
import { WizardPage } from '@/shared/components/wizards/wizardPage';
import * as useDaoPlugins from '@/shared/hooks/useDaoPlugins';
import {
    generateDao,
    generateDaoPlugin,
    generateDialogContext,
    generateFilterComponentPlugin,
    generateReactQueryResultSuccess,
    ReactQueryWrapper,
} from '@/shared/testUtils';
import { daoUtils } from '@/shared/utils/daoUtils';
import { monitoringUtils } from '@/shared/utils/monitoringUtils';
import { CreateProposalForm } from '../../components/createProposalForm';
import { ImportedContractAbisProvider } from '../../components/importedContractAbisProvider';
import type {
    PrepareProposalActionFunction,
    PrepareProposalActionMap,
} from '../../dialogs/publishProposalDialog';
import { proposalActionsImportExportUtils } from '../../utils/proposalActionsImportExportUtils';
import { CreateProposalPageClientSteps } from './createProposalPageClientSteps';
import {
    createProposalWizardId,
    createProposalWizardSteps,
} from './createProposalPageDefinitions';

// Only the server action: the client hook and the unwrap of its result are the real ones.
jest.mock('@/shared/api/ipfsService/actions', () => ({
    pinJsonAction: jest.fn(),
    pinFileAction: jest.fn(),
}));

jest.mock('next/navigation', () => ({
    ...jest.requireActual('next/navigation'),
    useRouter: jest.fn(() => ({ push: jest.fn(), back: jest.fn() })),
}));

// The actions step of the DAO create-proposal page, with one filled Set metadata action: Download from the footer's
// More menu, as a user does.
describe('Create proposal page, Download and Simulate of a Set metadata action', () => {
    const pinJson = jest.mocked(pinJsonAction);
    const downloadSpy = jest.spyOn(
        proposalActionsImportExportUtils,
        'downloadActionsAsJSON',
    );
    const logErrorSpy = jest.spyOn(monitoringUtils, 'logError');
    const useDaoSpy = jest.spyOn(daoService, 'useDao');
    const useAllDaoPermissionsSpy = jest.spyOn(
        daoService,
        'useAllDaoPermissions',
    );
    const useAllAllowedActionsSpy = jest.spyOn(
        executeSelectorsService,
        'useAllAllowedActions',
    );
    const useDaoPluginsSpy = jest.spyOn(useDaoPlugins, 'useDaoPlugins');
    const useDialogContextSpy = jest.spyOn(DialogProvider, 'useDialogContext');
    const getDaoPluginsSpy = jest.spyOn(daoUtils, 'getDaoPlugins');

    const daoAddress = '0x0000000000000000000000000000000000000abc';
    const daoId = `ethereum-mainnet-${daoAddress}`;
    const pluginAddress = '0x0000000000000000000000000000000000000123';

    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown) => unhandled.push(reason);

    beforeEach(() => {
        unhandled.length = 0;
        process.on('unhandledRejection', onUnhandled);
        Element.prototype.scrollIntoView = jest.fn();
        downloadSpy.mockImplementation(() => undefined);
        logErrorSpy.mockImplementation(() => undefined);
        const plugin = generateDaoPlugin({ address: pluginAddress });
        const dao = generateDao({
            id: daoId,
            address: daoAddress,
            plugins: [plugin],
        });
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: dao }),
        );
        useAllDaoPermissionsSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: [],
            }) as unknown as ReturnType<typeof daoService.useAllDaoPermissions>,
        );
        // No conditions on the plugin: every action is allowed, as the query is disabled.
        useAllAllowedActionsSpy.mockReturnValue({
            data: undefined,
        } as unknown as ReturnType<
            typeof executeSelectorsService.useAllAllowedActions
        >);
        useDaoPluginsSpy.mockReturnValue([
            generateFilterComponentPlugin({ meta: plugin }),
        ]);
        useDialogContextSpy.mockReturnValue(generateDialogContext());
        getDaoPluginsSpy.mockReturnValue([plugin]);
    });

    afterEach(() => {
        process.off('unhandledRejection', onUnhandled);
        pinJson.mockReset();
        downloadSpy.mockReset();
        logErrorSpy.mockReset();
        useDaoSpy.mockReset();
        useAllDaoPermissionsSpy.mockReset();
        useAllAllowedActionsSpy.mockReset();
        useDaoPluginsSpy.mockReset();
        useDialogContextSpy.mockReset();
        getDaoPluginsSpy.mockReset();
    });

    const setMetadata = {
        type: 'MetadataUpdate',
        from: '',
        to: daoAddress,
        data: '0x',
        value: '0',
        inputData: { function: 'setMetadata', contract: '', parameters: [] },
        proposedMetadata: {
            name: 'The Test',
            description: 'This is the Test DAO',
            resources: [],
        },
        daoId,
    };

    // The actions step first, so the wizard opens on it.
    const steps = createProposalWizardSteps.map((step) => ({
        ...step,
        order: step.id === 'ACTIONS' ? 0 : step.order + 1,
    }));

    // As the page: the prepare functions of the actions are registered on its provider.
    const Page: React.FC = () => {
        const [prepareActions, setPrepareActions] =
            useState<PrepareProposalActionMap>({});
        const addPrepareAction = useCallback(
            (type: string, prepareAction: PrepareProposalActionFunction) =>
                setPrepareActions((current) => ({
                    ...current,
                    [type]: prepareAction,
                })),
            [],
        );
        const contextValues = useMemo(
            () => ({ prepareActions, addPrepareAction }),
            [prepareActions, addPrepareAction],
        );

        return (
            <WizardPage.Container
                defaultValues={{ actions: [setMetadata], addActions: true }}
                finalStep="final"
                id={createProposalWizardId}
                initialSteps={steps}
                onSubmit={jest.fn()}
                submitLabel="Publish"
            >
                <CreateProposalForm.Provider value={contextValues}>
                    <CreateProposalPageClientSteps
                        daoId={daoId}
                        pluginAddress={pluginAddress}
                        steps={steps}
                    />
                </CreateProposalForm.Provider>
            </WizardPage.Container>
        );
    };

    const renderPage = () =>
        render(
            <ReactQueryWrapper>
                <GukModulesProvider>
                    <ImportedContractAbisProvider>
                        <Page />
                    </ImportedContractAbisProvider>
                </GukModulesProvider>
            </ReactQueryWrapper>,
        );

    const download = async () => {
        const user = userEvent.setup();
        await user.click(
            screen.getByRole('button', { name: /actionComposer.moreActions/ }),
        );
        await user.click(
            await screen.findByRole('menuitem', {
                name: /actionComposer.downloadAsJSON/,
            }),
        );
    };

    it('says why nothing downloaded when IPFS refuses the metadata, with no unhandled rejection', async () => {
        pinJson.mockRejectedValue(new Error('Forbidden'));
        renderPage();
        expect(await screen.findByDisplayValue('The Test')).toBeInTheDocument();

        await download();

        expect(
            await screen.findByText(/actionComposer.prepareError/),
        ).toBeInTheDocument();
        expect(pinJson).toHaveBeenCalledTimes(1);
        expect(downloadSpy).not.toHaveBeenCalled();
        await waitFor(() => expect(unhandled).toEqual([]));

        const user = userEvent.setup();
        await user.click(
            screen.getByRole('button', { name: /actionComposer.moreActions/ }),
        );
        expect(
            await screen.findByRole('menuitem', {
                name: /actionComposer.retry/,
            }),
        ).toBeInTheDocument();
    });

    it('downloads the file when the metadata is pinned', async () => {
        pinJson.mockResolvedValue({
            IpfsHash: 'QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6uco',
        });
        renderPage();
        expect(await screen.findByDisplayValue('The Test')).toBeInTheDocument();

        await download();

        await waitFor(() => expect(downloadSpy).toHaveBeenCalled());
        expect(
            screen.queryByText(/actionComposer.prepareError/),
        ).not.toBeInTheDocument();
    });

    // Simulate prepares the actions too: a pin that fails shows the same alert, and no simulation dialog opens.
    it('says why nothing was simulated when IPFS refuses the metadata, with no dialog and no unhandled rejection', async () => {
        pinJson.mockRejectedValue(new Error('Forbidden'));
        const open = jest.fn();
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));
        const user = userEvent.setup();
        renderPage();
        expect(await screen.findByDisplayValue('The Test')).toBeInTheDocument();

        await user.click(
            screen.getByRole('button', {
                name: /simulateActionsDialog.simulate/,
            }),
        );

        expect(
            await screen.findByText(/actionComposer.prepareError/),
        ).toBeInTheDocument();
        expect(pinJson).toHaveBeenCalledTimes(1);
        expect(open).not.toHaveBeenCalled();
        await waitFor(() => expect(unhandled).toEqual([]));
    });
});
