'use client';

import {
    addressUtils,
    Card,
    ChainEntityType,
    Collapsible,
    DefinitionList,
    type IDefinitionSetting,
} from '@aragon/gov-ui-kit';
import {
    safeAppAccountUrl,
    safeShortNameFromNetwork,
} from '@/modules/application/utils/proxySafeUtils/safeTxServiceNetworks';
import { safeSettingsUtils } from '@/modules/safe/utils/safeSettingsUtils';
import type { Network } from '@/shared/api/daoService';
import { useSafeInfo } from '@/shared/api/safeService';
import { Page } from '@/shared/components/page';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { useDaoChain } from '@/shared/hooks/useDaoChain';
import { useWorkspace } from '../../api/workspaceService';
import { useCurrentWorkspaceId } from '../../hooks/useCurrentWorkspaceId';
import { useWorkspaceUrlParams } from '../../hooks/useWorkspaceUrlParams';
import { workspaceUrlUtils } from '../../utils/workspaceUrlUtils';
import { workspaceUtils } from '../../utils/workspaceUtils';

export interface IWorkspaceSafeSettingsPageClientProps {
    /**
     * Network the Safe is deployed on.
     */
    network: Network;
    /**
     * Address of the Safe.
     */
    address: string;
}

const translationKey = 'app.workspace.workspaceSafeSettingsPage';

/**
 * Settings of a Safe account of a workspace, laid out as the DAO settings page: an "Account" section saying which
 * account this is (blockchain, address, summary — the rows `DaoHierarchy` states a DAO with, its ENS name falling
 * back to its address as a Safe's always does) and a "Governance" section saying what it takes to move it, with the
 * contract aside — the Safe address, its version and its Safe app link, then its guard and each enabled module, as
 * `DaoVersionInfo` states a DAO and its plugins.
 *
 * Read-only, with no actions: a Safe is configured in the Safe app, so nothing here creates a transaction or edits it.
 *
 * The Safe rows (address, threshold, nonce, guard, modules) are those of the Safe account page and of a Safe body's
 * settings (`safeSettingsUtils`), so the same Safe reads the same wherever it appears.
 */
export const WorkspaceSafeSettingsPageClient: React.FC<
    IWorkspaceSafeSettingsPageClientProps
