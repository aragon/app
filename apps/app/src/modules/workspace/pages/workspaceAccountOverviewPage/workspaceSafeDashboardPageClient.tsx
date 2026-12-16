'use client';

import {
    addressUtils,
    CardEmptyState,
    IconType,
    type IDataListContainerState,
} from '@aragon/gov-ui-kit';
import { useState } from 'react';
import safeWallet from '@/assets/images/safeWallet.png';
import { useCurrentWorkspace } from '@/modules/addressBook/hooks/useCurrentWorkspace';
import { safeShortNameFromNetwork } from '@/modules/application/utils/proxySafeUtils/safeTxServiceNetworks';
import { useDepositAction } from '@/modules/finance/hooks/useDepositAction';
import { safeSettingsTranslationKey } from '@/modules/safe/utils/safeSettingsUtils';
import type { Network } from '@/shared/api/daoService';
import { SafeServiceError, useSafeInfo } from '@/shared/api/safeService';
import { Page } from '@/shared/components/page';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { ipfsUtils } from '@/shared/utils/ipfsUtils';
import { useWorkspaceAssetList } from '../../api/workspaceQueryService';
import {
    buildWorkspaceAssetListParams,
    WorkspaceAssetList,
} from '../../components/workspaceAssetList';
import { WorkspaceQueuedTransactionList } from '../../components/workspaceQueuedTransactionList';
import { WorkspaceSafeAsideCard } from '../../components/workspaceSafeAsideCard';
import { useWorkspaceAccountOptions } from '../../hooks/useWorkspaceAccountOptions';
import { useWorkspaceAccountText } from '../../hooks/useWorkspaceAccountText';
import { useWorkspaceAssetStats } from '../../hooks/useWorkspaceAssetStats';
import { useWorkspaceCreateTransactionAction } from '../../hooks/useWorkspaceCreateTransactionAction';
import { useWorkspaceUrlParams } from '../../hooks/useWorkspaceUrlParams';
import { workspaceAliasUtils } from '../../utils/workspaceAliasUtils';
import { workspaceUrlUtils } from '../../utils/workspaceUrlUtils';

export interface IWorkspaceSafeDashboardPageClientProps {
    /**
     * Network the Safe is deployed on.
     */
    network: Network;
    /**
     * Address of the Safe.
     */
    address: string;
}

const translationKey = 'app.workspace.workspaceSafeDashboardPage';

// The sizes of the DAO dashboard's previews, so both dashboards read alike.
const dashboardQueuedCount = 3;
const dashboardAssetsCount = 3;

/**
 * Overview of a Safe account of a workspace, the Safe's own page: a header with the balance, threshold and nonce of
 * the Safe, the transactions queued on it — the rows of the workspace transactions page, so owners confirm, execute
 * or reject them here — and a preview of its assets. The action of a section (create a transaction, deposit) sits in
 * the empty state of its list, and next to its title once the list has content. The aside is the Safe card of the
 * transactions and assets pages, without its stats, which the header already states.
 *
 * The threshold and nonce are read live from the Safe service, which some networks lack: there the queue says so and
 * the rest of the page, read from the workspace endpoints, still renders.
 */
export const WorkspaceSafeDashboardPageClient: React.FC<
    IWorkspaceSafeDashboardPageClientProps
