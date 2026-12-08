import {
    AddressOutput,
    Button,
    Card,
    DataList,
    Dropdown,
    IconType,
    Tag,
} from '@aragon/gov-ui-kit';
import { useCurrentWorkspace } from '@/modules/addressBook/hooks/useCurrentWorkspace';
import type { IDao } from '@/shared/api/daoService';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import type { IWorkspaceAccountInfo } from '../../api/workspaceQueryService';
import {
    type IWorkspaceAccount,
    WorkspaceAccountType,
} from '../../api/workspaceService';
import { useWorkspaceAccountRowName } from '../../hooks/useWorkspaceAccountText';
import { useWorkspaceUrlParams } from '../../hooks/useWorkspaceUrlParams';
import { workspaceAliasUtils } from '../../utils/workspaceAliasUtils';
import { workspaceUrlUtils } from '../../utils/workspaceUrlUtils';
import { WorkspaceAccountAvatar } from '../workspaceAccountAvatar';

export interface IWorkspaceAccountItemProps {
    /**
     * Account of the workspace, as stored on the registry.
     */
    account: IWorkspaceAccount;
    /**
     * Account as resolved by the workspace accounts API, used to display the name of DAO accounts. Undefined while
     * the lookup is pending or when it could not be resolved.
     */
    accountInfo?: IWorkspaceAccountInfo;
    /**
     * DAO of the account, for the name and avatar the registry does not store. Undefined for other accounts.
     */
    dao?: IDao;
    /**
     * Renders the row with a "Remove from workspace" menu instead of a link when set.
     */
    onRemove?: () => void;
}

/**
 * An account of a workspace, displayed as a row of the workspace overview and linking into the pages of that
 * account inside this workspace, whatever its type.
 *
 * An account stays inside the workspace rather than leaving for its own `/dao` pages, so that opening one from the
 * overview lands on the same account-scoped route the navigation and the account selector use.
 *
 * The type comes from the registry rather than from the lookup: it was resolved when the workspace was created and
 * is what decides which APIs the workspace pages query, so the row keeps showing it even when the lookup fails.
 */
export const WorkspaceAccountItem: React.FC<IWorkspaceAccountItemProps> = (
    props,
) => {
    const { account, accountInfo, dao, onRemove } = props;

    // The account opens as the scope of the workspace being looked at.
    const { ws } = useWorkspaceUrlParams();

    const { t } = useTranslations();

    const { type, address, network } = account;
    const isDao = type === WorkspaceAccountType.DAO;
    const chainId = networkDefinitions[network].id;

    const networkName = networkDefinitions[network].name;
    const { entityName, isNamed, nameText } = useWorkspaceAccountRowName(
        account,
        accountInfo,
        dao,
    );
    const alias = workspaceAliasUtils.find(
        useCurrentWorkspace()?.aliases,
        address,
        network,
    );
    const avatar = dao?.avatar ?? alias?.avatar;

    // A named account shows its name, with the short address and its popover below. An unnamed one is titled by its
    // address with the popover; its trigger is a button, which a link row lifts above its overlay so it can be hovered.
    const content = (
        <>
            <WorkspaceAccountAvatar
                avatar={avatar}
                name={nameText}
                network={network}
                type={type}
            />
            <div className="flex min-w-0 grow flex-col">
                <span className="truncate type-title-item--compact-card text-surface-primary">
                    <AddressOutput
                        address={address}
                        chainId={chainId}
                        name={entityName}
                        popover={!isNamed}
                    />
                </span>
                <span className="flex gap-phrase truncate type-supporting--compact-meta">
                    <span className="text-surface-primary">{networkName}</span>
                    {isNamed && (
                        <span className="min-w-0 text-surface-secondary">
                            <AddressOutput
                                address={address}
                                chainId={chainId}
                                mode="address"
                                name={entityName}
                            />
                        </span>
                    )}
                </span>
            </div>
        </>
    );

    // A menu cannot sit inside a link, so a removable row is not one.
    if (onRemove != null) {
        return (
            <Card className="flex items-center gap-related p-inset-surface">
                {content}
                <Dropdown.Container
                    constrainContentWidth={false}
                    customTrigger={
                        <Button
                            aria-label={t(
                                'app.workspace.workspaceAccountItem.menu',
                            )}
                            iconLeft={IconType.DOTS_VERTICAL}
                            size="md"
                            variant="tertiary"
                        />
                    }
                    size="md"
                >
                    <Dropdown.Item onSelect={onRemove}>
                        {t('app.workspace.workspaceAccountItem.remove')}
                    </Dropdown.Item>
                </Dropdown.Container>
            </Card>
        );
    }

    return (
        <DataList.Item
            className="flex items-center gap-related px-inset-item py-inset-item--16-24"
            href={workspaceUrlUtils.getSectionUrl('overview', {
                ws,
                scope: account.id,
            })}
        >
            {content}
            <Tag
                className="shrink-0"
                label={t(
                    `app.workspace.workspaceAccountItem.type.${isDao ? 'dao' : 'safe'}`,
                )}
                variant={isDao ? 'primary' : 'neutral'}
            />
        </DataList.Item>
    );
};
