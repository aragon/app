# To do for Evan: consolidate the design tokens

From sio, 17 December 2026, final version. Branch `aragon-design-tokens-sio`. This is the work list after the review:
hand it to Claude step by step, each phase in its own PR. Background and reasoning: `09-changes-for-evan.md` (what the
branch changes, in order), `10-typography-roles.md` (every type role), `07-spacing-simplified.md` (the spacing step
model), `12-colour-roles.md` (every colour role, Today vs v3 sio), `13-surfaces.md` (shadows, radii, borders),
`14-motion-and-sidebar.md` (motion tiers), `15-dark-v3-sio.md` (the dark theme and its APCA audit). The tables below
are generated from the token sources and the code of this branch; recount before you start, `main` moves.

**What the previews are:** everything visual sits behind four debug-panel previews, so Today stays as it is until a
phase below makes it the default: Colour theme › "Next v3 sio" and "Dark v3 sio", Typography › "Next v3 sio",
Spacing › "Sio – Updated".

**What already reaches Today:** the component work of the review (kit and app, listed in `09`): roles instead of
primitive classes (radius, shadows by elevation, `transition-state`/`-motion`), baseline alignment of rows and
headers, accordion, alert card, tooltip, tabs, member card, empty state, toggles, list rows, the "All accounts"
avatar, the permissions header, `FooterInfo` for every note under a button, page rhythm. Most keep Today's values
through the role defaults; where a change is visible in Today, `09` says so.

## Phase 0: review and merge this branch

- [ ] Compare the four previews against Today on dashboard, proposals (list and detail), transactions, assets, members,
      settings, permissions, and in Storybook (toolbar: colour theme, typography, spacing).
- [ ] Read the kit changeset (`.changeset/gov-ui-kit-sio-typography-preview.md`, patch) and the app changeset
      (`.changeset/app-sio-typography-preview.md`): they list every change that ships. Decide whether the kit part is a
      minor rather than a patch (new roles and utilities: `rounded-*` roles, `shadow-raised*`/`overlay*`/`modal*`,
      `transition-state`/`-motion`, `gradient-body-to-b`, `border-surface-selected-tab`, the 6px radius primitive
      `radius.base`, `hasArrow` on `Tooltip`, optional `name` on `ProposalVoting.Container`). Visible in Today too: tags
      and the wallet button are no longer pills, tooltips and popovers keep 8px to the window edge.
- [ ] Merge (merge commit; registry and selection guide are current, stale count 124).

## Phase 1: typography, make "Next v3 sio" the default

The values move, no class changes yet. Visible change for everyone.

- [ ] Ship Inter Variable in the kit (`src/theme/fonts/`, from `inter-ui/variable/InterVariable.woff2`, SIL OFL 1.1)
      and point `font.family.sans` in `primitives.tokens.json` to it; Manrope and the Sora / Inter Display preview
      faces go. Decide whether external npm consumers get the face from the kit or load it themselves.
- [ ] Copy every role of `modes/typography.next-v3-sio.tokens.json` into `typography.tokens.json` (sizes as
      `font.size.*` primitives; add `2rem` = 32 to `font.size` if you want it named; weight 500 as a new
      `font.weight.medium`). One line height per size; line heights stay unitless.
- [ ] Set every exception to the values of the role it follows in the preview (its own prefix, or the role a rule in
      `typography.config.json`, entry `next-v3-sio`, names; column "Replace with" below), so Phase 2 changes nothing
      visible.
- [ ] Set `antialiased` once on the root layout (as the preview does), add `font-synthesis: none` and `text-wrap: balance` on the title roles in `src/theme/tokens/typeRoles.css`
      (emil-typography audit).
- [ ] Tabular figures where numbers are compared or update: build `font-variant-numeric: tabular-nums` into the `stat`
      role and set `type-numeric` on amount columns, vote counts and countdowns (5 places today); running text keeps
      proportional figures, and `type-mono` stays for addresses, hashes and calldata.
- [ ] Delete the preview modes `next`, `next-v2`, `next-v3-sio` once nobody compares any more.
- [ ] `pnpm tokens:generate`, `pnpm test`, kit changeset (minor: values change, classes stay).

## Phase 2: typography, one class per kind of text (DRY)

Every class below is replaced by its target role class in the code, then the old token is deleted. After Phase 1 the
values are equal, so nothing moves on screen.

- [ ] Replace each class with its target (keep variants: `md:type-control-sm` → `md:type-body-sm`). `type-strong`,
      `type-mono`, `type-numeric` stay.
- [ ] Delete from `typography.tokens.json` the roles `body-compact`, `supporting`, `label-option`, `control-sm`
      and every `type.exception.*`; delete `type.exception.*` from `app.tokens.json`. Remove them from
      `typography.config.json` and `app.config.json` if they are named there.
- [ ] Extend the Biome plugin `noPrimitiveTypography` to reject `type-<role>--<pattern>` classes, so no new
      exception comes back; update the `AGENTS.md` hard rule ("documented exception" goes).
- [ ] Registry: `pnpm --filter @aragon/gov-ui-kit build`, then
      `node packages/gov-ui-kit/design-system/component-registry/registry.mjs extract` and `check`,
      `selection-guide.mjs generate` and `check` (a changed kit file needs its new sha256 in the evidence first).
- [ ] Kit changeset **major** (published CSS classes are removed), or keep the old classes as deprecated aliases
      for one major and say so; app changeset patch. `pnpm validate:changesets`.