> = (props) => {
    const { network, address: rawAddress } = props;

    const { t } = useTranslations();
    const { ws, scope } = useWorkspaceUrlParams();
    const { activeOption, scopedAccounts, isPending } =
        useWorkspaceAccountOptions();

    const [queuedCount, setQueuedCount] = useState<number>();
    const [assetsCount, setAssetsCount] = useState<number>();

    // The Safe service requires a checksummed address, which the URL does not guarantee.
    const address = addressUtils.getChecksum(rawAddress);

    const isSafeServed = safeShortNameFromNetwork(network) != null;
    const { data: safeInfo, error: safeInfoError } = useSafeInfo(
        { urlParams: { network, address } },
        { enabled: isSafeServed },
    );
    const isQueueUnavailable =
        !isSafeServed ||
        SafeServiceError.isUnsupportedChainError(safeInfoError);

    const account = activeOption?.account;
    // The option's label is the account's text already; the address alone serves until the options load.
    const addressText = useWorkspaceAccountText({ network, address });
    const name = activeOption?.label ?? addressText;
    const alias = workspaceAliasUtils.find(
        useCurrentWorkspace()?.aliases,
        address,
        network,
    );

    const assetAccounts = scopedAccounts.map((scopedAccount) => ({
        network: scopedAccount.network,
        address: scopedAccount.address,
    }));

    // The first page of the asset list below, read under its own query key, so the balance costs no request.
    const { data: assetListData } = useWorkspaceAssetList(
        buildWorkspaceAssetListParams(assetAccounts, dashboardAssetsCount),
        { enabled: assetAccounts.length > 0 },
    );
    const assetsFirstPage = assetListData?.pages[0];
    const { totalValue } = useWorkspaceAssetStats(
        assetsFirstPage?.metadata,
        assetsFirstPage?.coverage ?? [],
    );

    const createTransactionAction = useWorkspaceCreateTransactionAction({
        accounts: scopedAccounts,
        selectedAccount: account,
    });

    const { action: depositAction, emptyState: assetsEmptyState } =
        useDepositAction({
            network,
            address,
            name,
            avatar: ipfsUtils.cidToSrc(alias?.avatar) ?? safeWallet.src,
        });

    const hasQueued = queuedCount != null && queuedCount > 0;
    const hasAssets = assetsCount != null && assetsCount > 0;

    // The description invites to create a transaction, so it shows only with the button that does it.
    const queueEmptyState: IDataListContainerState = {
        heading: t(`${translationKey}.main.queued.emptyState.heading`),
        objectIllustration: { object: 'ACTION' },
        isStacked: false,
        ...(createTransactionAction != null && {
            description: t(
                `${translationKey}.main.queued.emptyState.description`,
            ),
            secondaryButton: {
                ...createTransactionAction,
                iconLeft: IconType.PLUS,
            },
        }),
    };

    const stats = [
        {
            value: totalValue,
            label: t(`${translationKey}.stats.balance`),
        },
        {
            value:
                safeInfo == null
                    ? '-'
                    : t(`${safeSettingsTranslationKey}.thresholdOfOwners`, {
                          threshold: safeInfo.threshold,
                          total: safeInfo.owners.length,
                      }),
            label: t(`${translationKey}.stats.threshold`),
        },
        {
            value: safeInfo?.nonce ?? '-',
            label: t(`${translationKey}.stats.nonce`),
        },
    ];

    return (
        <>
            <Page.Header
                reserveAvatarSpace={true}
                stats={stats}
                title={address}
            />
            <Page.Content>
                <Page.Main>
                    <Page.MainSection
                        action={
                            hasQueued &&
                            !isQueueUnavailable &&
                            createTransactionAction != null
                                ? {
                                      ...createTransactionAction,
                                      iconLeft: IconType.PLUS,
                                      variant: 'secondary',
                                  }
                                : undefined
                        }
                        title={t(`${translationKey}.main.queued.title`)}
                    >
                        {isQueueUnavailable ? (
                            <CardEmptyState
                                description={t(
                                    `${translationKey}.main.queued.unavailable`,
                                    {
                                        network:
                                            networkDefinitions[network].name,
                                    },
                                )}
                                heading={t(
                                    `${translationKey}.main.queued.unavailableHeading`,
                                )}
                                objectIllustration={{ object: 'CHAIN' }}
                            />
                        ) : (
                            <>
                                <WorkspaceQueuedTransactionList
                                    accounts={scopedAccounts}
                                    emptyState={queueEmptyState}
                                    isPending={isPending}
                                    onItemsCountChange={setQueuedCount}
                                    pageSize={dashboardQueuedCount}
                                />
                                {hasQueued && (
                                    <Page.ViewAllLink
                                        href={workspaceUrlUtils.getSectionUrl(
                                            'transactions',
                                            { ws, scope },
                                        )}
                                    />
                                )}
                            </>
                        )}
                    </Page.MainSection>
                    <Page.MainSection
                        action={
                            hasAssets
                                ? { ...depositAction, variant: 'secondary' }
                                : undefined
                        }
                        title={t(`${translationKey}.main.assets.title`)}
                    >
                        <WorkspaceAssetList
                            accounts={assetAccounts}
                            emptyState={assetsEmptyState}
                            hidePagination={true}
                            isPending={isPending}
                            onItemsCountChange={setAssetsCount}
                            pageSize={dashboardAssetsCount}
                        />
                        {hasAssets && (
                            <Page.ViewAllLink
                                href={workspaceUrlUtils.getSectionUrl(
                                    'assets',
                                    { ws, scope },
                                )}
                            />
                        )}
                    </Page.MainSection>
                </Page.Main>
                {account != null && (
                    <Page.Aside>
                        <WorkspaceSafeAsideCard
                            account={account}
                            stats={[]}
                            title={name}
                        />
                    </Page.Aside>
                )}
            </Page.Content>
        </>
    );
};
