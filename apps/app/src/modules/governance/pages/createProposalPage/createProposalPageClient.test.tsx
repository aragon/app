import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import * as NextNavigation from 'next/navigation';
import * as UseWizardReturnTo from '@/modules/application/hooks/useWizardReturnTo';
import * as usePermissionCheckGuard from '@/modules/governance/hooks/usePermissionCheckGuard';
import * as daoService from '@/shared/api/daoService';
import { TransactionType } from '@/shared/api/transactionService';
import * as DialogProvider from '@/shared/components/dialogProvider';
import * as useDaoPlugins from '@/shared/hooks/useDaoPlugins';
import { DaoRouteContext } from '@/shared/hooks/useDaoRoute';
import {
    generateDao,
    generateDaoPlugin,
    generateDialogContext,
    generateFilterComponentPlugin,
    generateReactQueryResultSuccess,
} from '@/shared/testUtils';
import {
    PendingTransactionStatus,
    pendingTransactionManager,
} from '@/shared/utils/pendingTransactionManager';
import { plausibleAnalyticsUtils } from '@/shared/utils/plausibleAnalyticsUtils';
import { ProposalActionType } from '../../api/governanceService';
import { GovernanceDialogId } from '../../constants/governanceDialogId';
import * as useProposalActionsPresetModule from '../../hooks/useProposalActionsPreset';
import { proposalResumeRegistry } from '../../utils/proposalResumeRegistry';
import {
    CreateProposalPageClient,
    type ICreateProposalPageClientProps,
} from './createProposalPageClient';
import {
    CreateProposalPageClientSteps,
    type ICreateProposalPageClientStepsProps,
} from './createProposalPageClientSteps';
import { CreateProposalWizardStep } from './createProposalPageDefinitions';

jest.mock('./createProposalPageClientSteps', () => ({
    CreateProposalPageClientSteps: jest.fn(() => (
        <button data-testid="steps-mock" type="submit">
            Continue
        </button>
    )),
}));

jest.mock('next/navigation', () => ({
    ...jest.requireActual('next/navigation'),
    useRouter: jest.fn(),
    useSearchParams: jest.fn(),
}));

