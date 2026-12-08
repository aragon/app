'use client';

import {
    addressUtils,
    DataListContainer,
    DataListPagination,
    DataListRoot,
    VoteDataListItem,
    type VoteIndicator,
} from '@aragon/gov-ui-kit';
import { useWalletAccount } from '@/modules/application/hooks/useWalletAccount';
import { VoteListFallback } from '@/modules/governance/components/voteList/voteListFallback';
import { workspaceUrlUtils } from '@/modules/workspace/utils/workspaceUrlUtils';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useDaoPlugins } from '@/shared/hooks/useDaoPlugins';
import { useDaoRoute } from '@/shared/hooks/useDaoRoute';
import { PluginType } from '@/shared/types';
import { daoUtils } from '@/shared/utils/daoUtils';
import { useSafeMultisigBodyState } from '../../hooks/useSafeMultisigBodyState';
import type {
    ISafeMultisigVoteListProps,
    ISafeMultisigVoteListViewProps,
} from './safeMultisigVoteList.api';

const signersPerPage = 6;

const translationKey = 'app.plugins.safeMultisig.safeMultisigVoteList';

type SafeMultisigProposalVoteListProps = ISafeMultisigVoteListProps &
    Required<Pick<ISafeMultisigVoteListProps, 'body' | 'proposal' | 'stage'>>;

export const SafeMultisigVoteList: React.FC<ISafeMultisigVoteListProps> = (
    props,
) => {
    const { body, proposal, stage } = props;

    // The shared vote-list slot also renders on member pages, where no proposal exists.
    if (body == null || proposal == null || stage == null) {
        return <VoteListFallback />;
    }

    return (
        <SafeMultisigProposalVoteList
            {...props}
            body={body}
            proposal={proposal}
            stage={stage}
        />
    );
};

const SafeMultisigProposalVoteList: React.FC<
    SafeMultisigProposalVoteListProps
> = (props) => {
    const { proposal, body, stage, isVeto } = props;
    const network = proposal.network;

    const { address: connectedAddress } = useWalletAccount();
    const route = useDaoRoute();

    const { safeInfo, signers } = useSafeMultisigBodyState({
        network,
        address: body,
        proposal,
        stage,
    });

    // Owner links point at the Safe's own members tab, identified by the canonical Safe body
    // record. A Safe the DAO does not carry as a body has no tab to open, so the row is not a link.
    const safeDaoId = `${network}-${proposal.daoAddress}`;

    const { address: safeDaoAddress, network: safeDaoNetwork } =
        daoUtils.parseDaoId(safeDaoId);
    const safeBodyPlugin = useDaoPlugins({
        daoId: safeDaoId,
        type: PluginType.BODY,
        pluginAddress: body,
        includeSubPlugins: true,
        includeLinkedAccounts: true,
    })?.at(0);

    // The DAO page on a DAO route, the workspace one inside a workspace.
    const getSignerHref =
        safeBodyPlugin == null
            ? undefined
            : (signer: string) =>
                  workspaceUrlUtils.getMemberUrl(
                      route,
                      { network: safeDaoNetwork, address: safeDaoAddress },
                      signer,
                      undefined,
                      safeBodyPlugin.uniqueId,
                  );

    return (
        <SafeMultisigVoteListView
            connectedAddress={connectedAddress}
            getSignerHref={getSignerHref}
            isLoading={safeInfo == null}
            isVeto={isVeto}
            signers={signers}
        />
    );
};

/**
 * Confirmations of a Safe transaction, independent of where the transaction comes from.
 */
export const SafeMultisigVoteListView: React.FC<
    ISafeMultisigVoteListViewProps
> = (props) => {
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
                    <SafeMultisigVoteListItem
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

interface ISafeMultisigVoteListItemProps {
    signer: string;
    href?: string;
    voteIndicator: VoteIndicator;
}

/**
 * A single confirmation. The kit names the owner through the address book and fetches its avatar by address.
 */
const SafeMultisigVoteListItem: React.FC<ISafeMultisigVoteListItemProps> = (
    props,
) => {
    const { signer, href, voteIndicator } = props;

    return (
        <VoteDataListItem.Structure
            href={href}
            voteIndicator={voteIndicator}
            voter={{ address: signer }}
        />
    );
};
