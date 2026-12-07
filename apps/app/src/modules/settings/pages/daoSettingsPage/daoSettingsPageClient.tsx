'use client';

import { IconType } from '@aragon/gov-ui-kit';
import { useRouter } from 'next/navigation';
import { GovernanceDialogId } from '@/modules/governance/constants/governanceDialogId';
import { GovernanceSlotId } from '@/modules/governance/constants/moduleSlots';
import type { ISelectPluginDialogParams } from '@/modules/governance/dialogs/selectPluginDialog';
import { usePermissionCheckGuard } from '@/modules/governance/hooks/usePermissionCheckGuard';
import type { IWorkspaceUrlParams } from '@/modules/workspace/utils/workspaceUrlUtils';
import { AdminSettingsPanel } from '@/plugins/adminPlugin/components/adminSettingsPanel';
import {
    type IDaoPlugin,
    type Network,
    PluginInterfaceType,
    useDao,
    useDaoPolicies,
} from '@/shared/api/daoService';
import { useDialogContext } from '@/shared/components/dialogProvider';
import {
    type IPageMainSectionActionProps,
    Page,
} from '@/shared/components/page';
import { PolicyDataListItem } from '@/shared/components/policyDataListItem';
import { ProcessDataListItem } from '@/shared/components/processDataListItem';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useDaoPlugins } from '@/shared/hooks/useDaoPlugins';
import { PluginType } from '@/shared/types';
import { daoUtils } from '@/shared/utils/daoUtils';
import { versionComparatorUtils } from '@/shared/utils/versionComparatorUtils';
import { CapitalFlowDialogId } from '../../../capitalFlow/constants/capitalFlowDialogId';
import { CreateDaoDialogId } from '../../../createDao/constants/createDaoDialogId';
import type { ICreateProcessDetailsDialogParams } from '../../../createDao/dialogs/createProcessDetailsDialog';
import { DaoHierarchy } from '../../components/daoHierarchy';
import { DaoSettingsInfo } from '../../components/daoSettingsInfo';
import { DaoVersionInfo } from '../../components/daoVersionInfo';
import { UpdateDaoContracts } from '../../components/updateDaoContracts';

export interface IDaoSettingsPageClientProps {
    /**
     * ID of the Dao
     */
    daoId: string;
    /**
     * Whether Automation & Policies feature is enabled.
     */
    isAutomationEnabled?: boolean;
    /**
     * Whether linked account feature is enabled.
     */
    isLinkedAccountEnabled?: boolean;
    /**
     * Workspace selection of the page, set when the settings are the ones of a workspace account: the permissions
     * link then leads to the permissions of the workspace account instead of the DAO page.
     */
    workspaceParams?: IWorkspaceUrlParams;
}

