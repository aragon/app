'use client';

import {
    ActionSimulation,
    AlertCard,
    CardCollapsible,
    ChainEntityType,
    DateFormat,
    DefinitionList,
    formatterUtils,
    type IProposalActionsFooterDropdownItem,
    ProposalActions,
    ProposalStatus,
    proposalStatusToTagVariant,
    Tag,
    useGukModulesContext,
} from '@aragon/gov-ui-kit';
import { useQueryClient } from '@tanstack/react-query';
import { useEnsName } from '@/modules/ens';
import { ProposalExecutionStatus } from '@/modules/governance/components/proposalExecutionStatus';
import { proposalActionsImportExportUtils } from '@/modules/governance/utils/proposalActionsImportExportUtils';
import { useWorkspaceAccountBreadcrumb } from '@/modules/workspace/hooks/useWorkspaceAccountBreadcrumb';
import {
    type IWorkspaceUrlParams,
    workspaceUrlUtils,
} from '@/modules/workspace/utils/workspaceUrlUtils';
import { AragonBackendServiceError } from '@/shared/api/aragonBackendService';
import { useDao } from '@/shared/api/daoService';
import { Page } from '@/shared/components/page';
import { PluginSingleComponent } from '@/shared/components/pluginSingleComponent';
import { ResourceLink } from '@/shared/components/resourceLink';
import { SafeDocumentParser } from '@/shared/components/SafeDocumentParser';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useDaoChain } from '@/shared/hooks/useDaoChain';
import { useIsMounted } from '@/shared/hooks/useIsMounted';
import { useSlotSingleFunction } from '@/shared/hooks/useSlotSingleFunction';
import { daoUtils } from '@/shared/utils/daoUtils';
import {
    actionSimulationServiceKeys,
    useLastSimulation,
    useSimulateProposal,
} from '../../api/actionSimulationService';
import {
    governanceServiceKeys,
    type IProposal,
    useProposalActions,
    useProposalBySlug,
} from '../../api/governanceService';
import { ProposalActionsItem } from '../../components/proposalActionsItem';
import { ProposalVotingTerminal } from '../../components/proposalVotingTerminal';
import { GovernanceSlotId } from '../../constants/moduleSlots';
import { useNormalizedProposalActions } from '../../hooks/useNormalizedProposalActions';
import { proposalActionUtils } from '../../utils/proposalActionUtils';
import {
    ProposalMetadataStatus,
    proposalUtils,
} from '../../utils/proposalUtils';

export interface IDaoProposalDetailsPageClientProps {
    /**
     * ID of the DAO.
     */
    daoId: string;
    /**
     * The slug of the proposal.
     */
    proposalSlug: string;
    /**
     * Workspace selection of the page, set when the page runs inside a workspace. The breadcrumbs then lead to the
     * workspace proposals instead of the DAO ones.
     */
    workspaceParams?: IWorkspaceUrlParams;
}

// Matching proposal actions cannot be simulated again within 10 minutes.
const actionSimulationLimitMillis = 10 * 60 * 1000;

export const DaoProposalDetailsPageClient: React.FC<
    IDaoProposalDetailsPageClientProps
