import {
    AddressOutput,
    Button,
    ChainEntityType,
    Dialog,
    IconType,
    MemberAvatar,
    useBlockExplorer,
} from '@aragon/gov-ui-kit';
import { useDisconnect } from '@reown/appkit/react';
import { useParams, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useEnsAvatar, useEnsName } from '@/modules/ens';
import { exploreDaoFilterParam } from '@/modules/explore/components/exploreDaos/exploreDaos';
import { exploreDaosSectionId } from '@/modules/explore/pages/exploreDaosPage';
import {
    type IDialogComponentProps,
    useDialogContext,
} from '@/shared/components/dialogProvider';
import { useFeatureFlags } from '@/shared/components/featureFlagsProvider';
import { Link as RouterLink } from '@/shared/components/link';
import { useTranslations } from '@/shared/components/translationsProvider';
import { ApplicationDialogId } from '../../constants/applicationDialogId';
import { useWalletAccount } from '../../hooks/useWalletAccount';

export interface IUserDialogProps extends IDialogComponentProps {}

export const UserDialog: React.FC<IUserDialogProps> = (props) => {
    const { id } = props.location;

    const { t } = useTranslations();

    const { close, open } = useDialogContext();
    const { isEnabled } = useFeatureFlags();
    const isAragonProfileEnabled = isEnabled('aragonProfiles');
    const isWorkspacesEnabled = isEnabled('workspaces');
    const { address, chainId } = useWalletAccount();
    const { disconnect } = useDisconnect();

    const { data: ensName } = useEnsName(address);
    const { data: displayName } = useEnsName(address, {
        stripAragonRegistrySuffix: true,
    });
    const { data: ensAvatar } = useEnsAvatar(ensName);

    const { buildEntityUrl } = useBlockExplorer();
    const addressLink = buildEntityUrl({
        type: ChainEntityType.ADDRESS,
        id: address,
        chainId,
    });

    const router = useRouter();
    const { network, addressOrEns } = useParams<{
        network?: string;
        addressOrEns?: string;
    }>();

    const handleCreateAragonProfile = () =>
        open(ApplicationDialogId.ARAGON_PROFILE_INTRO, {
            stack: true,
            disableOutsideClick: true,
            params: { mode: 'create' },
        });

    const handleEditAragonProfile = () =>
        open(ApplicationDialogId.ARAGON_PROFILE_INTRO, {
            stack: true,
            disableOutsideClick: true,
            params: { mode: 'edit' },
        });

    // With workspaces on, the home route is the sign-in landing, which is where a disconnected user belongs. With
    // the flag off that route is the Explore list instead, so the user stays where they are.
    const handleDisconnect = async () => {
        await disconnect();

        if (isWorkspacesEnabled) {
            router.replace('/');
        }
    };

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
        network != null && addressOrEns != null
            ? `/dao/${network}/${addressOrEns}/members/${address}`
            : undefined;
    const avatar = (
        <MemberAvatar
            address={address}
            avatarSrc={ensAvatar ?? undefined}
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
                        {hasAragonProfile && isAragonProfileEnabled && (
                            <Button
                                iconLeft={IconType.PEN}
                                onClick={handleEditAragonProfile}
                                size="md"
                                variant="tertiary"
                            />
                        )}
                        <Button
                            iconLeft={IconType.LOGOUT}
                            onClick={handleDisconnect}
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
                        {/* The address only: resolving it would repeat the profile name above, which titles its popover. */}
                        <AddressOutput
                            address={address}
                            addressOnly={true}
                            className="type-supporting--body-size"
                            href={addressLink}
                            label={displayName ?? undefined}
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
                    {!hasAragonProfile && isAragonProfileEnabled && (
                        <Button
                            className="w-full"
                            onClick={handleCreateAragonProfile}
                            size="md"
                            variant="primary"
                        >
                            {t(
                                'app.application.userDialog.createAragonProfile',
                            )}
                        </Button>
                    )}
                </div>
                {!hasAragonProfile && isAragonProfileEnabled && (
                    <p className="text-center type-body-compact--unstepped text-surface-secondary">
                        {t('app.application.userDialog.description')}
                    </p>
                )}
            </div>
        </Dialog.Content>
    );
};