export const DaoSettingsPageClient: React.FC<IDaoSettingsPageClientProps> = (
    props,
) => {
    const {
        daoId,
        isAutomationEnabled,
        isLinkedAccountEnabled,
        workspaceParams,
    } = props;

    const { t } = useTranslations();
    const { open } = useDialogContext();
    const router = useRouter();

    const daoParams = { urlParams: { id: daoId } };
    const { data: dao } = useDao(daoParams);

    const processPlugins = useDaoPlugins({
        daoId,
        type: PluginType.PROCESS,
        includeLinkedAccounts: true,
        visibleOnly: true,
    })!;

    const { data: policies = [] } = useDaoPolicies(
        {
            urlParams: {
                network: dao?.network as Network,
                daoAddress: dao?.address as string,
            },
        },
        { enabled: isAutomationEnabled && dao != null },
    );

    const hasSupportedPlugins = daoUtils.hasSupportedPlugins(dao);

    const { check: createProposalGuard } = usePermissionCheckGuard({
        permissionNamespace: 'proposal',
        slotId: GovernanceSlotId.GOVERNANCE_PERMISSION_CHECK_PROPOSAL_CREATION,
        plugin: processPlugins[0]?.meta,
        daoId,
    });

    const hasAdminPlugin = Boolean(
        useDaoPlugins({
            daoId,
            interfaceType: PluginInterfaceType.ADMIN,
            includeLinkedAccounts: false,
        })?.length,
    );

    ////////////////
    // NEW PROCESS
    ////////////////

    const handleNewProcessPermissionGuardSuccess = (plugin: IDaoPlugin) =>
        router.push(
            daoUtils.getDaoUrl(dao, `create/${plugin.address}/process`)!,
        );

    const handleNewProcessPluginSelected = (plugin: IDaoPlugin) => {
        createProposalGuard({
            plugin,
            onSuccess: () => handleNewProcessPermissionGuardSuccess(plugin),
            // on error, go back to the plugin selection
            onError: handleNewProcessCreationConfirm,
        });
    };

    const handleNewProcessCreationConfirm = () => {
        // Select a plugin (a process to use to create a new process). If there is only 1 plugin, skip selection step.
        if (processPlugins.length === 1) {
            handleNewProcessPluginSelected(processPlugins[0].meta);
            return;
        }

        const params: ISelectPluginDialogParams = {
            daoId,
            onPluginSelected: handleNewProcessPluginSelected,
            variant: 'process',
        };
        open(GovernanceDialogId.SELECT_PLUGIN, { params });
    };

    const handleAddProcess = () => {
        const params: ICreateProcessDetailsDialogParams = {
            onActionClick: handleNewProcessCreationConfirm,
        };
        open(CreateDaoDialogId.CREATE_PROCESS_DETAILS, { params });
    };

    // Adding processes to a DAO is only supported on OSx versions equal or greater to 1.4
    const supportsAddProcess = versionComparatorUtils.isGreaterOrEqualTo(
        dao?.version,
        '1.4',
    );
    const addProcessAction: IPageMainSectionActionProps = {
        onClick: handleAddProcess,
        label: t('app.settings.daoSettingsPage.main.governanceAction'),
        iconLeft: IconType.PLUS,
        variant: 'secondary',
    };

    //////////////
    // NEW POLICY
    //////////////

    const handleNewPolicyPermissionGuardSuccess = (plugin: IDaoPlugin) =>
        router.push(
            daoUtils.getDaoUrl(dao, `create/${plugin.address}/policy`)!,
        );

    const handleNewPolicyPluginSelected = (plugin: IDaoPlugin) => {
        createProposalGuard({
            plugin,
            onSuccess: () => handleNewPolicyPermissionGuardSuccess(plugin),
            // on error, go back to the plugin selection
            onError: handleNewPolicyCreationConfirm,
        });
    };

    const handleNewPolicyCreationConfirm = () => {
        // Select a plugin (a process to use to create a new policy). If there is only 1 plugin, skip selection step.
        if (processPlugins.length === 1) {
            handleNewPolicyPluginSelected(processPlugins[0].meta);
            return;
        }

        const params: ISelectPluginDialogParams = {
            daoId,
            onPluginSelected: handleNewPolicyPluginSelected,
            variant: 'process',
        };
        open(GovernanceDialogId.SELECT_PLUGIN, { params });
    };

    const handleAddPolicy = () => {
        const params: ICreateProcessDetailsDialogParams = {
            onActionClick: handleNewPolicyCreationConfirm,
        };
        open(CapitalFlowDialogId.CREATE_POLICY_DETAILS, { params });
    };

    const addPolicyAction: IPageMainSectionActionProps = {
        onClick: handleAddPolicy,
        label: t('app.settings.daoSettingsPage.main.automationAction'),
        iconLeft: IconType.PLUS,
        variant: 'secondary',
    };

    if (!dao) {
        return null;
    }

    return (
        <>
            <Page.Main title={t('app.settings.daoSettingsPage.main.title')}>
                {hasAdminPlugin && <AdminSettingsPanel daoId={daoId} />}
                <Page.MainSection
                    title={t(
                        'app.settings.daoSettingsPage.main.settingsInfoTitle',
                    )}
                >
                    {isLinkedAccountEnabled ? (
                        <DaoHierarchy
                            currentDaoId={daoId}
                            dao={dao}
                            workspaceParams={workspaceParams}
                        />
                    ) : (
                        <DaoSettingsInfo
                            dao={dao}
                            workspaceParams={workspaceParams}
                        />
                    )}
                </Page.MainSection>
                {hasSupportedPlugins && (
                    <Page.MainSection
                        action={
                            supportsAddProcess ? addProcessAction : undefined
                        }
                        className="gap-related"
                        id="governance"
                        inset={false}
                        title={t(
                            'app.settings.daoSettingsPage.main.governanceInfoTitle',
                        )}
                    >
                        {processPlugins.map((process) => (
                            <ProcessDataListItem
                                dao={dao}
                                href={daoUtils.getDaoUrl(
                                    dao,
                                    `settings/${process.meta.slug}`,
                                )}
                                key={process.uniqueId}
                                process={process.meta}
                            />
                        ))}
                    </Page.MainSection>
                )}
                {isAutomationEnabled && (
                    <Page.MainSection
                        action={addPolicyAction}
                        className="gap-related"
                        inset={false}
                        title={t(
                            'app.settings.daoSettingsPage.main.automationInfoTitle',
                        )}
                    >
                        {policies.map((policy) => (
                            <PolicyDataListItem
                                dao={dao}
                                href={daoUtils.getDaoUrl(
                                    dao,
                                    `settings/automations/${policy.address}`,
                                )}
                                key={policy.address}
                                policy={policy}
                            />
                        ))}
                    </Page.MainSection>
                )}
            </Page.Main>
            <Page.Aside>
                <Page.AsideCard
                    title={t(
                        'app.settings.daoSettingsPage.aside.versionInfoTitle',
                    )}
                >
                    <DaoVersionInfo dao={dao} />
                    <UpdateDaoContracts dao={dao} />
                </Page.AsideCard>
            </Page.Aside>
        </>
    );
};
