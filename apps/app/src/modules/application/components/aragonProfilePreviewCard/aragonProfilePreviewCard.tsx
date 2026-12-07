'use client';

import { AddressOutput, Card, MemberAvatar, Tag } from '@aragon/gov-ui-kit';
import type { Address } from 'viem';
import { useTranslations } from '@/shared/components/translationsProvider';

export interface IAragonProfilePreviewCardProps {
    /** Wallet address of the profile owner. */
    address?: Address;
    /** ENS name to display as the profile label. */
    label: string;
    /** Optional avatar image URL. */
    avatarSrc?: string;
    /** Optional ENS name passed to MemberAvatar for avatar resolution. */
    ensName?: string;
}

export const AragonProfilePreviewCard: React.FC<
    IAragonProfilePreviewCardProps
> = (props) => {
    const { address, label, avatarSrc, ensName } = props;

    const { t } = useTranslations();

    return (
        <Card className="w-full px-inset-surface-wide py-0 shadow-surface-sm">
            <div className="flex flex-col gap-related py-inset-surface-wide">
                <div className="flex items-center gap-group">
                    <MemberAvatar
                        address={address}
                        avatarSrc={avatarSrc}
                        ensName={ensName}
                        size="md"
                    />
                    <div className="flex flex-1 justify-end">
                        <Tag
                            label={t(
                                'app.application.aragonProfilePreviewCard.you',
                            )}
                        />
                    </div>
                </div>
                <p className="truncate type-title-group--profile-card text-surface-primary">
                    {label}
                </p>
                {/* The wallet the name belongs to, in full: the card sits on the dialogs that sign for it. */}
                {address != null && <AddressOutput address={address} />}
            </div>
        </Card>
    );
};
