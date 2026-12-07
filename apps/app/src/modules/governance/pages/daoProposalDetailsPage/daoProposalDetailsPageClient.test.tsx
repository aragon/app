import {
    ActionSimulation,
    AddressResolutionProvider,
    addressEntryKey,
    clipboardUtils,
    GukModulesProvider,
    ProposalStatus,
} from '@aragon/gov-ui-kit';
import type * as ReactQuery from '@tanstack/react-query';
import { useQueryClient } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import {
    DaoProposalDetailsPageClient,
    type IDaoProposalDetailsPageClientProps,
} from '@/modules/governance/pages/daoProposalDetailsPage/daoProposalDetailsPageClient';
import {
    generateProposal,
    generateSimulationResult,
} from '@/modules/governance/testUtils';
import { proposalActionsImportExportUtils } from '@/modules/governance/utils/proposalActionsImportExportUtils';
import * as UseWorkspaceAccountBreadcrumb from '@/modules/workspace/hooks/useWorkspaceAccountBreadcrumb';
import { AragonBackendServiceError } from '@/shared/api/aragonBackendService';
import * as DaoService from '@/shared/api/daoService';
import { Network, PluginInterfaceType } from '@/shared/api/daoService';
import { type DaoRoute, DaoRouteContext } from '@/shared/hooks/useDaoRoute';
import * as useSlotSingleFunction from '@/shared/hooks/useSlotSingleFunction';
import {
    generateAddressInfo,
    generateDao,
    generateReactQueryMutationResultIdle,
    generateReactQueryMutationResultSuccess,
    generateReactQueryResultError,
    generateReactQueryResultSuccess,
    generateReactQueryResultSuccessWithData,
} from '@/shared/testUtils';
import * as actionSimulationService from '../../api/actionSimulationService';
import * as governanceService from '../../api/governanceService';
import { GovernanceSlotId } from '../../constants/moduleSlots';
import * as UseNormalizedProposalActions from '../../hooks/useNormalizedProposalActions';

jest.mock('@aragon/gov-ui-kit', () => {
    const actual =
        jest.requireActual<typeof import('@aragon/gov-ui-kit')>(
            '@aragon/gov-ui-kit',
        );
    return { ...actual, ActionSimulation: jest.fn(actual.ActionSimulation) };
});

jest.mock('@tanstack/react-query', () => {
    const actual = jest.requireActual<typeof ReactQuery>(
        '@tanstack/react-query',
    );
    return {
        ...actual,
        useQueryClient: jest.fn(),
    };
});

jest.mock('../../components/proposalVotingTerminal', () => ({
    ProposalVotingTerminal: () => <div data-testid="voting-terminal-mock" />,
}));

jest.mock('../../components/proposalExecutionStatus', () => ({
    ProposalExecutionStatus: () => (
        <div data-testid="proposal-execution-status-mock" />
    ),
}));

jest.mock('../../components/proposalActionsItem', () => ({
    ProposalActionsItem: ({ action }: { action: { type: string } }) => (
        <div data-testid="proposal-actions-item">{action.type}</div>
    ),
}));

