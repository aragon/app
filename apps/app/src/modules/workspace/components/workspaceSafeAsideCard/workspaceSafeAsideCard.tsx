'use client';

import {
    AddressOutput,
    Button,
    ChainEntityType,
    Collapsible,
    DefinitionList,
    IconType,
} from '@aragon/gov-ui-kit';
import { useCurrentWorkspace } from '@/modules/addressBook/hooks/useCurrentWorkspace';
import { safeAppAccountUrl } from '@/modules/application/utils/proxySafeUtils/safeTxServiceNetworks';
import { Page } from '@/shared/components/page';
import { type IStatCardProps, StatCard } from '@/shared/components/statCard';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { useDaoChain } from '@/shared/hooks/useDaoChain';
import type { IWorkspaceAccount } from '../../api/workspaceService';
import { workspaceAliasUtils } from '../../utils/workspaceAliasUtils';

export interface IWorkspaceSafeAsideCardProps {
    /**
     * Safe account selected on the page.
     */
    account: IWorkspaceAccount;
    /**
     * Title of the card, i.e. the label of the selected account option.
     */
    title: string;
    /**
     * Stats of the page the card is displayed on, e.g. transaction or asset totals. None renders no stats grid, for a
     * page that states its stats elsewhere, e.g. in its header.
     */
    stats: IStatCardProps[];
}

/**
 * Aside card of a Safe account of a workspace, mirroring the data of the DAO card (`DaoInfoAside`): description,
 * stats, chain, address and Octav link. Each page passes its own stats, so the same card serves the transactions and
 * assets pages.
 *
 * A Safe has no on-chain metadata, so the description is your name's for it.
 */
export const WorkspaceSafeAsideCard: React.FC<IWorkspaceSafeAsideCardProps> = (
    props,
) => {
    const { account, title, stats } = props;
    const { network, address } = account;

    const { t } = useTranslations();

    const { buildEntityUrl } = useDaoChain({ network });
    // The Safe app, as on the Safe account page and a Safe body's settings: it is where the account is worked with,
    // while the explorer only renders the address. Networks with no Safe app fall back to the explorer.
    const addressLink =
        safeAppAccountUrl({ network, address }) ??
        buildEntityUrl({ type: ChainEntityType.ADDRESS, id: address });

    const octavLink = `https://pro.octav.fi/?addresses=${address}`;

    const description = workspaceAliasUtils
        .find(useCurrentWorkspace()?.aliases, address, network)
        ?.description?.trim();

    return (
        <Page.AsideCard title={title}>
            {description && (
                <Collapsible
                    buttonLabelClosed={t('app.shared.page.header.readMore')}
                    buttonLabelOpened={t('app.shared.page.header.readLess')}
                    collapsedLines={2}
                >
                    {description}
                </Collapsible>
            )}
            {stats.length > 0 && (
                <div className="grid w-full grid-cols-2 gap-group--fixed-12">
                    {stats.map((stat) => (
                        <StatCard
                            key={stat.label}
                            label={stat.label}
                            suffix={stat.suffix}
                            value={stat.value}
                        />
                    ))}
                </div>
            )}
            <DefinitionList.Container>
                <DefinitionList.Item
                    term={t('app.finance.transactionLinkedAccountInfo.chain')}
                >
                    {networkDefinitions[network].name}
                </DefinitionList.Item>
                <DefinitionList.Item
                    term={t('app.finance.transactionLinkedAccountInfo.address')}
                >
                    <AddressOutput
                        address={address}
                        chainId={networkDefinitions[network].id}
                        href={addressLink}
                    />
                </DefinitionList.Item>
            </DefinitionList.Container>
            <div className="flex flex-col items-center gap-y-related pt-group">
                <Button
                    className="w-full"
                    href={octavLink}
                    iconRight={IconType.LINK_EXTERNAL}
                    size="md"
                    target="_blank"
                    variant="tertiary"
                >
                    {t('app.finance.financeDetailsList.octavLabel')}
                </Button>
                <p className="type-supporting--compact-detail text-surface-secondary">
                    {t('app.finance.financeDetailsList.octavDescription')}
                </p>
            </div>
        </Page.AsideCard>
    );
};