| Class today | Replace with | Uses | Files |
|---|---|---|---|
| `type-body-compact` | `type-body-sm` | 28 | app/modules/application/components/debugPanel/roleFlagList/roleFlagList.tsx, app/modules/application/components/roleInspector/roleFlagForm/roleFlagForm.tsx, app/modules/application/pages/tokenAliasComparePage/tokenAliasTable.tsx, app/modules/capitalFlow/dialogs/setupStrategyDialog/setupStrategyDialogDistributionBurn/setupStrategyDialogDistributionBurn.tsx, app/modules/capitalFlow/dialogs/setupStrategyDialog/setupStrategyDialogDistributionDexSwap/setupStrategyDialogDistributionDexSwap.tsx, app/modules/capitalFlow/dialogs/setupStrategyDialog/setupStrategyDialogDistributionFixed/setupStrategyDialogDistributionFixed.tsx, app/modules/capitalFlow/dialogs/setupStrategyDialog/setupStrategyDialogDistributionGauge/setupStrategyDialogDistributionGauge.tsx, app/modules/capitalFlow/dialogs/setupStrategyDialog/setupStrategyDialogDistributionStream/setupStrategyDialogDistributionStream.tsx, app/modules/capitalFlow/dialogs/setupStrategyDialog/setupStrategyDialogDistributionUniswap/setupStrategyDialogDistributionUniswap.tsx, app/modules/createDao/components/createProcessForm/createProcessFormGovernance/fields/governanceStagesField/governanceStagesField.tsx, app/shared/components/ctaCard/ctaCard.tsx, app/shared/components/policyDataListItem/policyDataListItem.tsx, app/shared/components/processDataListItem/processDataListItem.tsx, kit/core/components/alerts/alertCard/alertCard.tsx, kit/core/components/forms/inputContainer/inputContainer.tsx |
| `type-supporting` | `type-body-sm` | 33 | app/modules/application/components/footer/footer.tsx, app/modules/application/components/roleInspector/roleInspectorLabel/roleInspectorLabel.test.tsx, app/modules/application/utils/roleInspectorUtils/roleInspectorUtils.test.ts, app/modules/workspace/dialogs/workspaceAliasDialog/workspaceAliasDialog.tsx, app/plugins/lockToVotePlugin/components/lockToVoteProposalVotingSummary/lockToVoteProposalVotingSummary.tsx, app/plugins/multisigPlugin/components/multisigProposalVotingSummary/multisigProposalVotingSummary.tsx, app/plugins/safeMultisigPlugin/components/safeMultisigProposalVotingSummary/safeMultisigProposalVotingSummary.tsx, app/plugins/tokenPlugin/components/tokenProposalVotingSummary/tokenProposalVotingSummary.tsx, app/shared/components/forms/networkInput/networkInput.tsx, app/shared/components/governanceBodyInfo/governanceBodyInfo.tsx, app/shared/components/transactionStatus/transactionStatusInfo/transactionStatusInfo.tsx, app/shared/components/transactionStatus/transactionStatusStep/transactionStatusStep.tsx, chat/components/createTicketCard/createTicketCard.tsx, kit/core/components/dataList/dataListFilter/dataListFilterStatus.tsx, kit/core/components/heading/heading.tsx, kit/core/components/states/emptyState/emptyState.tsx, kit/core/components/tag/tag.tsx, kit/modules/components/asset/assetDataListItem/assetDataListItemStructure/assetDataListItemStructure.tsx, kit/modules/components/asset/assetTransfer/assetTransfer.tsx, kit/modules/components/dao/daoDataListItem/daoDataListItemStructure/daoDataListItemStructure.tsx, kit/modules/components/member/memberDataListItem/memberDataListItemStructure/memberDataListItemStructure.tsx, kit/modules/components/proposal/proposalDataListItem/proposalDataListItemStatus/proposalDataListItemStatus.tsx, kit/modules/components/proposal/proposalDataListItem/proposalDataListItemStructure/proposalDataListItemStructure.tsx, kit/modules/components/proposal/proposalVoting/proposalVotingProgress/proposalVotingProgressItem.tsx, kit/modules/components/transaction/transactionDataListItem/transactionDataListItemStructure/transactionDataListItemStructure.tsx, kit/modules/components/vote/voteDataListItem/voteDataListItemStructure/voteDataListItemStructure.tsx, kit/modules/components/vote/voteProposalDataListItem/voteProposalDataListItemStructure/voteProposalDataListItemStructure.tsx |
| `type-label-option` | `type-body-sm` | 3 | app/plugins/tokenPlugin/components/tokenSubmitVote/components/tokenVotingOptionToggle.tsx, kit/core/components/forms/checkbox/checkbox.tsx, kit/core/components/forms/switch/switch.tsx |
| `type-control-sm` | `type-body-sm` | 11 | app/modules/application/pages/landingPage/landingPage.tsx, app/modules/workspace/dialogs/workspaceSelectAccountDialog/workspaceSelectAccountDialogItem.tsx, kit/core/components/button/button.tsx |
| `type-supporting--inline-alert` | `type-body-sm` | 1 | kit/core/components/alerts/alertInline/alertInline.tsx |
| `type-title-group--alert` | `type-title-group` | 1 | kit/core/components/alerts/alertCard/alertCard.tsx |
| `type-label-option--radio` | `type-body-sm` | 1 | kit/core/components/forms/radio/radio.tsx |
| `type-title-item--compact-list` | `type-title-item` | 2 | kit/modules/components/addressPair/addressPairItem/addressPairItem.tsx, kit/modules/components/asset/assetTransfer/assetTransfer.tsx |
| `type-supporting--row-value` | `type-body-sm` | 7 | app/modules/workspace/components/workspaceListItemSummary/workspaceListItemSummary.tsx, app/plugins/gaugeVoterPlugin/components/gaugeVoterLockList/gaugeVoterLockListItem.tsx, app/shared/components/governanceBodyInfo/governanceBodyInfo.tsx, kit/modules/components/asset/assetDataListItem/assetDataListItemStructure/assetDataListItemStructure.tsx, kit/modules/components/proposal/proposalVoting/proposalVotingProgress/proposalVotingProgressItem.tsx, kit/modules/components/transaction/transactionDataListItem/transactionDataListItemStructure/transactionDataListItemStructure.tsx |
| `type-stat--summary-card` | `type-stat` | 1 | kit/core/components/cards/cardSummary/cardSummary.tsx |
| `type-supporting--detail-value` | `type-body-sm` | 12 | app/actions/core/updateMetadata/updateMetadataActionDetails.tsx, app/modules/capitalFlow/components/simulationFlowVisualization/simulationFlowVisualizationItem.tsx, app/modules/governance/dialogs/walletConnectActionDialog/walletConnectActionDialogListener.tsx, app/plugins/gaugeVoterPlugin/components/gaugeVoterExitQueue/gaugeVoterExitQueueFeeCalculation/gaugeVoterExitQueueFeeCalculation.tsx, app/shared/components/transactionStatus/transactionStatusStep/transactionStatusStep.tsx, app/shared/components/wizards/wizardPage/wizardPageContainer/wizardPageContainerProgress.tsx, kit/core/components/cards/cardSummary/cardSummary.tsx |
| `type-caption--footnote` | `type-caption` | 3 | app/modules/application/components/footer/footer.tsx, kit/core/components/dataList/dataListPagination/dataListPagination.tsx |
| `type-control--list-action` | `type-control` | 1 | kit/core/components/dataList/dataListActionItem/dataListActionItem.tsx |
| `type-control--stepped-nav` | `type-control` | 1 | kit/core/components/breadcrumbs/breadcrumbs.tsx |
| `type-control--tall-line` | `type-control` | 6 | app/modules/application/components/navigations/navigationSidebarAccount/navigationSidebarAccount.tsx, app/modules/application/pages/landingPage/landingPage.tsx, app/modules/workspace/components/workspaceAccountSelector/workspaceAccountSelector.tsx, app/modules/workspace/components/workspaceMenuItem/workspaceMenuItem.tsx, app/shared/components/forms/autocompleteInput/autocompleteInputItem.tsx, kit/core/components/forms/textArea/textArea.tsx |
| `type-supporting--body-size` | `type-body` | 10 | app/modules/application/dialogs/userDialog/userDialog.tsx, app/modules/capitalFlow/components/dispatchPanel/dispatchPanel.tsx, app/modules/capitalFlow/dialogs/dispatchDialog/dispatchDialog.tsx, app/modules/capitalFlow/dialogs/routerSelectorDialog/routerSelectorDialog.tsx, app/modules/settings/components/executeSelectorConditionSlot/allowedActionsList.tsx, app/modules/workspace/dialogs/workspaceRemoveAliasDialog/workspaceRemoveAliasDialog.tsx, app/modules/workspace/pages/workspaceAdminPage/workspaceAdminAddressBook.tsx, app/plugins/gaugeVoterPlugin/dialogs/gaugeVoterVoteDialog/gaugeVoterVoteDialogFooter/gaugeVoterVoteDialogFooter.tsx, app/plugins/gaugeVoterPlugin/dialogs/gaugeVoterVoteDialog/gaugeVoterVoteDialogItem/gaugeVoterVoteDialogItem.tsx, kit/core/components/definitionList/definitionListItem/definitionListItem.tsx |
| `type-body--unstepped` | `type-body` | 27 | app/modules/application/components/debugPanel/roleFlagList/roleFlagList.test.tsx, app/modules/application/components/roleInspector/roleFlagForm/roleFlagForm.test.tsx, app/modules/application/components/roleInspector/roleInspector.test.tsx, app/modules/application/components/roleInspector/roleInspectorLabel/roleInspectorLabel.test.tsx, app/modules/application/dialogs/aragonProfileDialog/aragonProfileDialog.tsx, app/modules/application/dialogs/aragonProfileReleaseAlertDialog/aragonProfileReleaseAlertDialog.tsx, app/modules/application/dialogs/retryTransactionAlertDialog/retryTransactionAlertDialog.tsx, app/modules/application/pages/landingPage/landingPage.tsx, app/modules/application/utils/roleFlagUtils/roleFlagUtils.test.ts, app/modules/application/utils/roleInspectorUtils/roleInspectorUtils.test.ts, app/modules/capitalFlow/components/dispatchPanel/dispatchPanel.tsx, app/modules/capitalFlow/dialogs/dispatchDialog/dispatchDialog.tsx, app/modules/capitalFlow/dialogs/setupStrategyDialog/setupStrategyDialogDistributionMultiDispatch/setupStrategyDialogDistributionMultiDispatch.tsx, app/modules/governance/dialogs/duplicateProposalAlertDialog/duplicateProposalAlertDialog.tsx, app/modules/governance/dialogs/walletConnectActionDialog/walletConnectActionDialogListener.tsx, app/modules/settings/dialogs/uninstallPluginAlertDialog/uninstallPluginAlertDialog.tsx, app/plugins/capitalDistributorPlugin/dialogs/capitalDistributorClaimDialog/capitalDistributorClaimDialogDetails/capitalDistributorClaimDialogDetailsInfo.tsx, app/plugins/capitalDistributorPlugin/pages/capitalDistributorRewardsPage/capitalDistributorRewardsPageClient.tsx, app/plugins/gaugeVoterPlugin/pages/gaugeVoterGaugesPage/gaugeVoterGaugesPageContent.tsx, app/plugins/lockToVotePlugin/components/lockToVoteMemberPanel/lockToVoteLockForm/lockToVoteLockForm.tsx, app/plugins/tokenPlugin/components/tokenMemberPanel/tokenWrap/tokenWrapForm.tsx, app/shared/components/page/pageMainSection/pageMainSection.tsx, app/shared/components/wizardDetailsDialog/wizardDetailsDialog.tsx, kit/core/components/definitionList/definitionListItem/definitionListItem.tsx, kit/core/components/forms/textAreaRichText/textAreaRichText.tsx |
| `type-caption--definition-description` | `type-caption` | 2 | app/modules/governance/components/delegationStatsCard/delegationStatsCard.tsx, kit/core/components/definitionList/definitionListItem/definitionListItem.tsx |
| `type-body-compact--unstepped` | `type-body-sm` | 21 | app/modules/application/components/debugPanel/workspaceRegistryControls.tsx, app/modules/application/dialogs/userDialog/userDialog.tsx, app/modules/governance/components/proposalExecutionStatus/proposalExecutionStatus.tsx, app/modules/settings/components/daoPolicyDetailsInfo/daoPolicyDetailsInfo.tsx, app/modules/settings/components/daoProcessDetailsInfo/daoProcessDetailsInfo.tsx, app/modules/workspace/dialogs/workspaceWelcomeDialog/workspaceWelcomeDialog.tsx, app/plugins/gaugeVoterPlugin/components/gaugeVoterExitQueue/gaugeVoterExitQueueFeeCalculation/gaugeVoterExitQueueFeeCalculation.tsx, app/plugins/gaugeVoterPlugin/components/gaugeVoterLockList/gaugeVoterLockListItem.tsx, app/shared/components/footerInfo/footerInfo.tsx, chat/components/createTicketCard/createTicketCard.tsx, chat/components/thread/thread.tsx, kit/core/components/addressOutput/addressOutput.tsx, kit/core/components/addressOutput/valuePopover.tsx, kit/core/components/dialogs/dialog/dialogContent/dialogContent.tsx, kit/core/components/dialogs/dialog/dialogHeader/dialogHeader.tsx |
| `type-label-option--card` | `type-body-sm` | 2 | kit/core/components/forms/checkboxCard/checkboxCard.tsx, kit/core/components/forms/radioCard/radioCard.tsx |
| `type-supporting--compact-meta` | `type-body-sm` | 18 | app/daos/alchemix/components/alchemixSubmitVote/alchemixSubmitVote.tsx, app/modules/application/components/navigations/navigationWizard/navigationWizard.tsx, app/modules/application/pages/landingPage/landingPage.tsx, app/modules/capitalFlow/components/routerAddressInput/routerAddressInput.tsx, app/modules/capitalFlow/components/simulationFlowVisualization/simulationFlowVisualizationItem.tsx, app/modules/capitalFlow/dialogs/setupStrategyDialog/setupStrategyDialogDistributionMultiDispatch/setupStrategyDialogDistributionMultiDispatch.tsx, app/modules/capitalFlow/dialogs/setupStrategyDialog/setupStrategyDialogDistributionRecipients/setupStrategyDialogDistributionRecipients.tsx, app/modules/settings/components/daoHierarchy/daoHierarchy.tsx, app/modules/workspace/components/workspaceAddressRow/workspaceAddressRow.tsx, app/modules/workspace/components/workspaceTodoPreview/workspaceTodoPreviewItem.tsx, app/modules/workspace/dialogs/workspaceSelectAccountDialog/workspaceSelectAccountDialogItem.tsx, app/modules/workspace/pages/workspaceAccountSettingsPage/workspaceSafeSettingsPageClient.tsx, app/plugins/capitalDistributorPlugin/dialogs/capitalDistributorClaimDialog/capitalDistributorClaimDialogDetails/capitalDistributorClaimDialogDetailsInfo.tsx, app/shared/components/wizards/wizardPage/wizardPageStep/wizardPageStep.tsx, kit/core/components/forms/checkboxCard/checkboxCard.tsx, kit/core/components/forms/radioCard/radioCard.tsx, kit/modules/components/proposal/proposalVoting/proposalVotingStage/proposalVotingStage.tsx |
| `type-label-option--toggle` | `type-body-sm` | 1 | kit/core/components/toggles/toggle/toggle.tsx |
| `type-caption--framework-leading` | `type-body-sm` | 3 | app/shared/components/page/pageHeader/pageHeaderStat.tsx, app/shared/components/statCard/statCard.tsx |
| `type-title-item--entity-list` | `type-title-item` | 5 | kit/core/components/heading/heading.stories.tsx, kit/modules/components/dao/daoDataListItem/daoDataListItemStructure/daoDataListItemStructure.tsx, kit/modules/components/member/memberDataListItem/memberDataListItemStructure/memberDataListItemStructure.tsx, kit/modules/components/proposal/proposalDataListItem/proposalDataListItemStructure/proposalDataListItemStructure.tsx |
| `type-title-item--framework-leading` | `type-title-item` | 4 | app/modules/settings/dialogs/updateDaoContractsListDialog/updateDaoContractsCard.tsx, app/modules/settings/pages/daoPolicyDetailsPage/daoPolicyDetailsPageClient.tsx, app/plugins/gaugeVoterPlugin/components/gaugeVoterGaugeList/gaugeVoterGaugeListItemStructure.tsx, kit/modules/components/vote/voteDataListItem/voteDataListItemStructure/voteDataListItemStructure.tsx |
| `type-supporting--framework-leading` | `type-body-sm` | 15 | app/modules/safe/components/safeTransactionReviewContent/safeTransactionReviewContent.tsx, app/modules/settings/dialogs/updateDaoContractsListDialog/updateDaoContractsCard.tsx, app/modules/settings/pages/daoPolicyDetailsPage/daoPolicyDetailsPageClient.tsx, app/modules/workspace/dialogs/workspaceSelectAccountDialog/workspaceSelectAccountDialogItem.tsx, app/plugins/gaugeVoterPlugin/components/gaugeVoterGaugeList/gaugeVoterGaugeListItemStructure.tsx, app/plugins/gaugeVoterPlugin/components/gaugeVoterLockForm/gaugeVoterLockFormChart.tsx, app/plugins/gaugeVoterPlugin/components/gaugeVoterLockList/gaugeVoterLockListItem.tsx, app/shared/components/processDataListItem/processDataListItem.tsx, kit/modules/components/action/actionSimulation/actionSimulation.tsx, kit/modules/components/proposal/proposalVoting/proposalVotingBodyContent/proposalVotingBodyContent.tsx, kit/modules/components/vote/voteDataListItem/voteDataListItemStructure/voteDataListItemStructure.tsx |
| `type-caption--compact-label` | `type-caption` | 4 | app/modules/createDao/components/createProcessForm/createProcessFormGovernance/fields/governanceStagesField/governanceStagesField.tsx, app/shared/components/statCard/statCard.tsx, chat/components/markdownText/markdownText.tsx, kit/modules/components/proposal/proposalActions/proposalActionsItem/proposalActionsItem.tsx |
| `type-title-item--unstepped` | `type-title-item` | 7 | app/modules/capitalFlow/dialogs/setupStrategyDialog/setupStrategyDialogDistributionMultiDispatch/setupStrategyDialogDistributionMultiDispatch.tsx, app/modules/settings/components/daoHierarchy/daoHierarchy.tsx, app/modules/settings/components/permissionsList/permissionsListRow.tsx, kit/core/components/addressOutput/valuePopover.tsx |
| `type-title-group--voting-body` | `type-title-item` | 1 | kit/modules/components/proposal/proposalVoting/proposalVotingBodyContent/proposalVotingBodyContent.tsx |
| `type-title-item--picker-row` | `type-title-item` | 10 | app/actions/capitalDistributor/components/capitalDistributorCampaignListItem/capitalDistributorCampaignListItem.tsx, app/actions/gaugeRegistrar/components/gaugeRegistrarGaugeListItem/gaugeRegistrarGaugeListItem.tsx, app/actions/gaugeVoter/components/gaugeVoterGaugeListItem/gaugeVoterGaugeListItem.tsx, app/modules/capitalFlow/dialogs/dispatchDialog/dispatchDialog.tsx, app/modules/capitalFlow/dialogs/routerSelectorDialog/routerSelectorDialog.tsx, app/plugins/capitalDistributorPlugin/components/capitalDistributorCampaignList/capitalDistributorCampaignListItemStructure.tsx, kit/modules/components/smartContract/smartContractFunctionDataListItem/smartContractFunctionDataListItemStructure/smartContractFunctionDataListItemStructure.tsx |
| `type-body-compact--component-note` | `type-body-sm` | 14 | app/daos/cryptex/components/cryptexMembersFileDownload/cryptexMembersFileDownload.tsx, app/daos/cryptex/dialogs/cryptexMembersFileDownloadDialog/cryptexMembersFileDownloadDialog.tsx, app/daos/gaugeDistributions/components/gaugeDistributionsMembersFileDownload/gaugeDistributionsMembersFileDownload.tsx, app/daos/gaugeDistributions/dialogs/gaugeDistributionsMembersFileDownloadDialog/gaugeDistributionsMembersFileDownloadDialog.tsx, app/daos/katana/components/capitalDistributorTestMembersFileDownload.tsx, app/daos/katana/dialogs/capitalDistributorTestMembersFileDownloadDialog/capitalDistributorTestMembersFileDownloadDialog.tsx, app/modules/application/components/debugPanel/workspaceRegistryControls.tsx, app/modules/capitalFlow/components/simulationFlowVisualization/simulationFlowVisualization.tsx, app/modules/governance/pages/daoProposalDetailsPage/daoProposalDetailsPageClient.tsx, app/modules/workspace/pages/workspaceAdminPage/workspaceAdminAddressBook.tsx, chat/components/chatRequestHistory/chatRequestHistory.tsx, chat/components/markdownText/markdownText.tsx, chat/components/thread/thread.tsx, kit/modules/components/action/actionSimulation/actionSimulation.tsx |
| `type-caption--list-date` | `type-caption` | 2 | app/modules/workspace/components/workspaceListItemSummary/workspaceListItemSummary.tsx, kit/modules/components/transaction/transactionDataListItem/transactionDataListItemStructure/transactionDataListItemStructure.tsx |
| `type-title-section--inline-empty-state` | `type-title-group` | 1 | kit/core/components/states/emptyState/emptyState.tsx |
| `type-supporting--inline-empty-state` | `type-body-sm` | 1 | kit/core/components/states/emptyState/emptyState.tsx |
| `type-title-page--markdown` | `type-title-page` | 1 | kit/theme/utils/prose.css |
| `type-title-section--markdown` | `type-title-section` | 1 | kit/theme/utils/prose.css |
| `type-title-group--markdown` | `type-title-group` | 1 | kit/theme/utils/prose.css |
| `type-title-item--markdown` | `type-title-item` | 1 | kit/theme/utils/prose.css |
| `type-supporting--markdown` | `type-body-sm` | 1 | kit/theme/utils/prose.css |
| `type-caption--markdown` | `type-caption` | 1 | kit/theme/utils/prose.css |
| `type-body-compact--markdown` | `type-body-sm` | 1 | kit/theme/utils/prose.css |
| `type-body-compact--markdown-quote` | `type-body-sm` | 1 | kit/theme/utils/prose.css |
| `type-supporting--compact-detail` | `type-body-sm` | 49 | app/actions/capitalDistributor/components/capitalDistributorCampaignListItem/capitalDistributorCampaignListItem.tsx, app/actions/gaugeRegistrar/components/gaugeRegistrarGaugeListItem/gaugeRegistrarGaugeListItem.tsx, app/actions/gaugeVoter/components/gaugeVoterGaugeListItem/gaugeVoterGaugeListItem.tsx, app/actions/multisig/components/multisigChangeMembersActionDetails/multisigChangeMembersActionDetails.tsx, app/modules/application/components/navigations/navigationSidebarAccount/navigationSidebarAccount.tsx, app/modules/application/components/navigations/navigationUserMenu/navigationUserMenu.tsx, app/modules/capitalFlow/components/createPolicyForm/createPolicyFormConfigure/createPolicyStrategyDetails.tsx, app/modules/capitalFlow/components/dispatchPanel/dispatchPanel.tsx, app/modules/createDao/components/createProcessForm/createProcessFormGovernance/fields/governanceBodyField/governanceBodyDecisionItem.tsx, app/modules/createDao/components/createProcessForm/createProcessFormProposalCreation/createProcessFormProposalCreation.tsx, app/modules/dashboard/components/dashboardOnboarding/adminOnboarding.tsx, app/modules/finance/components/allAssetsStats/allAssetsStats.tsx, app/modules/finance/components/daoInfoAside/daoInfoAside.tsx, app/modules/finance/components/financeDetailsList/financeDetailsList.tsx, app/modules/finance/dialogs/depositDialog/depositDialog.tsx, app/modules/governance/components/efpCard/efpCard.tsx, app/modules/governance/components/memberLinksCard/memberLinksCard.tsx, app/modules/permissions/pages/daoPermissionsPage/daoPermissionsPageClient.tsx, app/modules/safe/components/safeTransactionReviewContent/safeTransactionReviewContent.tsx, app/modules/safe/dialogs/safeProposalTransactionDialog/safeProposalTransactionDialog.tsx, app/modules/settings/components/permissionsGraph/permissionDetailPanel.tsx, app/modules/settings/components/permissionsGraph/permissionGraphNode.tsx, app/modules/settings/components/permissionsGraph/permissionNodeDetailPanel.tsx, app/modules/settings/components/permissionsList/permissionsListHeader.tsx, app/modules/settings/components/updateDaoContracts/updateDaoContracts.tsx, app/modules/workspace/components/workspaceAccountSelector/workspaceAccountSelector.tsx, app/modules/workspace/components/workspaceMenuItem/workspaceMenuItem.tsx, app/modules/workspace/components/workspaceSafeAsideCard/workspaceSafeAsideCard.tsx, app/plugins/gaugeVoterPlugin/components/gaugeVoterExitQueue/gaugeVoterExistQueueFeeChart/gaugeVoterExitQueueFeeChart.tsx, app/plugins/gaugeVoterPlugin/components/gaugeVoterGaugeList/gaugeVoterGaugeListItemStructure.tsx, app/plugins/gaugeVoterPlugin/components/gaugeVoterVotingTerminal/gaugeVoterVotingTerminal.tsx, app/plugins/gaugeVoterPlugin/dialogs/gaugeVoterGaugeDetailsDialog/gaugeVoterGaugeDetailsDialogFooter/gaugeVoterGaugeDetailsDialogFooter.tsx, app/plugins/gaugeVoterPlugin/dialogs/gaugeVoterVoteDialog/gaugeVoterVoteDialogFooter/gaugeVoterVoteDialogFooter.tsx, app/plugins/gaugeVoterPlugin/dialogs/gaugeVoterVoteDialog/gaugeVoterVoteDialogItem/gaugeVoterVoteDialogItem.tsx, app/plugins/lockToVotePlugin/dialogs/lockToVoteLockBeforeVoteDialog/lockToVoteLockBeforeVoteDialog.tsx, app/shared/components/daoTargetIndicator/daoTargetIndicator.tsx, app/shared/components/forms/autocompleteInput/autocompleteInputGroup.tsx, app/shared/components/forms/autocompleteInput/autocompleteInputItem.tsx, chat/components/chatRequestHistory/chatRequestHistory.tsx, chat/components/createTicketCard/createTicketCard.tsx |
| `type-control--compact-value` | `type-control` | 1 | app/actions/core/permissionManager/components/permissionIdInput.tsx |
| `type-title-item--compact-card` | `type-title-item` | 7 | app/daos/alchemix/components/alchemixSubmitVote/alchemixSubmitVote.tsx, app/modules/capitalFlow/components/simulationFlowVisualization/simulationFlowVisualizationItem.tsx, app/modules/workspace/components/workspaceAddressRow/workspaceAddressRow.tsx, app/modules/workspace/components/workspaceTodoPreview/workspaceTodoPreviewItem.tsx, app/modules/workspace/dialogs/workspaceSelectAccountDialog/workspaceSelectAccountDialogItem.tsx, app/modules/workspace/dialogs/workspaceWelcomeDialog/workspaceWelcomeDialog.tsx |
| `type-body--demo-header` | `type-body` | 2 | app/daos/aragonDemo/components/aragonDemoPageHeader/aragonDemoPageHeader.tsx, app/daos/aragonDemoPolicies/components/aragonDemoPoliciesPageHeader/aragonDemoPoliciesPageHeader.tsx |
| `type-stat--dao-header` | `type-stat` | 2 | app/daos/aragonDemo/components/aragonDemoPageHeader/aragonDemoPageHeaderStat.tsx, app/daos/aragonDemoPolicies/components/aragonDemoPoliciesPageHeader/aragonDemoPoliciesPageHeaderStat.tsx |
| `type-caption--dao-header-stat` | `type-caption` | 4 | app/daos/aragonDemo/components/aragonDemoPageHeader/aragonDemoPageHeaderStat.tsx, app/daos/aragonDemoPolicies/components/aragonDemoPoliciesPageHeader/aragonDemoPoliciesPageHeaderStat.tsx |
| `type-title-group--dao-header-action-compact` | `type-title-group` | 3 | app/daos/boundless/components/boundlessPageHeader/boundlessActionText.tsx, app/daos/xmaquina/components/xmaquinaPageHeader/xmaquinaActionText.tsx |
| `type-title-group--dao-header-action` | `type-title-group` | 3 | app/daos/cryptex/components/cryptexPageHeader/cryptexActionText.tsx, app/daos/xmaquina/components/xmaquinaPageHeader/xmaquinaActionText.tsx |
| `type-body--partner-header` | `type-body` | 2 | app/daos/boundless/components/boundlessPageHeader/boundlessPageHeader.tsx, app/daos/cryptex/components/cryptexPageHeader/cryptexPageHeader.tsx |
| `type-supporting--dao-header-action` | `type-body-sm` | 1 | app/daos/xmaquina/components/xmaquinaPageHeader/xmaquinaActionText.tsx |
| `type-supporting--dao-header-action-compact` | `type-body-sm` | 3 | app/daos/boundless/components/boundlessPageHeader/boundlessActionText.tsx, app/daos/xmaquina/components/xmaquinaPageHeader/xmaquinaActionText.tsx |
| `type-body--xmaquina-header` | `type-body` | 1 | app/daos/xmaquina/components/xmaquinaPageHeader/xmaquinaPageHeader.tsx |
| `type-title-group--profile-card` | `type-title-group` | 3 | app/modules/application/components/aragonProfilePreviewCard/aragonProfilePreviewCard.tsx, app/modules/application/dialogs/userDialog/userDialog.tsx, app/modules/capitalFlow/components/simulationFlowVisualization/simulationFlowVisualization.tsx |
| `type-control-sm--framework-leading` | `type-body-sm` | 2 | chat/components/thread/thread.tsx |
| `type-caption--unstepped` | `type-caption` | 19 | app/modules/application/components/footer/footerContent.tsx, app/modules/safe/components/safeTransactionReviewContent/safeTransactionReviewContent.tsx, app/modules/settings/components/permissionsGraph/permissionDetailPanel.tsx, app/modules/settings/components/permissionsGraph/permissionGraphNode.tsx, app/plugins/gaugeVoterPlugin/components/gaugeVoterExitQueue/gaugeVoterExistQueueFeeChart/gaugeVoterExitQueueFeeChart.tsx, app/plugins/gaugeVoterPlugin/components/gaugeVoterLockForm/gaugeVoterLockFormChart.tsx, app/plugins/gaugeVoterPlugin/dialogs/gaugeVoterVoteDialog/gaugeVoterVoteDialogContent/gaugeVoterVoteDialogContent.tsx, app/shared/components/forms/numberProgressInput/numberProgressInput.tsx, chat/components/chatHeader/chatHeader.tsx, chat/components/createTicketCard/createTicketCard.tsx, chat/components/markdownText/markdownText.tsx, chat/components/thread/thread.tsx |
| `type-title-page--wizard-nav` | `type-title-page` | 1 | app/modules/application/components/navigations/navigationWizard/navigationWizard.tsx |
| `type-control--workspace-switcher` | `type-control` | 1 | app/modules/application/components/navigations/navigationWorkspace/navigationWorkspace.tsx |
| `type-body-compact--dialog-lead` | `type-body-sm` | 0 | – (unused: delete) |
| `type-body-compact--dialog-note` | `type-body-sm` | 1 | app/modules/capitalFlow/dialogs/dispatchDialog/dispatchSimulationDialog.tsx |
| `type-title-group--profile-card-address` | `type-title-group` | 1 | app/modules/application/dialogs/userDialog/userDialog.tsx |
| `type-label--router` | `type-label` | 1 | app/modules/capitalFlow/components/routerAddressInput/routerAddressInput.tsx |
| `type-supporting--cryptex-header` | `type-body-sm` | 2 | app/daos/cryptex/components/cryptexPageHeader/cryptexActionText.tsx |
| `type-control--dao-name` | `type-control` | 1 | app/modules/application/components/navigations/navigationDao/navigationDao.tsx |
| `type-control--dao-name-wide` | `type-control` | 1 | app/modules/application/components/navigations/navigationDao/navigationDao.tsx |
| `type-supporting--sm-step-label` | `type-body-sm` | 3 | app/modules/application/components/navigations/navigationDao/navigationDao.tsx, app/plugins/capitalDistributorPlugin/components/capitalDistributorCampaignList/capitalDistributorCampaignListItemStructure.tsx |
| `type-supporting--sm-step-label-wide` | `type-body-sm` | 3 | app/modules/application/components/navigations/navigationDao/navigationDao.tsx, app/plugins/capitalDistributorPlugin/components/capitalDistributorCampaignList/capitalDistributorCampaignListItemStructure.tsx |
| `type-title-group--compact` | `type-title-group` | 2 | app/modules/capitalFlow/dialogs/dispatchDialog/dispatchSimulationDialog.tsx, app/shared/components/forms/autocompleteInput/autocompleteInputGroup.tsx |
| `type-title-group--wizard-intro` | `type-title-group` | 1 | app/modules/createDao/components/createProcessForm/createProcessFormGovernance/fields/governanceStagesField/governanceStagesField.tsx |
| `type-title-item--stage-card` | `type-title-item` | 1 | app/modules/createDao/components/createProcessForm/createProcessFormGovernance/fields/governanceStagesField/governanceStagesFieldItem.tsx |
| `type-body--framework-leading` | `type-body-lg` | 2 | app/modules/dashboard/components/dashboardOnboarding/adminOnboarding.tsx, app/shared/components/page/pageHeader/pageHeader.tsx |
| `type-body--explore-hero` | `type-body` | 1 | app/modules/explore/pages/exploreDaosPage/exploreDaosPageClient.tsx |
| `type-body-compact--transaction-review` | `type-body-sm` | 4 | app/modules/safe/components/safeTransactionReviewContent/safeTransactionReviewContent.tsx, app/shared/components/transactionStatus/transactionStatusContainer/transactionStatusContainer.tsx |
| `type-supporting--framework-leading-large` | `type-body-sm` | 5 | app/modules/settings/dialogs/updateDaoContractsListDialog/updateDaoContractsCard.tsx, app/modules/settings/pages/daoPolicyDetailsPage/daoPolicyDetailsPageClient.tsx, app/plugins/gaugeVoterPlugin/components/gaugeVoterGaugeList/gaugeVoterGaugeListItemStructure.tsx |
| `type-title-item--document-default` | `type-title-item` | 2 | app/modules/settings/components/executeSelectorConditionSlot/allowedActionsList.tsx, app/plugins/gaugeVoterPlugin/dialogs/gaugeVoterVoteDialog/gaugeVoterVoteDialogItem/gaugeVoterVoteDialogItem.tsx |
| `type-supporting--column-heading` | `type-body-sm` | 4 | app/plugins/gaugeVoterPlugin/components/gaugeVoterGaugeList/gaugeVoterGaugeListHeading.tsx |
| `type-caption--column-heading` | `type-caption` | 2 | app/plugins/gaugeVoterPlugin/components/gaugeVoterGaugeList/gaugeVoterGaugeListItemStructure.tsx |
| `type-stat--chart` | `type-stat` | 1 | app/plugins/gaugeVoterPlugin/components/gaugeVoterExitQueue/gaugeVoterExistQueueFeeChart/gaugeVoterExitQueueFeeChart.tsx |
| `type-stat--voting-terminal` | `type-stat` | 2 | app/plugins/gaugeVoterPlugin/components/gaugeVoterVotingTerminal/gaugeVoterVotingTerminal.tsx |
| `type-caption--voting-terminal` | `type-caption` | 2 | app/plugins/gaugeVoterPlugin/components/gaugeVoterVotingTerminal/gaugeVoterVotingTerminal.tsx |
| `type-supporting--sm-step-value` | `type-body-sm` | 2 | app/plugins/capitalDistributorPlugin/components/capitalDistributorCampaignList/capitalDistributorCampaignListItemStructure.tsx |
| `type-supporting--sm-step-value-wide` | `type-body-sm` | 2 | app/plugins/capitalDistributorPlugin/components/capitalDistributorCampaignList/capitalDistributorCampaignListItemStructure.tsx |
| `type-supporting--indicator-xs` | `type-body-sm` | 1 | app/shared/components/daoTargetIndicator/daoTargetIndicator.tsx |
| `type-caption--input-hint` | `type-caption` | 2 | app/shared/components/forms/numberProgressInput/numberProgressInput.tsx, app/shared/components/keyboardShortcut/keyboardShortcut.tsx |
| `type-title-item--chat` | `type-title-item` | 1 | chat/components/chatRequestHistory/chatRequestHistory.tsx |
| `type-caption--chat-note` | `type-caption` | 5 | chat/components/createTicketCard/createTicketCard.tsx, chat/components/thread/thread.tsx |
| `type-title-page--chat-markdown` | `type-title-page` | 1 | chat/components/markdownText/markdownText.tsx |
| `type-title-section--chat-markdown` | `type-title-section` | 1 | chat/components/markdownText/markdownText.tsx |
| `type-title-group--chat-markdown` | `type-title-group` | 1 | chat/components/markdownText/markdownText.tsx |
| `type-title-item--chat-markdown` | `type-title-item` | 1 | chat/components/markdownText/markdownText.tsx |
| `type-supporting--chat-markdown` | `type-body-sm` | 1 | chat/components/markdownText/markdownText.tsx |
| `type-control-sm--chat` | `type-body-sm` | 1 | chat/components/thread/thread.tsx |
| `type-body-compact--chat-message` | `type-body-sm` | 3 | chat/components/markdownText/markdownText.tsx, chat/components/thread/thread.tsx |
| `type-title-section--network-groups` | `type-title-section` | 2 | app/modules/createDao/components/createDaoForm/createDaoFormNetwork/createDaoFormNetwork.tsx |
| `type-title-page--gate-prompt` | `type-title-page` | 0 | – (unused: delete) |
| `type-title-section--explore` | `type-title-section` | 2 | app/modules/explore/components/exploreSection/exploreSection.tsx, app/modules/explore/pages/exploreDaosPage/exploreDaosPageClient.tsx |
| `type-title-page--onboarding` | `type-title-page` | 2 | app/modules/dashboard/components/dashboardOnboarding/adminOnboarding.tsx, app/modules/dashboard/components/dashboardOnboarding/nonAdminOnboarding.tsx |
| `type-stat--stat-card` | `type-stat` | 1 | app/shared/components/statCard/statCard.tsx |
| `type-title-group--cta-card` | `type-title-group` | 1 | app/shared/components/ctaCard/ctaCard.tsx |
| `type-title-group--cta-card-compact` | `type-title-group` | 1 | app/shared/components/ctaCard/ctaCard.tsx |
| `type-title-group--small-panel` | `type-title-group` | 2 | app/plugins/capitalDistributorPlugin/dialogs/capitalDistributorClaimDialog/capitalDistributorClaimDialogDetails/capitalDistributorClaimDialogDetails.tsx, chat/components/chatHeader/chatHeader.tsx |
| `type-title-section--chat-empty-state` | `type-title-section` | 1 | chat/components/thread/thread.tsx |