describe('<DaoProposalDetailsPageClient /> component', () => {
    const useProposalSpy = jest.spyOn(governanceService, 'useProposalBySlug');
    const useProposalActionsSpy = jest.spyOn(
        governanceService,
        'useProposalActions',
    );
    const useLastSimulationSpy = jest.spyOn(
        actionSimulationService,
        'useLastSimulation',
    );
    const useDaoSpy = jest.spyOn(DaoService, 'useDao');
    const clipboardCopySpy = jest.spyOn(clipboardUtils, 'copy');
    const useSlotSingleFunctionSpy = jest.spyOn(
        useSlotSingleFunction,
        'useSlotSingleFunction',
    );
    const downloadActionsAsJSONSpy = jest.spyOn(
        proposalActionsImportExportUtils,
        'downloadActionsAsJSON',
    );
    const useNormalizedProposalActionsSpy = jest.spyOn(
        UseNormalizedProposalActions,
        'useNormalizedProposalActions',
    );
    const useWorkspaceAccountBreadcrumbSpy = jest.spyOn(
        UseWorkspaceAccountBreadcrumb,
        'useWorkspaceAccountBreadcrumb',
    );

    const mockInvalidateQueries = jest.fn();
    const mockQueryClient = { invalidateQueries: mockInvalidateQueries };

    beforeEach(() => {
        useWorkspaceAccountBreadcrumbSpy.mockReturnValue(undefined);
        useProposalSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: generateProposal() }),
        );
        useProposalActionsSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: { decoding: false, actions: [], rawActions: [] },
            }),
        );
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: generateDao() }),
        );
        useLastSimulationSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateSimulationResult(),
            }),
        );
        useNormalizedProposalActionsSpy.mockImplementation(
            ({ actions }) => actions,
        );
        (useQueryClient as jest.Mock).mockReturnValue(mockQueryClient);
    });

    afterEach(() => {
        useProposalSpy.mockReset();
        useProposalActionsSpy.mockReset();
        useDaoSpy.mockReset();
        clipboardCopySpy.mockReset();
        downloadActionsAsJSONSpy.mockReset();
        useNormalizedProposalActionsSpy.mockReset();
        useWorkspaceAccountBreadcrumbSpy.mockReset();
        useSlotSingleFunctionSpy.mockReset();
        useLastSimulationSpy.mockReset();
        mockInvalidateQueries.mockReset();
    });

    const createTestComponent = (
        props?: Partial<IDaoProposalDetailsPageClientProps>,
        route: DaoRoute = { kind: 'dao' },
    ) => {
        const completeProps: IDaoProposalDetailsPageClientProps = {
            daoId: 'dao-id',
            proposalSlug: 'proposal-id',
            ...props,
        };

        return (
            <GukModulesProvider>
                <DaoRouteContext.Provider value={route}>
                    <DaoProposalDetailsPageClient {...completeProps} />
                </DaoRouteContext.Provider>
            </GukModulesProvider>
        );
    };

    it('fetches and renders the proposal title and summary', () => {
        const proposal = generateProposal({
            id: 'test-id',
            title: 'test-title',
            summary: 'my-summary',
        });
        useProposalSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: proposal }),
        );
        render(createTestComponent({ proposalSlug: proposal.id }));

        expect(useProposalSpy).toHaveBeenCalledWith({
            urlParams: { slug: proposal.id },
            queryParams: { daoId: 'dao-id' },
        });
        expect(screen.getByText(proposal.title)).toBeInTheDocument();
        expect(screen.getByText(proposal.summary)).toBeInTheDocument();
    });

    it('renders a metadata warning with the raw metadata string when the proposal metadata is non-standard', () => {
        const metadataUri = 'Proposal to change the settings';
        const proposal = generateProposal({
            title: '',
            summary: '',
            description: '',
            metadataUri,
        });
        useProposalSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: proposal }),
        );
        render(createTestComponent({ proposalSlug: 'ms-22' }));

        expect(
            screen.getByText(
                'app.governance.daoProposalDetailsPage.main.metadataAlert.nonStandard',
            ),
        ).toBeInTheDocument();
        expect(screen.getByText(metadataUri)).toBeInTheDocument();
        expect(
            screen.getByRole('heading', { name: 'MS-22' }),
        ).toBeInTheDocument();
    });

    it('renders a missing-metadata warning when the proposal has no metadata', () => {
        const proposal = generateProposal({
            title: '',
            summary: '',
            description: '',
            metadataUri: null,
        });
        useProposalSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: proposal }),
        );
        render(createTestComponent());

        expect(
            screen.getByText(
                'app.governance.daoProposalDetailsPage.main.metadataAlert.missing',
            ),
        ).toBeInTheDocument();
    });

    it('renders the proposal page breadcrumbs', () => {
        const proposal = generateProposal({
            proposalIndex: 'incremental-index',
            incrementalId: 3,
        });
        const proposalSlug = 'ADMIN-10';
        const dao = generateDao({
            id: 'test-id',
            address: '0x123',
            network: Network.ETHEREUM_MAINNET,
        });
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: dao }),
        );
        useProposalSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: proposal }),
        );

        render(createTestComponent({ daoId: dao.id, proposalSlug }));

        const breadcrumbsContainer = screen.getByRole('navigation');
        expect(breadcrumbsContainer).toBeInTheDocument();

        const proposalsLink = screen.getByRole('link', {
            name: /daoProposalDetailsPage.header.breadcrumb.proposals/,
        });
        expect(proposalsLink).toBeInTheDocument();
        expect(proposalsLink.getAttribute('href')).toEqual(
            `/dao/${dao.network}/${dao.address}/proposals`,
        );
        expect(
            within(breadcrumbsContainer).getByText(proposalSlug),
        ).toBeInTheDocument();
    });

    it('links the proposals breadcrumb to the workspace proposals of the unchanged selection inside a workspace', () => {
        const dao = generateDao({ id: 'test-id' });
        const scope =
            'ethereum-mainnet-0x9fC3dc011b461664c835F2527fffb1169b3C213e';
        const route: DaoRoute = {
            kind: 'workspace',
            ws: 'workspace-id',
            scope,
        };
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: dao }),
        );

        render(createTestComponent({ daoId: dao.id }, route));

        const proposalsLink = screen.getByRole('link', {
            name: /daoProposalDetailsPage.header.breadcrumb.proposals/,
        });
        expect(proposalsLink.getAttribute('href')).toEqual(
            `/proposals?ws=workspace-id&scope=${scope}`,
        );
        expect(useWorkspaceAccountBreadcrumbSpy).toHaveBeenCalledWith({ dao });
    });

    it('leads the breadcrumbs with the account breadcrumb of the workspace when set', () => {
        const proposalSlug = 'ADMIN-10';
        const accountBreadcrumb = {
            label: 'Aragon X Treasury',
            href: '/overview?scope=ethereum-mainnet-0x123',
        };
        useWorkspaceAccountBreadcrumbSpy.mockReturnValue(accountBreadcrumb);

        render(createTestComponent({ proposalSlug }, { kind: 'workspace' }));

        const breadcrumbsContainer = screen.getByRole('navigation');
        const links = within(breadcrumbsContainer).getAllByRole('link');
        expect(links).toHaveLength(2);
        expect(links[0]).toHaveTextContent(accountBreadcrumb.label);
        expect(links[0].getAttribute('href')).toEqual(accountBreadcrumb.href);
        expect(links[1].getAttribute('href')).toEqual('/proposals');
        expect(
            within(breadcrumbsContainer).getByText(proposalSlug),
        ).toBeInTheDocument();
    });

    it('uses the plugin-specific function to process and render the proposal status', () => {
        const status = ProposalStatus.REJECTED;
        const proposal = generateProposal({
            pluginInterfaceType: PluginInterfaceType.MULTISIG,
        });
        useSlotSingleFunctionSpy.mockReturnValue(status);
        useProposalSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: proposal }),
        );
        render(createTestComponent());

        expect(useSlotSingleFunctionSpy).toHaveBeenCalledWith({
            params: proposal,
            slotId: GovernanceSlotId.GOVERNANCE_PROCESS_PROPOSAL_STATUS,
            pluginId: proposal.pluginInterfaceType,
        });
        expect(screen.getAllByText('Rejected')).toHaveLength(2);
        expect(
            screen.getByText(/daoProposalDetailsPage.aside.details.status/),
        ).toBeInTheDocument();
    });

    it('returns empty container on proposal fetch error', () => {
        useProposalSpy.mockReturnValue(
            generateReactQueryResultError({ error: new Error() }),
        );
        useProposalActionsSpy.mockReturnValue(
            generateReactQueryResultError({ error: new Error() }),
        );
        const { container } = render(createTestComponent());
        expect(container).toBeEmptyDOMElement();
    });

    it('renders the proposal when the DAO resolves after the first render', () => {
        // The plugin normalization functions are hooks: one is stood in for here, so a render that skips the
        // normalization would change the hook count and throw.
        useNormalizedProposalActionsSpy.mockImplementation(({ actions }) => {
            useState();
            return actions;
        });
        const proposal = generateProposal({ title: 'late-dao-title' });
        useProposalSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: proposal }),
        );
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccessWithData(
                undefined,
            ) as unknown as ReturnType<typeof DaoService.useDao>,
        );
        const { container, rerender } = render(createTestComponent());
        expect(container).toBeEmptyDOMElement();

        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: generateDao() }),
        );
        rerender(createTestComponent());
        expect(screen.getByText('late-dao-title')).toBeInTheDocument();
    });

    it('renders the proposal description when defined on a collapsible component', () => {
        const proposal = generateProposal({
            description: 'proposal-description',
        });
        useProposalSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: proposal }),
        );
        render(createTestComponent());

        expect(
            screen.getByText(/daoProposalDetailsPage.main.description.header/),
        ).toBeInTheDocument();
        expect(screen.getByTestId('doc-parser')).toBeInTheDocument();
        expect(screen.getByText(proposal.description!)).toBeInTheDocument();
    });

    it('renders the proposal info', () => {
        const proposalSlug = 'TEST-SLUG-1';
        const proposal = generateProposal({
            proposalIndex: '123',
            blockTimestamp: 1_690_367_967,
            creator: generateAddressInfo({ address: '0x123' }),
            network: Network.ETHEREUM_SEPOLIA,
            transactionHash: '0x4654',
            incrementalId: 3,
        });
        useProposalSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: proposal }),
        );

        render(createTestComponent({ proposalSlug }));

        const detailsTitle = screen.getByText(
            /daoProposalDetailsPage.aside.details.title/,
        );
        const detailsContainer = screen.getByTestId(
            'proposal-details-container',
        );

        expect(detailsTitle).toBeInTheDocument();
        expect(
            screen.getByText(/daoProposalDetailsPage.aside.details.onChainId/),
        ).toBeInTheDocument();
        expect(
            within(detailsContainer).getByText(proposal.proposalIndex),
        ).toBeInTheDocument();
        expect(
            screen.getByText(/daoProposalDetailsPage.aside.details.id/),
        ).toBeInTheDocument();
        expect(
            within(detailsContainer).getByText(proposalSlug),
        ).toBeInTheDocument();

        expect(
            screen.getByText(/daoProposalDetailsPage.aside.details.published/),
        ).toBeInTheDocument();
        const creationBlockLink = screen.getByRole('link', {
            name: 'July 26, 2023',
        });
        expect(creationBlockLink).toBeInTheDocument();
        expect(creationBlockLink.getAttribute('href')).toEqual(
            'https://sepolia.etherscan.io/tx/0x4654',
        );

        expect(
            screen.getByText(/daoProposalDetailsPage.aside.details.creator/),
        ).toBeInTheDocument();
        const creatorLink = screen.getByRole('link', {
            name: proposal.creator.address,
        });
        expect(creatorLink).toBeInTheDocument();
        expect(creatorLink.getAttribute('href')).toEqual(
            'https://sepolia.etherscan.io/address/0x123',
        );
    });

    it('names the creator from the address book', () => {
        const creatorAddress = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';
        const proposal = generateProposal({
            creator: generateAddressInfo({ address: creatorAddress }),
            network: Network.ETHEREUM_SEPOLIA,
        });
        useProposalSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: proposal }),
        );
        const entries = new Map([
            [
                addressEntryKey(creatorAddress, 0),
                [{ label: 'Ops wallet', source: 'workspace' as const }],
            ],
        ]);

        render(
            <AddressResolutionProvider entries={entries}>
                {createTestComponent()}
            </AddressResolutionProvider>,
        );

        const detailsContainer = screen.getByTestId(
            'proposal-details-container',
        );
        expect(
            within(detailsContainer).getByText('Ops wallet'),
        ).toBeInTheDocument();
    });

    it('renders the proposal resources as external links', () => {
        const resources = [
            { name: 'Twitter', url: 'https://test.com' },
            { name: 'Website', url: 'https://w.com' },
        ];
        const proposal = generateProposal({ resources });
        useProposalSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: proposal }),
        );
        render(createTestComponent());

        expect(
            screen.getByText(/daoProposalDetailsPage.aside.links.title/),
        ).toBeInTheDocument();

        resources.forEach((resource) => {
            const link = screen.getByRole('link', {
                name: new RegExp(resource.name),
            });
            expect(link).toBeInTheDocument();
            expect(screen.getByText(resource.url)).toBeInTheDocument();
            expect(link.getAttribute('href')).toEqual(resource.url);
            expect(link.getAttribute('target')).toEqual('_blank');
        });
    });

    it('renders an empty-name proposal resource with the URL as link text', () => {
        const resource = { name: '', url: 'https://empty-name.com' };
        const proposal = generateProposal({ resources: [resource] });
        useProposalSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: proposal }),
        );
        render(createTestComponent());

        const link = screen.getByRole('link', { name: resource.url });
        expect(link).toBeInTheDocument();
        expect(link.getAttribute('href')).toEqual(resource.url);
        expect(screen.getAllByText(resource.url)).toHaveLength(1);
    });

    it('does not render the links section when proposal has no resources', () => {
        const proposal = generateProposal({ resources: [] });
        useProposalSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: proposal }),
        );
        render(createTestComponent());
        expect(
            screen.queryByText(/daoProposalDetailsPage.aside.links.title/),
        ).not.toBeInTheDocument();
    });

    it('renders the proposal voting terminal', () => {
        render(createTestComponent());
        expect(screen.getByTestId('voting-terminal-mock')).toBeInTheDocument();
    });

    it('renders a ProposalActionsItem per decoded top-level action including CreateProposal wrappers', () => {
        const createProposalAction = {
            type: 'CreateProposal',
            from: '0x0',
            to: '0xE5e5f0c2e1B5F1b8f2C0a1D3a4B5c6D7e8F90123',
            data: '0x',
            value: '0',
            inputData: {
                function: 'createProposal',
                contract: 'TokenPlugin',
                parameters: [],
                actions: [
                    {
                        type: 'Foo',
                        from: '0x0',
                        to: '0xbbb',
                        data: '0x',
                        value: '0',
                        inputData: null,
                    },
                ],
            },
        };
        useProposalActionsSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: {
                    decoding: false,
                    actions: [createProposalAction],
                    rawActions: [
                        {
                            to: '0xE5e5f0c2e1B5F1b8f2C0a1D3a4B5c6D7e8F90123',
                            value: '0',
                            data: '0x',
                        },
                    ],
                },
            }),
        );

        render(createTestComponent());

        const items = screen.getAllByTestId('proposal-actions-item');
        expect(items).toHaveLength(1);
        expect(items[0]).toHaveTextContent('CreateProposal');
    });

    it('renders raw calldata instead of a decoded action that disagrees with the raw tuple', () => {
        const to = '0xE5e5f0c2e1B5F1b8f2C0a1D3a4B5c6D7e8F90123';
        const decodedAction = {
            type: 'Transfer',
            from: '0x0',
            to,
            data: '0x',
            value: '0',
            inputData: null,
        };
        useProposalActionsSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: {
                    decoding: false,
                    actions: [decodedAction],
                    rawActions: [{ to, value: '100', data: '0x' }],
                },
            }),
        );

        render(createTestComponent());

        const items = screen.getAllByTestId('proposal-actions-item');
        expect(items).toHaveLength(1);
        expect(items[0]).toHaveTextContent('RAW_CALLDATA');
    });

    describe('Action simulation behavior', () => {
        const useSimulateProposalSpy = jest.spyOn(
            actionSimulationService,
            'useSimulateProposal',
        );

        beforeEach(() => {
            useProposalSpy.mockReturnValue(
                generateReactQueryResultSuccess({
                    data: generateProposal({
                        hasActions: true,
                        hasSimulation: true,
                    }),
                }),
            );
            useSlotSingleFunctionSpy.mockReturnValue(ProposalStatus.ACTIVE);
            jest.mocked(ActionSimulation).mockClear();
            useSimulateProposalSpy.mockReturnValue({
                mutate: jest.fn(),
                isPending: false,
                isError: false,
            } as Partial<
                ReturnType<typeof actionSimulationService.useSimulateProposal>
            > as ReturnType<
                typeof actionSimulationService.useSimulateProposal
            >);
        });

        afterEach(() => {
            useSimulateProposalSpy.mockReset();
        });

        it.each([
            ['simulationBudgetExhausted', 429, 'simulationLimitReached'],
            ['tooBusy', 503, 'simulationUnavailable'],
            ['simulationBudgetCheckFailed', 503, 'simulationUnavailable'],
            ['simulationFailed', 502, 'simulationError'],
            ['badSimulationRequest', 400, 'simulationError'],
        ])(
            'shows the error for %s before the stale note',
            (code, status, context) => {
                useLastSimulationSpy.mockReturnValue(
                    generateReactQueryResultSuccess({
                        data: generateSimulationResult({
                            runAt: Date.now() - 60_000,
                            matchesCurrentActions: false,
                        }),
                    }),
                );
                useSimulateProposalSpy.mockReturnValue({
                    isError: true,
                    isPending: false,
                    status: 'error',
                    error: new AragonBackendServiceError(
                        code,
                        'Unavailable',
                        status,
                    ),
                } as ReturnType<
                    typeof actionSimulationService.useSimulateProposal
                >);
                render(createTestComponent());

                expect(
                    screen.getByText(
                        `app.governance.daoProposalDetailsPage.main.actions.${context}`,
                    ),
                ).toBeInTheDocument();
                expect(
                    screen.queryByText(
                        'app.governance.daoProposalDetailsPage.main.actions.staleSimulation',
                    ),
                ).not.toBeInTheDocument();
                expect(
                    screen.getByRole('button', { name: 'Simulate again' }),
                ).toBeEnabled();
            },
        );

        it.each([true, undefined])(
            'keeps simulate off for a recent run with a match flag of %s',
            (matchesCurrentActions) => {
                const simulation = generateSimulationResult({
                    runAt: Date.now() - 60_000,
                    matchesCurrentActions,
                });
                useLastSimulationSpy.mockReturnValue(
                    generateReactQueryResultSuccess({ data: simulation }),
                );
                render(createTestComponent());

                expect(ActionSimulation).toHaveBeenCalledWith(
                    expect.objectContaining({
                        isEnabled: false,
                        error: undefined,
                        lastSimulation: {
                            ...simulation,
                            timestamp: simulation.runAt,
                        },
                    }),
                    undefined,
                );
            },
        );

        it('shows no error when there is no saved simulation', () => {
            useLastSimulationSpy.mockReturnValue(
                generateReactQueryResultError({
                    error: new AragonBackendServiceError(
                        'notFound',
                        'Not found',
                        404,
                    ),
                }),
            );
            render(createTestComponent());

            expect(ActionSimulation).toHaveBeenCalledWith(
                expect.objectContaining({
                    error: undefined,
                    lastSimulation: undefined,
                    isEnabled: true,
                }),
                undefined,
            );
        });

        it('shows an error when the saved simulation is unavailable', () => {
            useLastSimulationSpy.mockReturnValue(
                generateReactQueryResultError({
                    error: new AragonBackendServiceError(
                        'tooBusy',
                        'Unavailable',
                        503,
                    ),
                }),
            );
            render(createTestComponent());

            expect(
                screen.getByText(
                    'app.governance.daoProposalDetailsPage.main.actions.lastSimulationError',
                ),
            ).toBeInTheDocument();
        });

        it('shows the stale note and lets the user simulate again', async () => {
            const simulation = generateSimulationResult({
                runAt: Date.now() - 60_000,
                status: 'failed',
                matchesCurrentActions: false,
            });
            const mutate = jest.fn();
            useLastSimulationSpy.mockReturnValue(
                generateReactQueryResultSuccess({ data: simulation }),
            );
            useSimulateProposalSpy.mockReturnValue(
                generateReactQueryMutationResultIdle({ mutate }),
            );
            render(createTestComponent());

            expect(
                screen.getByText(
                    'app.governance.daoProposalDetailsPage.main.actions.staleSimulation',
                ),
            ).toBeInTheDocument();
            expect(ActionSimulation).toHaveBeenCalledWith(
                expect.objectContaining({
                    isEnabled: true,
                    lastSimulation: {
                        ...simulation,
                        timestamp: simulation.runAt,
                    },
                }),
                undefined,
            );
            await userEvent.click(
                screen.getByRole('button', { name: 'Simulate again' }),
            );
            expect(mutate).toHaveBeenCalledWith(
                { urlParams: { proposalId: '1' } },
                expect.objectContaining({ onSuccess: expect.any(Function) }),
            );
        });

        it('keeps the original time after a cached simulation', async () => {
            const simulation = generateSimulationResult({
                runAt: Date.now() - 60_000,
                matchesCurrentActions: true,
            });
            useLastSimulationSpy.mockReturnValue(
                generateReactQueryResultError({
                    error: new AragonBackendServiceError(
                        'notFound',
                        'Not found',
                        404,
                    ),
                }),
            );
            const mutate = jest.fn();
            useSimulateProposalSpy.mockReturnValue(
                generateReactQueryMutationResultIdle({ mutate }),
            );
            const { rerender } = render(createTestComponent());

            await userEvent.click(
                screen.getByRole('button', { name: 'Simulate' }),
            );
            expect(mutate).toHaveBeenCalled();
            useSimulateProposalSpy.mockReturnValue(
                generateReactQueryMutationResultSuccess({ data: simulation }),
            );
            useLastSimulationSpy.mockReturnValue(
                generateReactQueryResultSuccess({ data: simulation }),
            );
            rerender(createTestComponent());

            expect(ActionSimulation).toHaveBeenLastCalledWith(
                expect.objectContaining({
                    isEnabled: false,
                    lastSimulation: {
                        ...simulation,
                        timestamp: simulation.runAt,
                    },
                }),
                undefined,
            );
        });

        it('does not fetch simulation when hasSimulation is false', () => {
            const proposal = generateProposal({
                hasActions: true,
                hasSimulation: false,
            });
            const dao = generateDao({ network: Network.ETHEREUM_MAINNET });
            useProposalSpy.mockReturnValue(
                generateReactQueryResultSuccess({ data: proposal }),
            );
            useDaoSpy.mockReturnValue(
                generateReactQueryResultSuccess({ data: dao }),
            );
            useSlotSingleFunctionSpy.mockReturnValue(ProposalStatus.ACTIVE);

            render(createTestComponent());

            expect(useLastSimulationSpy).toHaveBeenCalledWith(
                { urlParams: { proposalId: proposal.id } },
                { enabled: false },
            );
        });

        it('fetches simulation when hasSimulation is true', () => {
            const proposal = generateProposal({
                hasActions: true,
                hasSimulation: true,
            });
            const dao = generateDao({ network: Network.ETHEREUM_MAINNET });
            useProposalSpy.mockReturnValue(
                generateReactQueryResultSuccess({ data: proposal }),
            );
            useDaoSpy.mockReturnValue(
                generateReactQueryResultSuccess({ data: dao }),
            );
            useSlotSingleFunctionSpy.mockReturnValue(ProposalStatus.EXECUTED);

            render(createTestComponent());

            expect(useLastSimulationSpy).toHaveBeenCalledWith(
                { urlParams: { proposalId: proposal.id } },
                { enabled: true },
            );
        });

        it('invalidates proposal query after successful simulation', async () => {
            const mutateFn = jest.fn(
                (
                    _params: unknown,
                    options?: {
                        onSuccess?: () => void;
                        onError?: () => void;
                        onSettled?: () => void;
                    },
                ) => {
                    if (options?.onSuccess) {
                        options.onSuccess();
                    }
                },
            );

            useSimulateProposalSpy.mockReturnValue({
                mutate: mutateFn,
                isPending: false,
                isError: false,
            } as Partial<
                ReturnType<typeof actionSimulationService.useSimulateProposal>
            > as ReturnType<
                typeof actionSimulationService.useSimulateProposal
            >);

            const proposal = generateProposal({
                id: 'test-proposal',
                hasActions: true,
            });
            const dao = generateDao({ network: Network.ETHEREUM_MAINNET });
            useProposalSpy.mockReturnValue(
                generateReactQueryResultSuccess({ data: proposal }),
            );
            useDaoSpy.mockReturnValue(
                generateReactQueryResultSuccess({ data: dao }),
            );
            useSlotSingleFunctionSpy.mockReturnValue(ProposalStatus.ACTIVE);

            render(
                createTestComponent({
                    daoId: 'test-dao',
                    proposalSlug: 'test-slug',
                }),
            );

            const simulateButton = screen.getByRole('button', {
                name: /simulate/i,
            });
            await userEvent.click(simulateButton);

            expect(mutateFn).toHaveBeenCalled();

            const simulationQueryKey =
                actionSimulationService.actionSimulationServiceKeys.lastSimulation(
                    {
                        urlParams: { proposalId: proposal.id },
                    },
                );
            const proposalQueryKey =
                governanceService.governanceServiceKeys.proposalBySlug({
                    urlParams: { slug: 'test-slug' },
                    queryParams: { daoId: 'test-dao' },
                });

            expect(mockInvalidateQueries).toHaveBeenCalledWith({
                queryKey: simulationQueryKey,
            });
            expect(mockInvalidateQueries).toHaveBeenCalledWith({
                queryKey: proposalQueryKey,
            });
        });
    });
});
