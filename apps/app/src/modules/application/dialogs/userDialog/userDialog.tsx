import {
    AddressOutput,
    Button,
    Dialog,
    IconType,
    MemberAvatar,
} from '@aragon/gov-ui-kit';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { exploreDaoFilterParam } from '@/modules/explore/components/exploreDaos/exploreDaos';
import { exploreDaosSectionId } from '@/modules/explore/pages/exploreDaosPage';
import { workspaceUrlUtils } from '@/modules/workspace/utils/workspaceUrlUtils';
import {
    type IDialogComponentProps,
    useDialogContext,
} from '@/shared/components/dialogProvider';
import { Link as RouterLink } from '@/shared/components/link';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useDaoRoute } from '@/shared/hooks/useDaoRoute';
import { useConnectedUser } from '../../hooks/useConnectedUser';

export interface IUserDialogProps extends IDialogComponentProps {}

export const UserDialog: React.FC<IUserDialogProps> = (props) => {
    const { id } = props.location;

    const { t } = useTranslations();

    const { close } = useDialogContext();
    const {
        address,
        ensName,
        displayName,
        avatarSrc,
        addressLink,
        profileMode,
        openProfile,
        disconnect,
    } = useConnectedUser();

    const router = useRouter();
    // The route the dialog was opened on: the member link stays on the account and in the workspace it was opened on.
    const route = useDaoRoute();
    const handleMyDaosClick = () => {
        router.push(
            `/?${exploreDaoFilterParam}=member#${exploreDaosSectionId}`,
        );
        close(id);
    };

    // Close dialog if user disconnects
    useEffect(() => {
        if (address == null) {
            close(id);
        }
    }, [address, id, close]);

    if (address == null) {
        return null;
    }

    const hasAragonProfile = ensName != null;
    const memberProfileHref =
        route.account != null && address != null
            ? workspaceUrlUtils.getMemberUrl(route, route.account, address)
            : undefined;
    const avatar = (
        <MemberAvatar
            address={address}
            avatarSrc={avatarSrc}
            responsiveSize={{ sm: 'xl' }}
            size="lg"
        />
    );

    return (
        <Dialog.Content
            className="flex flex-col gap-section pt-inset-surface-wide--fixed-32 pb-inset-surface-flat--fixed-16"
            noInset={true}
        >
            <div className="flex flex-col gap-related px-inset-surface-wide--fixed-32">
                <div className="flex items-start justify-between">
                    {memberProfileHref != null ? (
                        <RouterLink
                            href={memberProfileHref}
                            onClick={() => close(id)}
                        >
                            {avatar}
                        </RouterLink>
                    ) : (
                        avatar
                    )}
                    <div className="flex gap-related--fixed-8">
                        {profileMode === 'edit' && (
                            <Button
                                iconLeft={IconType.PEN}
                                onClick={() => openProfile('edit')}
                                size="md"
                                variant="tertiary"
                            />
                        )}
                        <Button
                            iconLeft={IconType.LOGOUT}
                            onClick={disconnect}
                            size="md"
                            variant="tertiary"
                        />
                    </div>
                </div>
                {hasAragonProfile ? (
                    <div className="flex flex-col gap-tight">
                        <p className="type-title-group--profile-card text-surface-primary">
                            {displayName}
                        </p>
                        {/* The address only: the name above is its ENS name; the popover lists its names. */}
                        <AddressOutput
                            address={address}
                            className="type-supporting--body-size"
                            href={addressLink}
                            mode="address"
                        />
                    </div>
                ) : (
                    <AddressOutput
                        address={address}
                        className="type-title-group--profile-card-address text-surface-primary"
                    />
                )}
            </div>
            <div className="flex flex-col gap-related px-inset-surface-wide--fixed-32">
                <div className="flex flex-col gap-group--fixed-12">
                    <Button
                        className="w-full"
                        onClick={handleMyDaosClick}
                        size="md"
                        variant="tertiary"
                    >
                        {t('app.application.userDialog.myDaos')}
                    </Button>
                    {profileMode === 'create' && (
                        <Button
                            className="w-full"
                            onClick={() => openProfile('create')}
                            size="md"
                            variant="primary"
                        >
                            {t(
                                'app.application.userDialog.createAragonProfile',
                            )}
                        </Button>
                    )}
                </div>
                {profileMode === 'create' && (
                    <p className="text-center type-body-compact--unstepped text-surface-secondary">
                        {t('app.application.userDialog.description')}
                    </p>
                )}
            </div>
        </Dialog.Content>
    );
};
