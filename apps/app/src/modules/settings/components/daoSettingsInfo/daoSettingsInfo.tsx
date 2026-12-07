import {
    Card,
    ChainEntityType,
    Collapsible,
    DaoAvatar,
    DefinitionList,
    Link,
    Tag,
} from '@aragon/gov-ui-kit';
import {
    type IWorkspaceUrlParams,
    workspaceUrlUtils,
} from '@/modules/workspace/utils/workspaceUrlUtils';
import type { IDao } from '@/shared/api/daoService';
import { ResourceLink } from '@/shared/components/resourceLink';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { useDaoChain } from '@/shared/hooks/useDaoChain';
import { daoUtils } from '@/shared/utils/daoUtils';
import { ipfsUtils } from '@/shared/utils/ipfsUtils';

export interface IDaoSettingsInfoProps {
    /**
     * Dao Object.
     */
    dao: IDao;
    /**
     * Workspace selection of the page, set when the settings are the ones of a workspace account: the permissions
     * link then leads to the permissions of the workspace account instead of the DAO page.
     */
    workspaceParams?: IWorkspaceUrlParams;
}

export const DaoSettingsInfo: React.FC<IDaoSettingsInfoProps> = (props) => {
    const { dao, workspaceParams } = props;
    const { t } = useTranslations();

    const daoAvatar = ipfsUtils.cidToSrc(dao.avatar);

    const { buildEntityUrl } = useDaoChain({ network: dao.network });

    return (
        <Card className="p-inset-surface-wide">
            <DefinitionList.Container>
                <DefinitionList.Item
                    term={t('app.settings.daoSettingsInfo.name')}
                >
                    <div className="flex items-center gap-related--fixed-8">
                        <p className="text-surface-secondary">{dao.name}</p>
                        <DaoAvatar name={dao.name} size="md" src={daoAvatar} />
                    </div>
                </DefinitionList.Item>
                <DefinitionList.Item
                    term={t('app.settings.daoSettingsInfo.chain')}
                >
                    <div className="flex items-center justify-between gap-related--fixed-8">
                        <p className="text-surface-secondary">
                            {networkDefinitions[dao.network].name}
                        </p>
                        <Tag
                            className="shrink-0"
                            label={t(
                                'app.settings.daoSettingsInfo.notChangeable',
                            )}
                        />
                    </div>
                </DefinitionList.Item>
                {dao.ens && (
                    <DefinitionList.Item
                        term={t('app.settings.daoSettingsInfo.ens')}
                    >
                        <div className="flex items-center justify-between gap-related--fixed-8">
                            <Link
                                href={buildEntityUrl({
                                    type: ChainEntityType.ADDRESS,
                                    id: dao.address,
                                })}
                                isExternal={true}
                            >
                                {daoUtils.getDaoEns(dao)}
                            </Link>
                            <Tag
                                className="shrink-0"
                                label={t(
                                    'app.settings.daoSettingsInfo.notChangeable',
                                )}
                            />
                        </div>
                    </DefinitionList.Item>
                )}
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
                <DefinitionList.Item
                    description={t(
                        'app.settings.daoSettingsInfo.permissionsDescription',
                    )}
                    link={{
                        href:
                            workspaceParams == null
                                ? daoUtils.getDaoUrl(dao, 'permissions')
                                : workspaceUrlUtils.getAccountUrl(
                                      dao,
                                      'permissions',
                                      workspaceParams,
                                  ),
                        isExternal: false,
                    }}
                    term={t('app.settings.daoSettingsInfo.permissions')}
                >
                    {t('app.settings.daoSettingsInfo.permissionsLink')}
                </DefinitionList.Item>
            </DefinitionList.Container>
        </Card>
    );
};