## Phase 3: spacing, the step model

Same pattern as typography: create the 11 step tokens, move the classes, delete the old names. "Sio – Updated" shows
the result; its mode file records the step of every name per axis (`$extensions["org.aragon.sio"].step`), which the
table below lists.

- [ ] Add the step tokens to `spacing.tokens.json`: `space.gap.{xs 4, sm 8, md 16, lg 24}`,
      `space.inset.{xs 4, sm 8, md 12, lg 16, xl 24}`, `space.layout.{margin 16 → 24, region 32 → 40}` (only
      `layout` grows at md), with their utilities in `spacingRoles.css` (`gap-sm`, `p-inset-lg`, `px-layout-margin` …).
- [ ] Replace every spacing class by the step of its axis: `px`/`pl`/`pr`/`ps`/`pe`/`mx`/`ml`/`mr`/`gap-x` take
      column **x**; `py`/`pt`/`pb`/`my`/`mt`/`mb`/`gap-y` column **y**; `gap` (and a role used on one axis
      only) column **gap / value**. `p-`/`m-` become one class when x and y have the same step, else `px-… py-…`.
      Example: `px-inset-item py-inset-item--16-24` → `px-inset-lg py-inset-md`.
- [ ] Control heights stay `h-control-sm|md|lg` (32 / 40 / 48); navigation rows keep their values (decided with sio).
      Dialogs take `inset-xl` (24): `inset-dialog` and its exceptions go to `p-inset-xl`.
