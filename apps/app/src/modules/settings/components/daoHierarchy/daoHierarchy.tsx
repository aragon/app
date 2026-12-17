import {
    Accordion,
    AddressOutput,
    Card,
    ChainEntityType,
    Collapsible,
    DaoAvatar,
    DefinitionList,
    revealUnsafeCharacters,
    useBlockExplorer,
} from '@aragon/gov-ui-kit';
import { workspaceUrlUtils } from '@/modules/workspace/utils/workspaceUrlUtils';
import type { IDao, ILinkedAccountSummary } from '@/shared/api/daoService';
import { DaoTypeTag } from '@/shared/components/daoTypeTag';
import { ResourceLink } from '@/shared/components/resourceLink';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { useDaoRoute } from '@/shared/hooks/useDaoRoute';
import { daoUtils } from '@/shared/utils/daoUtils';
import { ipfsUtils } from '@/shared/utils/ipfsUtils';

export interface IDaoHierarchyProps {
    /**
     * Primary account (main DAO) object.
     */
    dao: IDao;
    /**
     * Current DAO ID to determine if we're viewing a linked account.
     */
    currentDaoId: string;
}

interface IDaoInfoProps {
    /**
     * DAO or linked account object.
     */
    dao: IDao | ILinkedAccountSummary;
    /**
     * Link to the permissions page. Only set for the main DAO so the entry
     * renders once.
     */
    permissionsHref?: string;
}

const DaoInfo: React.FC<IDaoInfoProps> = ({ dao, permissionsHref }) => {
    const { t } = useTranslations();
    const { id: chainId } = networkDefinitions[dao.network];
    const { buildEntityUrl } = useBlockExplorer({ chainId });

    const hasEns = dao.ens != null && dao.ens !== '';

    return (
        <DefinitionList.Container>
            <DefinitionList.Item
                term={t('app.settings.daoSettingsInfo.blockchain')}
            >
                <div className="flex flex-col gap-tight">
                    <p className="text-surface-secondary">
                        {networkDefinitions[dao.network].name}
                    </p>
                    <p className="type-supporting--compact-meta text-surface-tertiary">
                        {t('app.settings.daoSettingsInfo.notChangeable')}
                    </p>
                </div>
            </DefinitionList.Item>
            {hasEns ? (
                <DefinitionList.Item
                    description={t(
                        'app.settings.daoSettingsInfo.notChangeable',
                    )}
                    // The ENS name as is, its hidden characters shown: a saved name never takes its place.
                    link={{
                        href: buildEntityUrl({
                            type: ChainEntityType.ADDRESS,
                            id: dao.address,
                        }),
                    }}
                    term={t('app.settings.daoSettingsInfo.ens')}
                >
                    {revealUnsafeCharacters(dao.ens ?? '')}
                </DefinitionList.Item>
            ) : (
                <DefinitionList.Item
                    description={t(
                        'app.settings.daoSettingsInfo.notChangeable',
                    )}
                    term={t('app.settings.daoSettingsInfo.address')}
                >
                    <AddressOutput
                        address={dao.address}
                        href={buildEntityUrl({
                            type: ChainEntityType.ADDRESS,
                            id: dao.address,
                        })}
                        mode="address"
                    />
                </DefinitionList.Item>
            )}
            {dao.description && (
                <DefinitionList.Item
                    term={t('app.settings.daoSettingsInfo.summary')}
                >
                    <Collapsible
                        buttonLabelClosed={t(
                            'app.settings.daoSettingsInfo.readMore',
                        )}
                        buttonLabelOpened={t(
                            'app.settings.daoSettingsInfo.readLess',
                        )}
                        collapsedLines={4}
                    >
                        <p className="text-surface-secondary">
                            {dao.description}
                        </p>
                    </Collapsible>
                </DefinitionList.Item>
            )}
            {dao.links.length > 0 && (
                <DefinitionList.Item
                    term={t('app.settings.daoSettingsInfo.links')}
                >
                    <div className="flex flex-col gap-related">
                        {dao.links.map((link) => (
                            <ResourceLink
                                isExternal={true}
                                key={link.url}
                                name={link.name}
                                url={link.url}
                            />
                        ))}
                    </div>
                </DefinitionList.Item>
            )}
            {permissionsHref != null && (
                <DefinitionList.Item
                    description={t(
                        'app.settings.daoSettingsInfo.permissionsDescription',
                    )}
                    link={{ href: permissionsHref, isExternal: false }}
                    term={t('app.settings.daoSettingsInfo.permissions')}
                >
                    {t('app.settings.daoSettingsInfo.permissionsLink')}
                </DefinitionList.Item>
            )}
        </DefinitionList.Container>
    );
};

export const DaoHierarchy: React.FC<IDaoHierarchyProps> = (props) => {
    const { dao, currentDaoId } = props;
    const route = useDaoRoute();

    const isViewingMainDao = dao.id === currentDaoId;
    const hasLinkedAccounts =
        dao.linkedAccounts != null && dao.linkedAccounts.length > 0;

    const getDaoAvatar = (d: IDao | ILinkedAccountSummary) =>
        ipfsUtils.cidToSrc(d.avatar);

    const permissionsHref = workspaceUrlUtils.getDaoAccountUrl(
        route,
        dao,
        'permissions',
    );

    // If viewing main DAO with linked accounts, show accordion structure
    if (isViewingMainDao && hasLinkedAccounts) {
        return (
            <Accordion.Container defaultValue={[dao.id]} isMulti={true}>
                <Accordion.Item value={dao.id}>
                    <Accordion.ItemHeader className="items-center">
                        <div className="flex w-full items-center gap-related">
                            <div className="flex min-w-0 flex-1 items-center gap-related">
                                <DaoAvatar
                                    name={dao.name ?? undefined}
                                    size="md"
                                    src={getDaoAvatar(dao)}
                                />
                                <p className="truncate type-title-item--unstepped text-surface-primary">
                                    {daoUtils.getDaoDisplayName(dao)}
                                </p>
                            </div>
                            <DaoTypeTag type="main" />
                        </div>
                    </Accordion.ItemHeader>
                    <Accordion.ItemContent>
                        <DaoInfo dao={dao} permissionsHref={permissionsHref} />
                    </Accordion.ItemContent>
                </Accordion.Item>
                {dao.linkedAccounts?.map((linkedAccount) => (
                    <Accordion.Item
                        key={linkedAccount.id}
                        value={linkedAccount.id}
                    >
                        <Accordion.ItemHeader className="items-center">
                            <div className="flex w-full items-center gap-related">
                                <div className="flex min-w-0 flex-1 items-center gap-related">
                                    <DaoAvatar
                                        name={linkedAccount.name ?? undefined}
                                        size="md"
                                        src={getDaoAvatar(linkedAccount)}
                                    />
                                    <p className="truncate type-title-item--unstepped text-surface-primary">
                                        {daoUtils.getDaoDisplayName(
                                            linkedAccount,
                                        )}
                                    </p>
                                </div>
                                <DaoTypeTag type="sub" />
                            </div>
                        </Accordion.ItemHeader>
                        <Accordion.ItemContent>
                            <DaoInfo dao={linkedAccount} />
                        </Accordion.ItemContent>
                    </Accordion.Item>
                ))}
            </Accordion.Container>
        );
    }

    // Default: regular view for main DAO without linked accounts or when viewing a linked account
    return (
        <Card className="p-inset-surface-wide">
            <DaoInfo dao={dao} permissionsHref={permissionsHref} />
        </Card>
    );
};
