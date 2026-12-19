import { AddressOutput, addressName, DataList, Tag } from '@aragon/gov-ui-kit';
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
import { WorkspaceAddressRow } from '../workspaceAddressRow';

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
     * Adds "Edit name" to the row's menu, which opens the name dialog for the account's address and network.
     */
    onEditName?: () => void;
    /**
     * Adds "Remove from workspace" to the row's menu.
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
    const { account, accountInfo, dao, onEditName, onRemove } = props;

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

    const menuItems = [
        ...(onEditName == null
            ? []
            : [
                  {
                      label: t('app.workspace.workspaceAccountItem.editName'),
                      onSelect: onEditName,
                  },
              ]),
        ...(onRemove == null
            ? []
            : [
                  {
                      label: t('app.workspace.workspaceAccountItem.remove'),
                      onSelect: onRemove,
                  },
              ]),
    ];
    const hasMenu = menuItems.length > 0;

    // A named account shows its name, with the short address and its popover below. An unnamed one is titled by its
    // address with the popover; its trigger is a button, which a link row lifts above its overlay so it can be hovered.
    // A menu cannot sit inside a link, so a row with a menu is not one.
    const rowProps = {
        avatar: (
            <WorkspaceAccountAvatar
                avatar={avatar}
                name={nameText}
                network={network}
                type={type}
            />
        ),
        title: (
            <AddressOutput
                address={address}
                chainId={chainId}
                name={addressName(entityName, 'osx')}
                popover={!isNamed}
            />
        ),
        networkName,
        address: isNamed ? address : undefined,
        chainId,
        name: addressName(entityName, 'osx'),
        menu: hasMenu
            ? {
                  label: t('app.workspace.workspaceAccountItem.menu'),
                  items: menuItems,
              }
            : undefined,
    };

    if (hasMenu) {
        return <WorkspaceAddressRow {...rowProps} />;
    }

    return (
        <DataList.Item
            className="flex items-center gap-related--12-16 px-inset-item py-inset-item--16-24"
            href={workspaceUrlUtils.getSectionUrl('overview', {
                ws,
                scope: account.id,
            })}
        >
            <WorkspaceAddressRow {...rowProps} />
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