> = (props) => {
    const { network, address: rawAddress } = props;

    const { t } = useTranslations();
    const { ws } = useWorkspaceUrlParams();
    const workspaceId = useCurrentWorkspaceId();
    const { data: workspace } = useWorkspace({
        urlParams: { id: workspaceId },
    });
    const { buildEntityUrl } = useDaoChain({ network });

    const address = addressUtils.getChecksum(rawAddress);
    // The page account, which the selector's scope may not be; undefined when the workspace does not hold it.
    const account = workspace?.accounts.find((workspaceAccount) =>
        workspaceUtils.isSameNetworkAddress(workspaceAccount, {
            network,
            address,
        }),
    );
    const truncatedAddress = addressUtils.truncateAddress(address);

    const isSafeServed = safeShortNameFromNetwork(network) != null;
    const { data: safeInfo, isError } = useSafeInfo(
        { urlParams: { network, address } },
        { enabled: isSafeServed },
    );

    const description = account?.metadata?.description?.trim();

    const safeHref =
        safeAppAccountUrl({ network, address }) ??
        buildEntityUrl({ type: ChainEntityType.ADDRESS, id: address });

    // The owners of this Safe, whichever scope the reader is on, so the link scopes the members to it.
    const membersUrl = workspaceUrlUtils.getSectionUrl('members', {
        ws,
        scope: workspaceUrlUtils.buildScope({ network, address }),
    });

    const safeRow = safeSettingsUtils.addressRow({
        address,
        safeName: truncatedAddress,
        safeHref,
        version: safeInfo?.version,
        t,
    });

    const governanceRows: IDefinitionSetting[] = [];
    const contractRows: IDefinitionSetting[] = [safeRow];

    const buildAddressHref = (contract: string) =>
        buildEntityUrl({ type: ChainEntityType.ADDRESS, id: contract });

    if (safeInfo != null) {
        contractRows.push(
            ...safeSettingsUtils.contractRows({
                safeInfo,
                network,
                buildAddressHref,
                t,
            }),
        );

        const [thresholdRow, ...configurationRows] =
            safeSettingsUtils.liveConfigurationRows({ safeInfo, t });

        governanceRows.push(
            // The owners are listed on the members page, so the threshold leads there rather than repeating them.
            { ...thresholdRow, link: { href: membersUrl, isExternal: false } },
            ...configurationRows,
            ...safeSettingsUtils.authorityRows({
                safeInfo,
                buildAddressHref,
                t,
            }),
        );
    }

    const isGovernanceUnavailable = !isSafeServed || isError;

    return (
        <>
            <Page.Main title={t(`${translationKey}.main.title`)}>
                <Page.MainSection
                    title={t(`${translationKey}.main.accountTitle`)}
                >
                    <Card className="p-inset-surface-wide">
                        <DefinitionList.Container>
                            <DefinitionList.Item
                                term={t(`${translationKey}.account.blockchain`)}
                            >
                                <div className="flex flex-col gap-tight">
                                    <p className="text-surface-secondary">
                                        {networkDefinitions[network].name}
                                    </p>
                                    <p className="type-supporting--compact-meta text-surface-tertiary">
                                        {t(
                                            `${translationKey}.account.notChangeable`,
                                        )}
                                    </p>
                                </div>
                            </DefinitionList.Item>
                            <DefinitionList.Item
                                copyValue={address}
                                description={t(
                                    `${translationKey}.account.notChangeable`,
                                )}
                                link={{
                                    href: safeHref,
                                    isExternal: true,
                                    isOnchainEntity: true,
                                }}
                                term={t(`${translationKey}.account.address`)}
                            >
                                {address}
                            </DefinitionList.Item>
                            {description != null && description !== '' && (
                                <DefinitionList.Item
                                    term={t(
                                        `${translationKey}.account.summary`,
                                    )}
                                >
                                    <Collapsible
                                        buttonLabelClosed={t(
                                            `${translationKey}.account.readMore`,
                                        )}
                                        buttonLabelOpened={t(
                                            `${translationKey}.account.readLess`,
                                        )}
                                        collapsedLines={4}
                                    >
                                        <p className="text-surface-secondary">
                                            {description}
                                        </p>
                                    </Collapsible>
                                </DefinitionList.Item>
                            )}
                        </DefinitionList.Container>
                    </Card>
                </Page.MainSection>
                <Page.MainSection
                    title={t(`${translationKey}.main.governanceTitle`)}
                >
                    <Card className="p-inset-surface-wide">
                        {isGovernanceUnavailable ? (
                            <p className="text-surface-secondary">
                                {t(`${translationKey}.governance.unavailable`)}
                            </p>
                        ) : (
                            <DefinitionList.Container>
                                {governanceRows.map((row) => (
                                    <SettingRow key={row.term} row={row} />
                                ))}
                            </DefinitionList.Container>
                        )}
                    </Card>
                </Page.MainSection>
            </Page.Main>
            <Page.Aside>
                <Page.AsideCard
                    title={t(`${translationKey}.aside.contractsTitle`)}
                >
                    <DefinitionList.Container>
                        {contractRows.map((row) => (
                            // A contract can be both the guard and a module, so its address alone is not unique.
                            <SettingRow
                                key={`${row.term}-${row.copyValue}`}
                                row={row}
                            />
                        ))}
                    </DefinitionList.Container>
                </Page.AsideCard>
            </Page.Aside>
        </>
    );
};

interface ISettingRowProps {
    /**
     * Setting to render as a definition list item.
     */
    row: IDefinitionSetting;
}

const SettingRow: React.FC<ISettingRowProps> = (props) => {
    const { row } = props;

    return (
        <DefinitionList.Item
            copyValue={row.copyValue}
            description={row.description}
            link={row.link}
            term={row.term}
        >
            {row.link == null ? (
                <p className="text-surface-secondary">{row.definition}</p>
            ) : (
                row.definition
            )}
        </DefinitionList.Item>
    );
};
