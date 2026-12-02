'use client';

import {
    addressUtils,
    CardEmptyState,
    ChainEntityType,
    DefinitionList,
    useResolveAddressText,
} from '@aragon/gov-ui-kit';
import {
    safeAppAccountUrl,
    safeShortNameFromNetwork,
} from '@/modules/application/utils/proxySafeUtils/safeTxServiceNetworks';
import type { Network } from '@/shared/api/daoService';
import { SafeServiceError, useSafeInfo } from '@/shared/api/safeService';
import { Page } from '@/shared/components/page';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useDaoChain } from '@/shared/hooks/useDaoChain';
import { SafeBalanceList } from '../../components/safeBalanceList';
import { SafeOwnerList } from '../../components/safeOwnerList';
import { SafePendingTransactionList } from '../../components/safePendingTransactionList';
import { safeSettingsUtils } from '../../utils/safeSettingsUtils';

export interface ISafeAccountPageClientProps {
    /**
     * Network the Safe is deployed on.
     */
    network: Network;
    /**
     * Checksummed address of the Safe.
     */
    address: string;
}

export const SafeAccountPageClient: React.FC<ISafeAccountPageClientProps> = (
    props,
) => {
    const { network, address } = props;

    // The Safe transaction service requires a checksummed address. The route passes the raw
    // address through (the DAO page does the same) and normalisation happens here, client-side,
    // where gov-ui-kit's facade is bound.
    const checksummedAddress = addressUtils.getChecksum(address);

    const { t } = useTranslations();
    const { buildEntityUrl, networkDefinition } = useDaoChain({ network });

    // Citrea and Chiliz have no Safe transaction service. Skipping the request keeps that an
    // expected, renderable state instead of a failed read.
    const isNetworkSupported = safeShortNameFromNetwork(network) != null;

    const { data: safeInfo, error: safeInfoError } = useSafeInfo(
        { urlParams: { network, address: checksummedAddress } },
        { enabled: isNetworkSupported },
    );

    const isUnsupported =
        !isNetworkSupported ||
        SafeServiceError.isUnsupportedChainError(safeInfoError);

    // The page title: a Safe has no name onchain, so its address book or ENS name, else its short address.
    const safeName = useResolveAddressText(checksummedAddress);
    // The Safe app is the address's destination, not the explorer: this page is the in-app
    // account view, and the Safe app is where an owner keeps working with the account
    // (pending queue, history, owners) while the explorer only renders the address. Networks
    // with no Safe short name fall back to the explorer.
    const safeHref = safeAppAccountUrl({
        network,
        address: checksummedAddress,
    });
    const addressLink =
        safeHref ??
        buildEntityUrl({
            type: ChainEntityType.ADDRESS,
            id: checksummedAddress,
        });

    /**
     * The same rows a governance body's Settings tab states, because it is the same account read
     * from the same endpoint. Only the chain above is the account page's own: a body states its
     * network elsewhere.
     *
     * The address comes from the route, so its row stands while the account read is in flight and
     * on networks Safe never serves; everything below it is account state and waits for the read.
     */
    const detailRows = [
        safeSettingsUtils.addressRow({
            address: checksummedAddress,
            safeHref: addressLink,
            version: safeInfo?.version,
            t,
        }),
        ...(safeInfo == null
            ? []
            : [
                  ...safeSettingsUtils.liveConfigurationRows({ safeInfo, t }),
                  ...safeSettingsUtils.authorityRows({
                      safeInfo,
                      buildAddressHref: (contract) =>
                          buildEntityUrl({
                              type: ChainEntityType.ADDRESS,
                              id: contract,
                          }),
                      t,
                  }),
              ]),
    ];

    const header = (
        <Page.Header
            description={t('app.safe.safeAccountPage.header.description')}
            stats={
                isUnsupported
                    ? undefined
                    : [
                          {
                              // No "of N" here: the owner count is the next stat along.
                              value: safeInfo?.threshold,
                              label: t(
                                  'app.safe.safeAccountPage.stats.threshold',
                              ),
                          },
                          {
                              value: safeInfo?.owners.length,
                              label: t('app.safe.safeAccountPage.stats.owners'),
                          },
                          {
                              value: safeInfo?.nonce,
                              label: t('app.safe.safeAccountPage.stats.nonce'),
                          },
                      ]
            }
            title={safeName}
        />
    );

    if (isUnsupported) {
        return (
            <>
                {header}
                <Page.Content>
                    <Page.Main>
                        <CardEmptyState
                            description={t(
                                'app.safe.safeAccountPage.unsupportedNetwork.description',
                                { network: networkDefinition?.name ?? network },
                            )}
                            heading={t(
                                'app.safe.safeAccountPage.unsupportedNetwork.heading',
                            )}
                            objectIllustration={{ object: 'CHAIN' }}
                        />
                    </Page.Main>
                </Page.Content>
            </>
        );
    }

    return (
        <>
            {header}
            <Page.Content>
                <Page.Main>
                    <Page.MainSection
                        title={t('app.safe.safeAccountPage.main.owners.title')}
                    >
                        <SafeOwnerList
                            address={checksummedAddress}
                            network={network}
                        />
                    </Page.MainSection>
                    <Page.MainSection
                        description={t(
                            'app.safe.safeAccountPage.main.pending.description',
                        )}
                        title={t('app.safe.safeAccountPage.main.pending.title')}
                    >
                        <SafePendingTransactionList
                            address={checksummedAddress}
                            currentNonce={safeInfo?.nonce}
                            network={network}
                            safeVersion={safeInfo?.version}
                            threshold={safeInfo?.threshold}
                        />
                    </Page.MainSection>
                    <Page.MainSection
                        title={t('app.safe.safeAccountPage.main.assets.title')}
                    >
                        <SafeBalanceList
                            address={checksummedAddress}
                            network={network}
                        />
                    </Page.MainSection>
                </Page.Main>
                <Page.Aside>
                    <Page.AsideCard
                        title={t(
                            'app.safe.safeAccountPage.aside.details.title',
                        )}
                    >
                        <DefinitionList.Container>
                            <DefinitionList.Item
                                term={t(
                                    'app.safe.safeAccountPage.aside.details.chain',
                                )}
                            >
                                <p className="text-surface-secondary">
                                    {networkDefinition?.name}
                                </p>
                            </DefinitionList.Item>
                            {detailRows.map((row) => (
                                <DefinitionList.Item
                                    copyValue={row.copyValue}
                                    description={row.description}
                                    key={row.term}
                                    link={row.link}
                                    term={row.term}
                                >
                                    {row.link == null &&
                                    typeof row.definition === 'string' ? (
                                        <p className="text-surface-secondary">
                                            {row.definition}
                                        </p>
                                    ) : (
                                        row.definition
                                    )}
                                </DefinitionList.Item>
                            ))}
                        </DefinitionList.Container>
                    </Page.AsideCard>
                </Page.Aside>
            </Page.Content>
        </>
    );
};
