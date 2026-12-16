import { render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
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
import { GovernanceDialogId } from '../../constants/governanceDialogId';
import { proposalResumeRegistry } from '../../utils/proposalResumeRegistry';
import {
    CreateProposalPageClient,
    type ICreateProposalPageClientProps,
} from './createProposalPageClient';

jest.mock('./createProposalPageClientSteps', () => ({
    CreateProposalPageClientSteps: () => (
        <button data-testid="steps-mock" type="submit">
            Continue
        </button>
    ),
}));

jest.mock('next/navigation', () => ({
    ...jest.requireActual('next/navigation'),
    useRouter: jest.fn(),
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