- [ ] Raw spacing still behind a `biome-ignore` (35 places, geometry and the debug panel) stays as it is.
- [ ] Delete every old spacing role, size and exception from `spacing.tokens.json` and `app.tokens.json`, the
      preview modes `new`, `looser`, `compact`, `simple-sio`, `simple-sio-updated`; make `noPrimitiveSpacing` also
      reject `<family>-<role>--<pattern>`.
- [ ] Registry, changesets (kit major or deprecated aliases, see Phase 2), `pnpm test`, `pnpm lint:check`,
      `pnpm type-check`.

| Name today | Kind | x | y | gap / value | Uses |
|---|---|---|---|---|---|
| `inset-tight` | role | inset-sm | inset-xs |  | 26 |
| `inset-item` | role | inset-lg | inset-lg |  | 48 |
| `inset-item-flat` | role | inset-lg | inset-md |  | 18 |
| `inset-surface` | role | inset-lg | inset-lg |  | 45 |
| `inset-surface-flat` | role | inset-lg | inset-lg |  | 12 |
| `inset-surface-wide` | role | inset-lg | inset-lg |  | 67 |
| `inset-dialog` | role | inset-xl | inset-xl |  | 11 |
| `inset-flush` | role | inset-none | inset-none |  | 0 |
| `gap-tight` | role |  |  | gap-xs | 0 |
| `gap-phrase` | role |  |  | gap-xs | 0 |
| `gap-related` | role |  |  | gap-sm | 0 |
| `gap-group` | role |  |  | gap-md | 0 |
| `gap-group-stepped` | role |  |  | gap-md | 0 |
| `gap-section` | role |  |  | gap-lg | 0 |
| `gap-section-wide` | role |  |  | layout-region | 0 |
| `inset-nav-item` | role | inset-lg | inset-md |  | 5 |
| `inset-nav-bar` | role | inset-lg | inset-md |  | 2 |
| `gap-nav-tight` | role |  |  | gap-xs | 0 |
| `gap-nav-related` | role |  |  | gap-sm | 0 |
| `gap-nav-group` | role |  |  | gap-md | 0 |
| `gap-nav-section` | role |  |  | gap-lg | 0 |
| `inset-page` | role | layout-margin | layout-region |  | 6 |
| `gap-section-stepped` | role |  |  | gap-lg | 0 |
| `gap-layout` | role |  |  | layout-region | 0 |
| `inset-nav` | role | inset-md | inset-lg |  | 4 |
| `control-sm` | size | inset-sm |  | gap-xs | 47 |
| `control-md` | size | inset-md |  | gap-xs | 45 |
| `control-lg` | size | inset-lg | inset-md | gap-xs | 52 |
| `tag` | size | inset-sm |  |  | 10 |
| `control-label` | size | inset-xs |  |  | 1 |
| `control-item` | size |  | inset-md |  | 0 |
| `control-item-flat` | size |  | inset-md |  | 1 |
| `control-item--12-16` | exception |  | inset-md |  | 2 |
| `control-lg--fixed-10` | exception |  | inset-md |  | 1 |
| `control-lg--fixed-16` | exception |  | inset-lg |  | 1 |
| `control-md--8-12` | exception | inset-sm |  |  | 1 |
| `control-sm--8-12` | exception | inset-sm |  |  | 6 |
| `gap-group--12-16` | exception |  |  | gap-md | 0 |
| `gap-group--fixed-20` | exception |  |  | gap-md | 0 |
| `gap-group-stepped--16-20` | exception |  |  | gap-md | 0 |
| `gap-group-stepped--16-24` | exception |  |  | gap-md | 0 |
| `gap-group-stepped--20-24` | exception |  |  | gap-md | 0 |
| `gap-nav-related--fixed-10` | exception |  |  | gap-sm | 0 |
| `gap-nav-section--fixed-32` | exception |  |  | gap-lg | 0 |
| `gap-nav-tight--fixed-6` | exception |  |  | gap-xs | 0 |
| `gap-phrase--4-6` | exception |  |  | gap-xs | 0 |
| `gap-phrase--fixed-2` | exception |  |  | gap-xs | 0 |
| `gap-related--12-16` | exception |  |  | gap-md | 0 |
| `gap-related--8-10` | exception |  |  | gap-sm | 0 |
| `gap-related--8-12` | exception |  |  | gap-sm | 0 |
| `gap-related--8-16` | exception |  |  | gap-sm | 0 |
| `gap-related--fixed-10` | exception |  |  | gap-sm | 0 |
| `gap-related--fixed-12` | exception |  |  | gap-sm | 0 |
| `gap-related--fixed-8` | exception |  |  | gap-sm | 0 |
| `gap-section--24-28` | exception |  |  | gap-lg | 0 |
| `gap-section--24-32` | exception |  |  | gap-lg | 0 |
| `gap-section--fixed-24` | exception |  |  | gap-lg | 0 |
| `gap-section--fixed-32` | exception |  |  | gap-lg | 0 |
| `gap-tight--2-16` | exception |  |  | gap-xs | 0 |
| `gap-tight--2-4` | exception |  |  | gap-xs | 0 |
| `gap-tight--4-6` | exception |  |  | gap-xs | 0 |
| `gap-tight--4-8` | exception |  |  | gap-xs | 0 |
| `gap-tight--fixed-2` | exception |  |  | gap-xs | 0 |
| `gap-tight--fixed-6` | exception |  |  | gap-xs | 0 |
| `gap-tight--fixed-8` | exception |  |  | gap-sm | 0 |
| `inset-dialog--fixed-12` | exception |  | inset-md |  | 2 |
| `inset-dialog--fixed-8` | exception |  | inset-sm |  | 1 |
| `inset-flush--0-24` | exception |  | inset-none |  | 2 |
| `inset-item--12-16` | exception |  | inset-lg |  | 5 |
| `inset-item--12-24` | exception | inset-lg | inset-lg |  | 9 |
| `inset-item--16-24` | exception |  | inset-lg |  | 11 |
| `inset-item-flat--fixed-12` | exception | inset-lg |  |  | 5 |
| `inset-item-flat--fixed-16` | exception | inset-lg | inset-lg |  | 6 |
| `inset-nav-bar--fixed-16` | exception | inset-lg | inset-lg |  | 4 |
| `inset-nav-bar--fixed-20` | exception | inset-lg | inset-lg |  | 4 |
| `inset-nav-item--fixed-16` | exception |  | inset-lg |  | 2 |
| `inset-nav-item--fixed-24` | exception |  | inset-xl |  | 1 |
| `inset-surface--12-20` | exception |  | inset-lg |  | 1 |
| `inset-surface--12-24` | exception |  | inset-lg |  | 1 |
| `inset-surface--16-20` | exception |  | inset-lg |  | 2 |
| `inset-surface--16-24` | exception | inset-lg |  |  | 1 |
| `inset-surface--24-48` | exception | inset-lg | inset-lg |  | 1 |
| `inset-surface-flat--8-12` | exception |  | inset-lg |  | 1 |
| `inset-surface-flat--fixed-16` | exception | inset-lg | inset-lg |  | 37 |
| `inset-surface-flat--fixed-8` | exception |  | inset-lg |  | 7 |
| `inset-tight--4-2` | exception |  | inset-xs |  | 2 |
| `inset-tight--6-8` | exception |  | inset-xs |  | 1 |
| `inset-tight--fixed-10` | exception | inset-sm | inset-sm |  | 1 |
| `inset-tight--fixed-4` | exception | inset-xs | inset-xs |  | 19 |
| `inset-tight--fixed-6` | exception | inset-sm | inset-sm |  | 8 |
| `inset-tight--fixed-8` | exception | inset-sm | inset-sm |  | 13 |
| `control-item-flat--fixed-8` | exception |  | inset-sm |  | 1 |
| `control-lg--fixed-20` | exception | inset-xl |  |  | 1 |
| `control-lg--fixed-8` | exception |  | inset-sm | gap-sm | 2 |
| `control-md--fixed-14` | exception | inset-lg |  |  | 1 |
| `control-sm--fixed-10` | exception | inset-md |  |  | 1 |
| `control-sm--fixed-6` | exception | inset-sm |  |  | 1 |
| `gap-group--16-12` | exception |  |  | gap-md | 0 |
| `gap-group--24-12` | exception |  |  | gap-lg | 0 |
| `gap-group--fixed-12` | exception |  |  | gap-md | 0 |
| `gap-group--fixed-14` | exception |  |  | gap-md | 0 |
| `gap-group-stepped--12-24` | exception |  |  | gap-md | 0 |
| `gap-layout--40-64` | exception |  |  | layout-region | 0 |
| `gap-layout--fixed-40` | exception |  |  | layout-region | 0 |
| `gap-nav-group--12-16` | exception |  |  | gap-md | 0 |
| `gap-nav-group--fixed-14` | exception |  |  | gap-md | 0 |
| `gap-nav-related--8-12` | exception |  |  | gap-sm | 0 |
| `gap-nav-related--fixed-12` | exception |  |  | gap-sm | 0 |
| `gap-nav-related--fixed-8` | exception |  |  | gap-sm | 0 |
| `gap-nav-section--fixed-40` | exception |  |  | layout-region | 0 |
| `gap-nav-section--fixed-48` | exception |  |  | layout-region | 0 |
| `gap-nav-tight--fixed-2` | exception |  |  | gap-xs | 0 |
| `gap-phrase--fixed-6` | exception |  |  | gap-xs | 0 |
| `gap-related--12-8` | exception |  |  | gap-sm | 0 |
| `gap-related--6-12` | exception |  |  | gap-sm | 0 |
| `gap-section-stepped--24-48` | exception |  |  | gap-lg | 0 |
| `gap-section-wide--32-40` | exception |  |  | layout-region | 0 |
| `gap-section-wide--40-48` | exception |  |  | layout-region | 0 |
| `gap-section-wide--fixed-36` | exception |  |  | layout-region | 0 |
| `gap-section-wide--fixed-48` | exception |  |  | layout-region | 0 |
| `inset-item-flat--fixed-8` | exception |  | inset-md |  | 4 |
| `inset-nav--6-8` | exception | inset-sm | inset-sm |  | 2 |
| `inset-nav--fixed-16` | exception | inset-lg |  |  | 1 |
| `inset-nav--fixed-4` | exception | inset-xs |  |  | 0 |
| `inset-nav--fixed-8` | exception | inset-sm |  |  | 1 |
| `inset-nav-bar--fixed-12` | exception |  | inset-md |  | 1 |
| `inset-nav-bar--fixed-14` | exception | inset-lg |  |  | 1 |
| `inset-nav-bar--fixed-24` | exception | inset-xl |  |  | 1 |
| `inset-nav-bar--fixed-32` | exception | inset-xl | inset-xl |  | 2 |
| `inset-nav-item--fixed-4` | exception |  | inset-xs |  | 0 |
| `inset-nav-item--fixed-8` | exception |  | inset-sm |  | 1 |
| `inset-page--20-48` | exception |  | layout-region |  | 1 |
| `inset-page--24-0` | exception | layout-margin | layout-region |  | 2 |
| `inset-page--24-48` | exception | layout-margin | layout-region |  | 3 |
| `inset-page--40-48` | exception |  | layout-region |  | 1 |
| `inset-page--40-80` | exception |  | layout-region |  | 1 |
| `inset-page--fixed-24` | exception |  | layout-region |  | 1 |
| `inset-page--fixed-40` | exception | layout-margin |  |  | 1 |
| `inset-page--fixed-80` | exception |  | layout-region |  | 4 |
| `inset-surface--16-48` | exception | inset-lg | inset-lg |  | 1 |
| `inset-surface-flat--12-16` | exception | inset-lg |  |  | 1 |
| `inset-surface-flat--fixed-12` | exception | inset-lg | inset-lg |  | 3 |
| `inset-surface-flat--fixed-14` | exception | inset-lg | inset-lg |  | 3 |
| `inset-surface-wide--24-32` | exception | inset-lg | inset-lg |  | 0 |
| `inset-surface-wide--48-24` | exception | inset-lg |  |  | 1 |
| `inset-surface-wide--fixed-20` | exception | inset-lg | inset-lg |  | 1 |
| `inset-surface-wide--fixed-28` | exception |  | inset-lg |  | 1 |
| `inset-surface-wide--fixed-32` | exception | inset-lg | inset-lg |  | 8 |
| `inset-surface-wide--fixed-40` | exception |  | inset-lg |  | 3 |
| `inset-tight--4-8` | exception |  | inset-xs |  | 1 |
| `inset-tight--fixed-3` | exception | inset-xs | inset-xs |  | 1 |