describe('<CreateProposalPageClient /> component', () => {
    const useDialogContextSpy = jest.spyOn(DialogProvider, 'useDialogContext');
    const usePermissionCheckGuardSpy = jest.spyOn(
        usePermissionCheckGuard,
        'usePermissionCheckGuard',
    );
    const useDaoPluginsSpy = jest.spyOn(useDaoPlugins, 'useDaoPlugins');
    const useDaoSpy = jest.spyOn(daoService, 'useDao');
    const getActiveSpy = jest.spyOn(pendingTransactionManager, 'getActive');
    const clearActiveSpy = jest.spyOn(pendingTransactionManager, 'clearActive');
    const resumeRegistryGetSpy = jest.spyOn(proposalResumeRegistry, 'get');
    const resumeRegistrySetSpy = jest.spyOn(proposalResumeRegistry, 'set');
    const trackAnalyticsSpy = jest.spyOn(plausibleAnalyticsUtils, 'track');
    const useWizardReturnToSpy = jest.spyOn(
        UseWizardReturnTo,
        'useWizardReturnTo',
    );
    const useSearchParamsMock = NextNavigation.useSearchParams as jest.Mock;
    const useProposalActionsPresetSpy = jest.spyOn(
        useProposalActionsPresetModule,
        'useProposalActionsPreset',
    );

    const mockSearchParams = (query: string) =>
        useSearchParamsMock.mockReturnValue(new URLSearchParams(query));

    const lastStepsProps = () =>
        (CreateProposalPageClientSteps as unknown as jest.Mock).mock.calls.at(
            -1,
        )?.[0] as ICreateProposalPageClientStepsProps | undefined;

    beforeEach(() => {
        useWizardReturnToSpy.mockReturnValue(undefined);
        getActiveSpy.mockReturnValue([]);
        clearActiveSpy.mockImplementation(() => undefined);
        resumeRegistryGetSpy.mockReturnValue(undefined);
        trackAnalyticsSpy.mockImplementation(() => undefined);
        useDialogContextSpy.mockReturnValue(generateDialogContext());
        usePermissionCheckGuardSpy.mockReturnValue({
            check: jest.fn(),
            result: false,
        });
        useDaoPluginsSpy.mockReturnValue([generateFilterComponentPlugin()]);
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: generateDao() }),
        );
    });

    afterEach(() => {
        useDialogContextSpy.mockReset();
        usePermissionCheckGuardSpy.mockReset();
        useDaoPluginsSpy.mockReset();
        useDaoSpy.mockReset();
        getActiveSpy.mockReset();
        clearActiveSpy.mockReset();
        resumeRegistryGetSpy.mockReset();
        resumeRegistrySetSpy.mockReset();
        trackAnalyticsSpy.mockReset();
        useWizardReturnToSpy.mockReset();
        useSearchParamsMock.mockReset();
        useProposalActionsPresetSpy.mockClear();
        (CreateProposalPageClientSteps as unknown as jest.Mock).mockClear();
    });

    const createTestComponent = (
        props?: Partial<ICreateProposalPageClientProps>,
    ) => {
        const completeProps: ICreateProposalPageClientProps = {
            daoId: 'test',
            pluginAddress: '0x123',
            ...props,
        };

        return <CreateProposalPageClient {...completeProps} />;
    };

    it('renders the create-proposal wizard steps', async () => {
        render(createTestComponent());
        expect(
            await screen.findByText(/wizardPage.container.step \(number=1\)/),
        ).toBeInTheDocument();
        expect(
            screen.getByText(/wizardPage.container.total \(total=3\)/),
        ).toBeInTheDocument();
        expect(screen.getByTestId('steps-mock')).toBeInTheDocument();
        // Starts on the metadata, the actions next.
        expect(
            screen.getByText(
                `app.governance.createProposalPage.steps.${CreateProposalWizardStep.ACTIONS}.name`,
            ),
        ).toBeInTheDocument();
        expect(lastStepsProps()?.isActionsFirst).toBe(false);
    });

    it('starts on the actions, the metadata next, when the URL names the actions as start', () => {
        mockSearchParams('start=actions');
        render(createTestComponent());

        expect(
            screen.getByText(/wizardPage.container.step \(number=1\)/),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                `app.governance.createProposalPage.steps.${CreateProposalWizardStep.METADATA}.name`,
            ),
        ).toBeInTheDocument();
        expect(lastStepsProps()?.isActionsFirst).toBe(true);
    });

    it('submits the preset actions of a wizard started on the actions', async () => {
        const pluginAddress = '0x472839';
        const open = jest.fn();
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));
        useDaoPluginsSpy.mockReturnValue([
            generateFilterComponentPlugin({
                meta: generateDaoPlugin({ address: pluginAddress }),
            }),
        ]);
        mockSearchParams('start=actions&actions=transfer');
        render(createTestComponent({ daoId, pluginAddress }));

        await userEvent.click(screen.getByTestId('steps-mock'));
        await userEvent.click(screen.getByTestId('steps-mock'));
        await userEvent.click(screen.getByTestId('steps-mock'));

        expect(open).toHaveBeenCalledWith(GovernanceDialogId.PUBLISH_PROPOSAL, {
            params: expect.objectContaining({
                proposal: {
                    addActions: true,
                    actions: [
                        expect.objectContaining({
                            type: ProposalActionType.TRANSFER,
                            daoId,
                        }),
                    ],
                },
            }),
            route: { kind: 'dao' },
        });
    });

    it('applies no preset actions for a process with restricted execution', async () => {
        const pluginAddress = '0x472839';
        const open = jest.fn();
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));
        useDaoPluginsSpy.mockReturnValue([
            generateFilterComponentPlugin({
                meta: generateDaoPlugin({
                    address: pluginAddress,
                    conditionAddress: '0xC0nd',
                }),
            }),
        ]);
        mockSearchParams('start=actions&actions=transfer');
        render(createTestComponent({ daoId, pluginAddress }));

        const continueButton = screen.getByRole('button', { name: 'Continue' });
        await userEvent.click(continueButton);
        await userEvent.click(continueButton);
        await userEvent.click(continueButton);

        expect(open).toHaveBeenCalledWith(GovernanceDialogId.PUBLISH_PROPOSAL, {
            params: expect.objectContaining({
                proposal: { addActions: true, actions: [] },
            }),
            route: { kind: 'dao' },
        });
    });

    it('composes the preset actions for the linked account a process acts on', () => {
        const linkedAccountAddress =
            '0x0000000000000000000000000000000000000002';
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateDao({ address: daoAddress }),
            }),
        );
        useDaoPluginsSpy.mockReturnValue([
            generateFilterComponentPlugin({
                meta: generateDaoPlugin({
                    address: '0x123',
                    daoAddress: linkedAccountAddress,
                }),
            }),
        ]);
        render(createTestComponent({ daoId }));

        expect(useProposalActionsPresetSpy).toHaveBeenCalledWith({
            daoId: `ethereum-mainnet-${linkedAccountAddress}`,
        });
    });

    // The plugins below belong to the DAO, not to a linked account.
    const daoAddress = '0x0000000000000000000000000000000000000001';
    const daoId = `ethereum-mainnet-${daoAddress}`;
    const daoPrivateProps = {
        targetNetwork: 'ethereum-mainnet',
        targetAddress: daoAddress,
    };

    it('tracks create-proposal wizard start once on render, with the DAO as private props', async () => {
        const pluginAddress = '0x472839';
        const plugins = [
            generateFilterComponentPlugin({
                id: 'multisig',
                meta: generateDaoPlugin({ address: pluginAddress }),
            }),
        ];
        useDaoPluginsSpy.mockReturnValue(plugins);

        render(createTestComponent({ daoId, pluginAddress }));

        await waitFor(() =>
            expect(trackAnalyticsSpy).toHaveBeenCalledWith(
                'wizard_start',
                {
                    flow: 'create_proposal',
                    pluginInterfaceType: plugins[0].meta.interfaceType,
                },
                daoPrivateProps,
            ),
        );
    });

    it('opens the publish proposal dialog on form submit', async () => {
        const pluginAddress = '0x472839';
        const open = jest.fn();
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));
        const plugins = [
            generateFilterComponentPlugin({
                id: 'multisig',
                meta: generateDaoPlugin({ address: pluginAddress }),
            }),
        ];
        useDaoPluginsSpy.mockReturnValue(plugins);
        render(createTestComponent({ daoId, pluginAddress }));
        // Advance the wizard three times to trigger the submit function
        await userEvent.click(screen.getByTestId('steps-mock'));
        await userEvent.click(screen.getByTestId('steps-mock'));
        await userEvent.click(screen.getByTestId('steps-mock'));
        const expectedParams = {
            proposal: { actions: [] },
            daoId,
            plugin: plugins[0].meta,
            prepareActions: {},
        };
        expect(open).toHaveBeenCalledWith(GovernanceDialogId.PUBLISH_PROPOSAL, {
            params: expectedParams,
            route: { kind: 'dao' },
        });
        // Registered with its route, so a resume reopens it where it was opened.
        expect(resumeRegistrySetSpy).toHaveBeenCalledWith(expect.any(String), {
            params: expectedParams,
            route: { kind: 'dao' },
        });
        expect(trackAnalyticsSpy).toHaveBeenCalledWith(
            'wizard_submit',
            {
                flow: 'create_proposal',
                actionCount: 0,
                hasActions: false,
                pluginInterfaceType: plugins[0].meta.interfaceType,
            },
            daoPrivateProps,
        );
    });

    it('warns instead of publishing when another proposal creation is already in flight', async () => {
        const open = jest.fn();
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));
        useDaoPluginsSpy.mockReturnValue([
            generateFilterComponentPlugin({
                meta: generateDaoPlugin({ address: '0x123' }),
            }),
        ]);
        // A different in-flight proposal creation for this DAO + plugin, still resumable this session.
        getActiveSpy.mockReturnValue([
            ['other-intent', { status: PendingTransactionStatus.SUBMITTED }],
        ]);
        const resumeParams = {
            proposal: { title: 'Other', actions: [] },
        } as never;
        // Opened from another workspace: the resumed dialog keeps that route, which its indexing fallback was built for.
        const resumeRoute = {
            kind: 'workspace' as const,
            ws: 'other-workspace',
            scope: 'ethereum-mainnet-0x123',
        };
        resumeRegistryGetSpy.mockReturnValue({
            params: resumeParams,
            route: resumeRoute,
        });
        render(createTestComponent());

        await userEvent.click(screen.getByTestId('steps-mock'));
        await userEvent.click(screen.getByTestId('steps-mock'));
        await userEvent.click(screen.getByTestId('steps-mock'));

        expect(getActiveSpy).toHaveBeenCalledWith(
            expect.objectContaining({ type: TransactionType.PROPOSAL_CREATE }),
        );
        expect(open).toHaveBeenCalledWith(
            GovernanceDialogId.DUPLICATE_PROPOSAL_WARNING,
            {
                params: {
                    onProceed: expect.any(Function),
                    onResume: expect.any(Function),
                },
            },
        );
        expect(open).not.toHaveBeenCalledWith(
            GovernanceDialogId.PUBLISH_PROPOSAL,
            expect.anything(),
        );
        expect(
            trackAnalyticsSpy.mock.calls.map(([event]) => event),
        ).not.toContain('wizard_submit');

        const warnParams = open.mock.calls.find(
            ([id]) => id === GovernanceDialogId.DUPLICATE_PROPOSAL_WARNING,
        )![1].params;

        // "New transaction" supersedes the in-flight creation, then opens the publish dialog.
        warnParams.onProceed();
        expect(clearActiveSpy).toHaveBeenCalledWith(
            expect.objectContaining({ type: TransactionType.PROPOSAL_CREATE }),
        );
        expect(open).toHaveBeenCalledWith(
            GovernanceDialogId.PUBLISH_PROPOSAL,
            expect.anything(),
        );
        expect(trackAnalyticsSpy).toHaveBeenCalledWith(
            'wizard_submit',
            {
                flow: 'create_proposal',
                actionCount: 0,
                hasActions: false,
                pluginInterfaceType: expect.any(String),
            },
            // The default `test` DAO ID is no account on a known network, so the target is left out.
            {},
        );

        // "Resume existing transaction" reopens the conflicting proposal's dialog with its params, on its route.
        warnParams.onResume();
        expect(open).toHaveBeenCalledWith(GovernanceDialogId.PUBLISH_PROPOSAL, {
            params: resumeParams,
            route: resumeRoute,
        });
    });

    it('renders a not-found state instead of the wizard when the plugin address matches no DAO plugin', () => {
        useDaoPluginsSpy.mockReturnValue([]);

        render(
            <CreateProposalPageClient daoId="dao-id" pluginAddress="0x123" />,
        );

        expect(
            screen.getByText(
                'app.governance.createProposalPage.error.notFound.title',
            ),
        ).toBeInTheDocument();
        expect(screen.queryByTestId('steps-mock')).not.toBeInTheDocument();
    });

    it('passes the exit path as indexing fallback of the publish proposal dialog', async () => {
        const exitPath = '/proposals?scope=ethereum-mainnet-0x123';
        const open = jest.fn();
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));
        render(createTestComponent({ exitPath }));
        await userEvent.click(screen.getByTestId('steps-mock'));
        await userEvent.click(screen.getByTestId('steps-mock'));
        await userEvent.click(screen.getByTestId('steps-mock'));
        expect(open).toHaveBeenCalledWith(GovernanceDialogId.PUBLISH_PROPOSAL, {
            params: expect.objectContaining({ indexingFallbackUrl: exitPath }),
            route: { kind: 'dao' },
        });
    });

    it('links the not-found state to the workspace proposals inside a workspace', () => {
        const route = {
            kind: 'workspace' as const,
            ws: 'workspace-id',
            scope: 'ethereum-mainnet-0x123',
        };
        useDaoPluginsSpy.mockReturnValue([]);
        render(
            <DaoRouteContext.Provider value={route}>
                {createTestComponent()}
            </DaoRouteContext.Provider>,
        );
        const link = screen.getByRole('link', {
            name: 'app.governance.createProposalPage.error.action',
        });
        expect(link.getAttribute('href')).toEqual(
            '/proposals?ws=workspace-id&scope=ethereum-mainnet-0x123',
        );
    });

    it('prefers the returnTo path over the exit path as indexing fallback of the publish proposal dialog', async () => {
        const returnTo = '/proposals?proposals=all';
        useWizardReturnToSpy.mockReturnValue(returnTo);
        const open = jest.fn();
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));
        render(createTestComponent({ exitPath: '/proposals' }));
        await userEvent.click(screen.getByTestId('steps-mock'));
        await userEvent.click(screen.getByTestId('steps-mock'));
        await userEvent.click(screen.getByTestId('steps-mock'));
        expect(open).toHaveBeenCalledWith(GovernanceDialogId.PUBLISH_PROPOSAL, {
            params: expect.objectContaining({ indexingFallbackUrl: returnTo }),
            route: { kind: 'dao' },
        });
    });

    it('links the not-found state to the proposals of the DAO by default', () => {
        const dao = generateDao({ address: '0xabc' });
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: dao }),
        );
        useDaoPluginsSpy.mockReturnValue([]);
        render(createTestComponent());
        const link = screen.getByRole('link', {
            name: 'app.governance.createProposalPage.error.action',
        });
        expect(link.getAttribute('href')).toEqual(
            `/dao/${dao.network}/${dao.address}/proposals`,
        );
    });

    it('links the not-found state to the returnTo path, then to the exit path', () => {
        useDaoPluginsSpy.mockReturnValue([]);
        const exitPath = '/proposals?scope=ethereum-mainnet-0x123';
        const { unmount } = render(createTestComponent({ exitPath }));
        const linkName = 'app.governance.createProposalPage.error.action';
        expect(
            screen.getByRole('link', { name: linkName }).getAttribute('href'),
        ).toEqual(exitPath);
        unmount();

        const returnTo = '/proposals?proposals=all';
        useWizardReturnToSpy.mockReturnValue(returnTo);
        render(createTestComponent({ exitPath }));
        expect(
            screen.getByRole('link', { name: linkName }).getAttribute('href'),
        ).toEqual(returnTo);
    });
});
