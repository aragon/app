import {
    AddressOutput,
    Avatar,
    DaoAvatar,
    Spinner,
    Tag,
} from '@aragon/gov-ui-kit';
import safeWallet from '@/assets/images/safeWallet.png';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import {
    type IWorkspaceAccountInfo,
    WorkspaceAccountInfoStatus,
    WorkspaceAccountInfoType,
} from '../../../api/workspaceQueryService';

export interface ICreateWorkspaceFormAccountIdentityProps {
    /**
     * Account as resolved by the workspace accounts API, undefined while the lookup has not resolved.
     */
    accountInfo?: IWorkspaceAccountInfo;
    /**
     * Displays the loading state when set to true, i.e. while the lookup is in flight.
     */
    isLoading?: boolean;
}

/**
 * Displays what a filled in account address turned out to be, so that the user can tell a DAO from a Safe and
 * confirm they entered the right one.
 *
 * Rendered as an inset band rather than a bare line: it is the result of the fields above it, not another field,
 * and the shared container keeps the row height stable between the loading and the resolved state.
 *
 * Nothing is rendered when the address could not be resolved: the field validation already displays the reason,
 * repeating it here would only add noise.
 */
export const CreateWorkspaceFormAccountIdentity: React.FC<
    ICreateWorkspaceFormAccountIdentityProps
> = (props) => {
    const { accountInfo, isLoading } = props;

    const { t } = useTranslations();

    const namespace = 'app.workspace.createWorkspaceForm.accounts.identity';
    const containerClassName =
        'flex min-h-14 items-center gap-related rounded-xl px-inset-item-flat py-inset-item-flat bg-surface-secondary';

    if (isLoading) {
        return (
            <div className={containerClassName}>
                <Spinner size="md" variant="neutral" />
                <span className="type-supporting--detail-value text-surface-secondary">
                    {t(`${namespace}.resolving`)}
                </span>
            </div>
        );
    }

    if (accountInfo?.status !== WorkspaceAccountInfoStatus.AVAILABLE) {
        return null;
    }

    const { type, name, address } = accountInfo;
    const isDao = type === WorkspaceAccountInfoType.DAO;

    // The accounts API only names DAOs, and only when the DAO has a name. Without one the address becomes the
    // primary line, named by the address book, and the type is left to the tag. With one, the plain short address
    // sits below it: resolving that address would repeat the name.
    const resolvedName =
        isDao && name != null && name !== '' ? name : undefined;

    return (
        <div className={containerClassName}>
            {isDao ? (
                <DaoAvatar className="shrink-0" name={resolvedName} size="md" />
            ) : (
                <Avatar
                    alt={t(`${namespace}.type.safe`)}
                    className="shrink-0"
                    size="md"
                    src={safeWallet.src}
                />
            )}
            <div className="flex min-w-0 grow flex-col">
                <span className="truncate type-title-item--compact-card text-surface-primary">
                    {resolvedName ?? (
                        <AddressOutput
                            address={address}
                            chainId={networkDefinitions[accountInfo.network].id}
                            copy={false}
                        />
                    )}
                </span>
                {resolvedName != null && (
                    <span className="truncate type-supporting--compact-meta text-surface-secondary">
                        <AddressOutput
                            address={address}
                            addressOnly={true}
                            chainId={networkDefinitions[accountInfo.network].id}
                            copy={false}
                        />
                    </span>
                )}
            </div>
            <Tag
                className="shrink-0"
                label={t(`${namespace}.type.${isDao ? 'dao' : 'safe'}`)}
                variant={isDao ? 'primary' : 'neutral'}
            />
        </div>
    );
};