## Phase 4: colour, make "Next v3 sio" and "Dark v3 sio" the default

The values move, no class changes. Visible change for everyone.

- [ ] Fold `modes/semantic.next-v3-sio.tokens.json` into `semantic.tokens.json` (and its app aliases into
      `app.tokens.json`): neutral navigation, gray.800 primary text, translucent black borders (8 / 8 / 10 / 16 %),
      page gray.100 with gray.50 hover and gray.100 selected, neutral tab underline, status icons one step lighter than
      their text, fades that end in white. Table: `12-colour-roles.md`.
- [ ] Make "Dark v3 sio" the dark theme: `semantic.dark` + `semantic.dark-v2` + `semantic.dark-v3-sio` folded into one
      dark mode, with `shadows.dark-v3-sio`. Decide how users switch (system preference, setting); today dark is a
      preview only. Every role was measured against WCAG AA and APCA (`15`).
- [ ] Shadows: fold `modes/shadows.next-v3-sio.tokens.json` into the primitives (two-layer stacks, black for neutral,
      the 700 shade for coloured ones).
- [ ] Radii: fold `modes/radius.next-v3-sio.tokens.json` into `semantic.radius` (surface 12, control 6, control-sm
      and tooltip 4, nested 8 / 4 / 0; less rounded after Evan's review).
- [ ] Delete the colour preview modes `next`, `next-v2`, `dark`, `dark-v2` and the v3 sio files once nobody compares.
- [ ] `pnpm tokens:generate`, `pnpm test`, kit changeset (minor).

## Phase 5: surfaces, finish the role migration

- [ ] Remove the size-named shadow roles (`shadow-surface-sm`, `shadow-accent-default` …), kept as deprecated aliases
      for npm consumers: major kit release, after consumers moved to `shadow-raised*` / `overlay*` / `modal*`.
- [ ] Give the remaining primitive shadows a role or drop them: the autocomplete menu (`shadow-primary-lg`, an accent
      glow joined to the open input), the permissions graph node, the gauge voting terminal (`shadow-primary-xl`), the
      support chat panel (`shadow-neutral-lg`).
- [ ] Move the last app radii to roles where they are product UI (left on primitives on purpose: debug tools, landing
      page, DAO marketing headers, permissions graph, skeletons, chips, code blocks; list in `09`, step 3).
- [ ] Image outlines: 1px inset black 10 % (light), white 10 % (dark) on avatars and token logos (Emil; not built).
- [ ] Borders as rings: decided against (the translucent borders already composite like a ring; inputs keep a real
      border for WCAG 1.4.11). Nothing to do unless a surface needs its edge outside the box.

## Phase 6: follow-ups for the devs

Small debts this branch left on purpose; each is one PR or a decision.

- [ ] **Height roles:** the sidebar selectors use `h-16` (64px) because `height-row` is 56. Add a role (or move
      `row` to 64) and replace the number class.
- [ ] **Top bar height:** the permissions header sticks at `top-[83px]` below `screen-lg`, the measured height of the
      top navigation bar. Expose that height as a CSS variable on the bar and use it instead.
- [ ] **12px gap:** "Sio – Updated" has no 12px gap step, so `gap-group--fixed-12` (resource link pairs) resolves to
      16. Accept 16 or add a step.
- [ ] **Tertiary text on dark:** secondary is gray.300, tertiary gray.400 (Lc 48). Fine for meta text; if tertiary
      should be dimmer, it needs a new palette value (about `#8a8a8a`).
- [ ] **New dark values off the palette:** `#333333` (hover, selected), `#81a7ff` / `#6f99ff` (accent text, icon),
      `#243561` and the four status tints. Add them to the palette as named steps (oklch, one hue per ramp) when Dark v3
      sio becomes the default.
- [ ] **`StatCard` unit split:** the card splits "2 months ago" into number and unit with a regex on the formatted
      string. Works in English; in German ("vor 2 Monaten") it falls back to one line. Better: pass `value` and `suffix`
      from the relative-time formatter.
- [ ] **Zero-width-space baselines:** the button's leading icon, the accordion chevron and the workspace row tag get
      the label's baseline from an `aria-hidden` zero-width space. Document the pattern (or switch to `text-box` once
      it is Baseline). The kit `AvatarStack` is no longer used by the account selector; move the app's compact
      cluster into the kit if other places need it.
- [ ] **Arbitrary values left:** the tooltip `max-w-[min(20rem,…)]`, the "+N" count `text-[10px]` (biome-ignore),
      `top-[83px]`. Each wants a role or a token.
- [ ] **Radius primitive name:** the new 6px step is `radius.base` (the scale is md 4, base 6, lg 8, xl 12). Rename it
      if the scale gets a consistent naming in Phase 4.
- [ ] **Motion tokens:** `transition-state` / `transition-motion` live in `src/theme/utils/motion.css`, not in the
      DTCG sources. Move the durations and the easing into tokens if motion should be themeable.

## Checks after each phase

```bash
pnpm lint:check && pnpm type-check && pnpm test
pnpm --filter @aragon/gov-ui-kit tokens:check
pnpm validate:changesets
node design/publish/affected.cjs --check
```
