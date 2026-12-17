import { DaoAvatar } from '@aragon/gov-ui-kit';
import type { IDao, IDaoPlugin } from '@/shared/api/daoService';
import { daoTargetUtils } from '@/shared/utils/daoTargetUtils';
import { daoUtils } from '@/shared/utils/daoUtils';
import { ipfsUtils } from '@/shared/utils/ipfsUtils';

export interface IDaoTargetIndicatorProps {
    /**
     * The root DAO used to determine if there are linked accounts.
     */
    dao?: IDao;
    /**
     * The plugin whose target DAO should be displayed.
     * When provided, targetDaoAddress will be derived from the plugin.
     */
    plugin?: IDaoPlugin;
    /**
     * Explicit target DAO address. Used when plugin is not available (e.g., for policies).
     * Takes precedence over plugin if both are provided.
     */
    targetDaoAddress?: string;
    /**
     * Size variant affecting text size.
     * - undefined: no text class (inherits from parent, use in DefinitionList)
     * - 'sm': text-sm (14px), for DataList items
     * - 'xs': text-xs (12px)
     */
    size?: 'sm' | 'xs';
}

/**
 * Resolves the target DAO address from either explicit address or plugin.
 * If plugin has daoAddress, it's installed on a linked account; otherwise it's on main DAO.
 */
const resolveTargetAddress = (
    targetDaoAddress?: string,
    plugin?: IDaoPlugin,
    mainDaoAddress?: string,
): string | undefined => {
    if (targetDaoAddress != null) {
        return targetDaoAddress;
    }
    return plugin?.daoAddress ?? mainDaoAddress;
};

/**
 * Displays a target DAO indicator (avatar + name) for a plugin or policy.
 * Only renders when there are multiple DAOs/linked accounts.
 */
const sizeConfig = {
    sm: 'type-supporting--compact-detail',
    xs: 'type-supporting--indicator-xs',
} as const;

export const DaoTargetIndicator: React.FC<IDaoTargetIndicatorProps> = (
    props,
) => {
    const { dao, plugin, targetDaoAddress, size } = props;

    // Only show when there are linked accounts
    const hasLinkedAccounts = (dao?.linkedAccounts?.length ?? 0) > 0;
    if (!hasLinkedAccounts || dao == null) {
        return null;
    }

    // Resolve target address
    const resolvedAddress = resolveTargetAddress(
        targetDaoAddress,
        plugin,
        dao.address,
    );
    if (resolvedAddress == null) {
        return null;
    }

    // Find target DAO info
    const targetDao = daoTargetUtils.findTargetDao({
        dao,
        targetAddress: resolvedAddress,
    });
    if (targetDao == null) {
        return null;
    }

    const avatarSrc = ipfsUtils.cidToSrc(targetDao.avatar);
    const textSizeClass = size != null ? sizeConfig[size] : '';

    return (
        <div className="flex items-center gap-related--fixed-8 text-surface-secondary">
            <DaoAvatar
                name={targetDao.name ?? undefined}
                size="sm"
                src={avatarSrc}
            />
            <span className={`${textSizeClass} truncate`.trim()}>
                {daoUtils.getDaoDisplayName(targetDao)}
            </span>
        </div>
    );
};
