'use client';

import {
    addressUtils,
    ChainEntityType,
    DateFormat,
    DefinitionList,
    formatterUtils,
    MemberAvatar,
} from '@aragon/gov-ui-kit';
import { useBlock } from 'wagmi';
import {
    ensRecordKeys,
    useEnsAvatar,
    useEnsName,
    useEnsProfileRecords,
} from '@/modules/ens';
import { DaoList } from '@/modules/explore/components/daoList';
import { useEfpStats } from '@/modules/governance/api/efpService';
import { EfpCard } from '@/modules/governance/components/efpCard';
import {
    buildMemberLinks,
    MemberLinksCard,
} from '@/modules/governance/components/memberLinksCard';
import { useWorkspaceAccountBreadcrumb } from '@/modules/workspace/hooks/useWorkspaceAccountBreadcrumb';
import {
    type IWorkspaceUrlParams,
    workspaceUrlUtils,
} from '@/modules/workspace/utils/workspaceUrlUtils';
import { useDao } from '@/shared/api/daoService';
import { Page } from '@/shared/components/page';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useDaoChain } from '@/shared/hooks/useDaoChain';
import { bigIntUtils } from '@/shared/utils/bigIntUtils';
import { daoUtils } from '@/shared/utils/daoUtils';
import { networkUtils } from '@/shared/utils/networkUtils';
import EfpLogo from '../../../../assets/images/efp-logo.svg';
import { type IMember, useMember } from '../../api/governanceService';
import { DaoProposalList } from '../../components/daoProposalList';
import { DelegationSection } from '../../components/delegationSection';
import { VoteList } from '../../components/voteList';

export interface IDaoMemberDetailsPageClientProps {
    /**
     * The DAO ID.
     */
    daoId: string;
    /**
     * Address of the DAO member.
     */
    address: string;
    /**
     * DAO ID owning the selected member source.
     */
    memberDaoId?: string;
    /**
     * Selected member source to preserve in member navigation.
     */
    memberSourceId?: string;
    /**
     * Address of the body plugin resolved by the server component.
     */
    pluginAddress: string;
    /**
     * Address of the governance token. Required to include voting power in the response.
     */
    tokenAddress?: string;
    /**
     * Network of the DAO.
     */
    network?: string;
    /**
     * Workspace selection of the page, set when the page runs inside a workspace. The breadcrumbs then lead to the
     * workspace members instead of the DAO ones.
     */
    workspaceParams?: IWorkspaceUrlParams;
}

const memberProposalsCount = 3;
const memberVotesCount = 5;
const memberDaosCount = 3;

export const DaoMemberDetailsPageClient: React.FC<
    IDaoMemberDetailsPageClientProps
