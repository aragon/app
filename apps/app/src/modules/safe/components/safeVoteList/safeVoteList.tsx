'use client';

import {
    addressUtils,
    DataListContainer,
    DataListPagination,
    DataListRoot,
    VoteDataListItem,
    type VoteIndicator,
} from '@aragon/gov-ui-kit';
import { useTranslations } from '@/shared/components/translationsProvider';

export interface ISafeVoteListProps {
    /**
     * Addresses of the owners that confirmed the transaction.
     */
    signers: string[];
    /**
     * Connected account, listed first when it is one of the signers.
     */
    connectedAddress?: string;
    /**
     * Builds the link of a signer row. Rows are not links when not set.
     */
    getSignerHref?: (signer: string) => string | undefined;
    /**
     * Defines if the Safe vetoes rather than approves.
     */
    isVeto?: boolean;
    /**
     * Renders the list skeleton while the Safe state is loading.
     */
    isLoading?: boolean;
}

const signersPerPage = 6;

const translationKey = 'app.safe.safeVoteList';

/**
 * Confirmations of a Safe transaction, independent of where the transaction comes from.
 */
export const SafeVoteList: React.FC<ISafeVoteListProps> = (props) => {
    const {
        signers,
        connectedAddress,
        getSignerHref,
        isVeto,
        isLoading = false,
    } = props;

    const { t } = useTranslations();

    // A Safe confirmation is only ever agreement: an owner signs or does not, so there is no
    // against-indicator to render here.
    const voteIndicator: VoteIndicator = isVeto === true ? 'veto' : 'approve';

    // The owner reading the card cares first about whether their own signature is on the transaction.
    const orderedSigners = [...signers].sort((a, b) => {
        const aIsViewer = addressUtils.isAddressEqual(a, connectedAddress);
        const bIsViewer = addressUtils.isAddressEqual(b, connectedAddress);

        return Number(bIsViewer) - Number(aIsViewer);
    });

    return (
        <DataListRoot
            entityLabel={t(`${translationKey}.entity`)}
            itemsCount={orderedSigners.length}
            pageSize={signersPerPage}
            state={isLoading ? 'initialLoading' : 'idle'}
        >
            <DataListContainer
                emptyState={{
                    heading: t(`${translationKey}.empty.heading`),
                    description: t(`${translationKey}.empty.description`),
                    objectIllustration: { object: 'USERS' },
                }}
                SkeletonElement={VoteDataListItem.Skeleton}
            >
                {orderedSigners.map((signer) => (
                    <SafeVoteListItem
                        href={getSignerHref?.(signer)}
                        key={signer}
                        signer={signer}
                        voteIndicator={voteIndicator}
                    />
                ))}
            </DataListContainer>
            <DataListPagination />
        </DataListRoot>
    );
};

interface ISafeVoteListItemProps {
    signer: string;
    href?: string;
    voteIndicator: VoteIndicator;
}

/**
 * A single confirmation. The kit names the owner through the address book and fetches its avatar by address.
 */
const SafeVoteListItem: React.FC<ISafeVoteListItemProps> = (props) => {
    const { signer, href, voteIndicator } = props;

    return (
        <VoteDataListItem.Structure
            href={href}
            voteIndicator={voteIndicator}
            voter={{ address: signer }}
        />
    );
};