> = (props) => {
    const { daoId, proposalSlug, workspaceParams } = props;

    const { t } = useTranslations();
    const { copy } = useGukModulesContext();
    const queryClient = useQueryClient();

    const proposalUrlParams = { slug: proposalSlug };
    const proposalParams = {
        urlParams: proposalUrlParams,
        queryParams: { daoId },
    };
    const { data: proposal } = useProposalBySlug(proposalParams);

    const daoParams = { id: daoId };
    const { data: dao } = useDao({ urlParams: daoParams });

    const accountBreadcrumb = useWorkspaceAccountBreadcrumb({
        dao,
        workspaceParams,
    });

    const { networkDefinition, buildEntityUrl, chainId } = useDaoChain({
        network: proposal?.network,
    });
    const { tenderlySupport } = networkDefinition ?? {};

    const proposalStatus = useSlotSingleFunction<IProposal, ProposalStatus>({
        params: proposal!,
        slotId: GovernanceSlotId.GOVERNANCE_PROCESS_PROPOSAL_STATUS,
        pluginId: proposal?.pluginInterfaceType ?? '',
    })!;

    const { data: actionData } = useProposalActions(
        { urlParams: { id: proposal?.id as string } },
        {
            enabled: proposal != null,
            refetchInterval: ({ state }) =>
                state.data?.decoding ? 2000 : false,
        },
    );
    const actionsCount =
        actionData?.rawActions?.length ?? actionData?.actions?.length ?? 0;

    const isSimulationSupportedByStatus = [
        ProposalStatus.ACTIVE,
        ProposalStatus.ADVANCEABLE,
        ProposalStatus.PENDING,
        ProposalStatus.EXECUTABLE,
    ].includes(proposalStatus);

    const showActionSimulation =
        proposal?.hasActions &&
        tenderlySupport &&
        isSimulationSupportedByStatus;

    const {
        data: lastSimulation,
        isError: isLastSimulationError,
        error: lastSimulationError,
    } = useLastSimulation(
        { urlParams: { proposalId: proposal?.id as string } },
        { enabled: !!proposal?.hasSimulation },
    );

    const {
        mutate: simulateProposal,
        isPending: isSimulationLoading,
        isError: hasSimulationFailed,
        error: simulateProposalError,
    } = useSimulateProposal();

    const { data: creatorEnsName } = useEnsName(proposal?.creator.address);

    // Dates are formatted in the viewer's timezone while the server renders in UTC —
    // render them only after mount to avoid a hydration mismatch.
    const isMounted = useIsMounted();

    const proposalActions = proposalActionUtils.resolveActions(
        actionData?.actions ?? [],
        actionData?.rawActions,
        proposal?.creator.address,
    );

    const normalizedProposalActions = useNormalizedProposalActions({
        actions: proposalActions,
        daoId,
    });

    if (proposal == null || dao == null) {
        return null;
    }

    const isLastSimulationNotFoundError =
        AragonBackendServiceError.isNotFoundError(lastSimulationError);

    const handleSimulateProposalSuccess = () => {
        const urlParams = { proposalId: proposal.id };
        const simulationQueryKey = actionSimulationServiceKeys.lastSimulation({
            urlParams,
        });
        const proposalQueryKey =
            governanceServiceKeys.proposalBySlug(proposalParams);
        void queryClient.invalidateQueries({ queryKey: simulationQueryKey });
        void queryClient.invalidateQueries({ queryKey: proposalQueryKey });
    };

    const handleSimulateProposal = () => {
        const urlParams = { proposalId: proposal.id };
        simulateProposal(
            { urlParams },
            { onSuccess: handleSimulateProposalSuccess },
        );
    };

    const {
        blockTimestamp,
        creator,
        transactionHash,
        summary,
        description,
        resources,
    } = proposal;

    const formattedCreationDate = isMounted
        ? formatterUtils.formatDate(blockTimestamp * 1000, {
              format: DateFormat.YEAR_MONTH_DAY,
          })
        : '-';

    const creatorLink = buildEntityUrl({
        type: ChainEntityType.ADDRESS,
        id: creator.address,
    });
    const creationBlockLink = buildEntityUrl({
        type: ChainEntityType.TRANSACTION,
        id: transactionHash,
    });

    const statusTag = {
        label: copy.proposalDataListItemStatus.statusLabel[proposalStatus],
        variant: proposalStatusToTagVariant[proposalStatus],
    };

    const metadataStatus = proposalUtils.getMetadataStatus(proposal);
    const hasStandardMetadata =
        metadataStatus === ProposalMetadataStatus.STANDARD;

    const proposalsUrl =
        workspaceParams == null
            ? daoUtils.getDaoUrl(dao, 'proposals')
            : workspaceUrlUtils.getSectionUrl('proposals', workspaceParams);
    const pageBreadcrumbs = [
        ...(accountBreadcrumb == null ? [] : [accountBreadcrumb]),
        {
            href: proposalsUrl,
            label: t(
                'app.governance.daoProposalDetailsPage.header.breadcrumb.proposals',
            ),
        },
        { label: proposalSlug.toUpperCase() },
    ];

    const isStaleRun = lastSimulation?.matchesCurrentActions === false;
    const canSimulate =
        lastSimulation == null ||
        isStaleRun ||
        Date.now() - lastSimulation.runAt > actionSimulationLimitMillis;

    const processedLastSimulation = lastSimulation
        ? { ...lastSimulation, timestamp: lastSimulation.runAt }
        : undefined;
    let simulationErrorContext: string | undefined;
    if (hasSimulationFailed) {
        simulationErrorContext = 'simulationError';
        if (
            AragonBackendServiceError.isSimulationBudgetError(
                simulateProposalError,
            )
        ) {
            simulationErrorContext = 'simulationLimitReached';
        } else if (
            AragonBackendServiceError.isSimulationUnavailableError(
                simulateProposalError,
            )
        ) {
            simulationErrorContext = 'simulationUnavailable';
        }
    } else if (isLastSimulationError && !isLastSimulationNotFoundError) {
        simulationErrorContext = 'lastSimulationError';
    } else if (isStaleRun) {
        simulationErrorContext = 'staleSimulation';
    }
    const simulationError =
        simulationErrorContext == null
            ? undefined
            : t(
                  `app.governance.daoProposalDetailsPage.main.actions.${simulationErrorContext}`,
              );

    const proposalActionsDropdownItems: IProposalActionsFooterDropdownItem[] = [
        {
            label: t(
                'app.governance.daoProposalDetailsPage.main.actions.downloadAsJSON',
            ),
            onClick: () =>
                proposalActionsImportExportUtils.downloadActionsAsJSON(
                    proposalActions,
                    `proposal-${proposalSlug}-actions.json`,
                ),
        },
    ];

    return (
        <>
            <Page.Header
                breadcrumbs={pageBreadcrumbs}
                breadcrumbsTag={statusTag}
                description={summary || undefined}
                title={proposalUtils.getDisplayTitle(proposal, proposalSlug)}
            />
            <Page.Content>
                <Page.Main>
                    {!hasStandardMetadata && (
                        <AlertCard
                            message={t(
                                `app.governance.daoProposalDetailsPage.main.metadataAlert.${metadataStatus}`,
                            )}
                            variant="warning"
                        >
                            {metadataStatus ===
                                ProposalMetadataStatus.NON_STANDARD && (
                                <code className="mt-tight--fixed-8 block rounded-lg bg-surface-secondary px-inset-item-flat py-inset-item-flat type-body-compact--component-note type-mono break-all text-surface-primary">
                                    {proposal.metadataUri}
                                </code>
                            )}
                        </AlertCard>
                    )}
                    {description && (
                        <Page.MainSection
                            title={t(
                                'app.governance.daoProposalDetailsPage.main.description.header',
                            )}
                        >
                            <CardCollapsible
                                buttonLabelClosed={t(
                                    'app.governance.daoProposalDetailsPage.main.description.readMore',
                                )}
                                buttonLabelOpened={t(
                                    'app.governance.daoProposalDetailsPage.main.description.readLess',
                                )}
                            >
                                <SafeDocumentParser
                                    document={description}
                                    immediatelyRender={false}
                                />
                            </CardCollapsible>
                        </Page.MainSection>
                    )}
                    <Page.MainSection
                        title={t(
                            'app.governance.daoProposalDetailsPage.main.voting',
                        )}
                    >
                        <PluginSingleComponent
                            daoId={daoId}
                            Fallback={ProposalVotingTerminal}
                            pluginId={proposal.pluginInterfaceType}
                            proposal={proposal}
                            slotId={
                                GovernanceSlotId.GOVERNANCE_PROPOSAL_VOTING_TERMINAL
                            }
                            status={proposalStatus}
                        />
                    </Page.MainSection>
                    <Page.MainSection
                        title={t(
                            'app.governance.daoProposalDetailsPage.main.actions.header',
                        )}
                    >
                        {showActionSimulation && (
                            <ActionSimulation
                                error={simulationError}
                                isEnabled={canSimulate}
                                isLoading={isSimulationLoading}
                                lastSimulation={processedLastSimulation}
                                onSimulate={handleSimulateProposal}
                                totalActions={actionsCount}
                            />
                        )}
                        <ProposalActions.Root
                            actionsCount={actionsCount}
                            isLoading={actionData?.decoding}
                        >
                            <ProposalActions.Container emptyStateDescription="">
                                {normalizedProposalActions.map(
                                    (action, index) => (
                                        <ProposalActionsItem
                                            action={action}
                                            chainId={chainId}
                                            daoId={daoId}
                                            // biome-ignore lint/suspicious/noArrayIndexKey: actions have no id and are never reordered
                                            key={index}
                                        />
                                    ),
                                )}
                            </ProposalActions.Container>
                            <ProposalActions.Footer
                                dropdownItems={
                                    normalizedProposalActions.length > 0
                                        ? proposalActionsDropdownItems
                                        : undefined
                                }
                            >
                                {normalizedProposalActions.length > 0 && (
                                    <ProposalExecutionStatus
                                        daoId={daoId}
                                        proposal={proposal}
                                    />
                                )}
                            </ProposalActions.Footer>
                        </ProposalActions.Root>
                    </Page.MainSection>
                </Page.Main>
                <Page.Aside>
                    <Page.AsideCard
                        data-testid="proposal-details-container"
                        title={t(
                            'app.governance.daoProposalDetailsPage.aside.details.title',
                        )}
                    >
                        <DefinitionList.Container>
                            <DefinitionList.Item
                                copyValue={proposal.proposalIndex}
                                term={t(
                                    'app.governance.daoProposalDetailsPage.aside.details.onChainId',
                                )}
                            >
                                <p className="truncate text-surface-secondary">
                                    {proposal.proposalIndex}
                                </p>
                            </DefinitionList.Item>
                            <DefinitionList.Item
                                term={t(
                                    'app.governance.daoProposalDetailsPage.aside.details.id',
                                )}
                            >
                                <p className="truncate text-surface-secondary">
                                    {proposalSlug.toUpperCase()}
                                </p>
                            </DefinitionList.Item>
                            <DefinitionList.Item
                                copyValue={
                                    creatorEnsName != null
                                        ? creator.address
                                        : undefined
                                }
                                link={{
                                    href: creatorLink,
                                    isOnchainEntity: true,
                                }}
                                term={t(
                                    'app.governance.daoProposalDetailsPage.aside.details.creator',
                                )}
                            >
                                {creatorEnsName ?? creator.address}
                            </DefinitionList.Item>
                            <DefinitionList.Item
                                link={{
                                    href: creationBlockLink,
                                    textClassName: 'first-letter:capitalize',
                                }}
                                term={t(
                                    'app.governance.daoProposalDetailsPage.aside.details.published',
                                )}
                            >
                                {formattedCreationDate}
                            </DefinitionList.Item>
                            <DefinitionList.Item
                                term={t(
                                    'app.governance.daoProposalDetailsPage.aside.details.status',
                                )}
                            >
                                <Tag
                                    className="w-fit"
                                    label={statusTag.label}
                                    variant={statusTag.variant}
                                />
                            </DefinitionList.Item>
                        </DefinitionList.Container>
                    </Page.AsideCard>
                    {resources.length > 0 && (
                        <Page.AsideCard
                            title={t(
                                'app.governance.daoProposalDetailsPage.aside.links.title',
                            )}
                        >
                            <div className="flex flex-col gap-group">
                                {resources.map((resource) => (
                                    <ResourceLink
                                        isExternal={true}
                                        key={resource.url}
                                        name={resource.name}
                                        url={resource.url}
                                    />
                                ))}
                            </div>
                        </Page.AsideCard>
                    )}
                </Page.Aside>
            </Page.Content>
        </>
    );
};