> = (props) => {
    const {
        address,
        daoId,
        memberDaoId = daoId,
        memberSourceId,
        network,
        pluginAddress,
        tokenAddress,
        workspaceParams,
    } = props;

    const { t } = useTranslations();

    const efpParams = { urlParams: { address } };
    const { data: efpStats } = useEfpStats(efpParams);

    const daoUrlParams = { id: daoId };
    const { data: dao } = useDao({ urlParams: daoUrlParams });

    const accountBreadcrumb = useWorkspaceAccountBreadcrumb({
        dao,
        workspaceParams,
    });

    const memberUrlParams = { address };
    const memberQueryParams = {
        daoId: memberDaoId,
        pluginAddress,
        tokenAddress,
        network,
    };
    const memberParams = {
        urlParams: memberUrlParams,
        queryParams: memberQueryParams,
    };
    const { data: member } = useMember(memberParams);

    // The single-member endpoint is still served by the legacy backend, which
    // reports activity as block numbers. This resolves them to dates on-chain.
    const { firstActive, lastActive } = member ?? {};

    const { chainId, buildEntityUrl } = useDaoChain({ daoId });

    const firstBlockNumber =
        firstActive != null ? bigIntUtils.safeParse(firstActive) : undefined;
    const lastBlockNumber =
        lastActive != null ? bigIntUtils.safeParse(lastActive) : undefined;

    const { data: firstBlock } = useBlock({
        chainId,
        blockNumber: firstBlockNumber,
        query: { enabled: !!firstBlockNumber },
    });
    const { data: lastBlock } = useBlock({
        chainId,
        blockNumber: lastBlockNumber,
        query: { enabled: !!lastBlockNumber },
    });

    const parsedFirstActivity =
        firstBlock?.timestamp != null
            ? Number(firstBlock.timestamp) * 1000
            : undefined;
    const parsedLatestActivity =
        lastBlock?.timestamp != null
            ? Number(lastBlock.timestamp) * 1000
            : undefined;

    const formattedFirstActivity = formatterUtils.formatDate(
        parsedFirstActivity,
        {
            format: DateFormat.YEAR_MONTH_DAY,
        },
    );
    const formattedLatestActivity = formatterUtils.formatDate(
        parsedLatestActivity,
        {
            format: DateFormat.DURATION,
        },
    );

    const [value, unit] = formattedLatestActivity?.split(' ') ?? [
        undefined,
        undefined,
    ];

    const suffixLabel = t(
        'app.governance.daoMemberDetailsPage.aside.details.latestActivityUnit',
        { unit },
    );

    const { data: ensName } = useEnsName(address);
    const { data: ensAvatar } = useEnsAvatar(ensName);
    const { data: ensRecords } = useEnsProfileRecords(ensName);
    const { data: displayName } = useEnsName(address, {
        stripAragonRegistrySuffix: true,
    });
    const memberLinks = {
        github: ensRecords?.[ensRecordKeys.github],
        twitter: ensRecords?.[ensRecordKeys.twitter],
        url: ensRecords?.[ensRecordKeys.url],
        email: ensRecords?.[ensRecordKeys.email],
        telegram: ensRecords?.[ensRecordKeys.telegram],
        discord: ensRecords?.[ensRecordKeys.discord],
    };

    if (dao == null) {
        return null;
    }

    const fallbackMember: IMember = {
        address,
        ens: null,
        type: '',
        firstActive: null,
        lastActive: null,
        metrics: {
            firstActivity: null,
            lastActivity: null,
        },
    };
    const memberData = member ?? fallbackMember;

    const truncatedAddress = addressUtils.truncateAddress(address);
    const memberName = displayName ?? truncatedAddress;

    const addressUrl = buildEntityUrl({
        type: ChainEntityType.ADDRESS,
        id: address,
    });

    const membersUrl =
        workspaceParams == null
            ? daoUtils.withMemberTab(
                  daoUtils.getDaoUrl(dao, 'members'),
                  memberSourceId,
              )
            : workspaceUrlUtils.getSectionUrl('members', workspaceParams);
    const pageBreadcrumbs = [
        ...(accountBreadcrumb == null ? [] : [accountBreadcrumb]),
        {
            href: membersUrl,
            label: t(
                'app.governance.daoMemberDetailsPage.header.breadcrumb.members',
            ),
        },
        { label: memberName },
    ];

    const proposalsByMemberParams = {
        queryParams: {
            daoId,
            creatorAddress: address,
            pageSize: memberProposalsCount,
            sort: 'blockTimestamp',
        },
    };

    const votesByMemberParams = {
        queryParams: {
            daoId,
            address,
            includeInfo: true,
            pageSize: memberVotesCount,
            network: dao.network,
        },
    };

    const daosByMemberParams = {
        urlParams: { address },
        queryParams: {
            pageSize: memberDaosCount,
            excludeDaoId: daoId,
            sort: 'blockTimestamp',
            networks: networkUtils.getSupportedNetworks(),
        },
    };

    return (
        <>
            <Page.Header
                avatar={
                    <MemberAvatar
                        address={address}
                        avatarSrc={ensAvatar ?? undefined}
                        ensName={ensName ?? undefined}
                        size="2xl"
                    />
                }
                breadcrumbs={pageBreadcrumbs}
                description={ensRecords?.description ?? undefined}
                title={displayName ?? address}
            />
            <Page.Content>
                <Page.Main>
                    <DelegationSection
                        daoId={daoId}
                        member={memberData}
                        title={t(
                            'app.governance.daoMemberDetailsPage.main.delegation.title',
                        )}
                    />

                    <Page.MainSection
                        title={t(
                            'app.governance.daoMemberDetailsPage.main.votingActivity.title',
                        )}
                    >
                        <VoteList
                            daoId={daoId}
                            defaultPluginId={memberSourceId}
                            initialParams={votesByMemberParams}
                        />
                    </Page.MainSection>
                    <Page.MainSection
                        title={t(
                            'app.governance.daoMemberDetailsPage.main.proposalCreation.title',
                        )}
                    >
                        <DaoProposalList
                            initialParams={proposalsByMemberParams}
                        />
                    </Page.MainSection>
                    <Page.MainSection
                        title={t(
                            'app.governance.daoMemberDetailsPage.main.daoMemberships.title',
                        )}
                    >
                        <DaoList
                            layoutClassNames="grid grid-cols-1"
                            memberParams={daosByMemberParams}
                        />
                    </Page.MainSection>
                </Page.Main>
                <Page.Aside>
                    <Page.AsideCard
                        title={t(
                            'app.governance.daoMemberDetailsPage.aside.details.title',
                        )}
                    >
                        <DefinitionList.Container>
                            <DefinitionList.Item
                                link={{
                                    href: addressUrl,
                                    isOnchainEntity: true,
                                }}
                                term={t(
                                    'app.governance.daoMemberDetailsPage.aside.details.address',
                                )}
                            >
                                {address}
                            </DefinitionList.Item>
                            {ensName && addressUrl && (
                                <DefinitionList.Item
                                    copyValue={address}
                                    link={{
                                        href: addressUrl,
                                        isOnchainEntity: true,
                                    }}
                                    term={t(
                                        'app.governance.daoMemberDetailsPage.aside.details.ens',
                                    )}
                                >
                                    {ensName}
                                </DefinitionList.Item>
                            )}
                            <DefinitionList.Item
                                term={t(
                                    'app.governance.daoMemberDetailsPage.aside.details.firstActivity',
                                )}
                            >
                                {formattedFirstActivity ?? '-'}
                            </DefinitionList.Item>
                            <DefinitionList.Item
                                term={t(
                                    'app.governance.daoMemberDetailsPage.aside.details.latestActivity',
                                )}
                            >
                                {value && unit
                                    ? `${value} ${suffixLabel}`
                                    : '-'}
                            </DefinitionList.Item>
                        </DefinitionList.Container>
                    </Page.AsideCard>
                    {buildMemberLinks(memberLinks).length > 0 && (
                        <Page.AsideCard
                            title={t(
                                'app.governance.daoMemberDetailsPage.aside.links.title',
                            )}
                        >
                            <MemberLinksCard
                                discord={memberLinks.discord}
                                email={memberLinks.email}
                                github={memberLinks.github}
                                telegram={memberLinks.telegram}
                                twitter={memberLinks.twitter}
                                url={memberLinks.url}
                            />
                        </Page.AsideCard>
                    )}
                    {efpStats && (
                        <Page.AsideCard
                            icon={EfpLogo as string}
                            title={t(
                                'app.governance.daoMemberDetailsPage.aside.efpCard.title',
                            )}
                        >
                            <EfpCard address={address} efpStats={efpStats} />
                        </Page.AsideCard>
                    )}
                </Page.Aside>
            </Page.Content>
        </>
    );
};
