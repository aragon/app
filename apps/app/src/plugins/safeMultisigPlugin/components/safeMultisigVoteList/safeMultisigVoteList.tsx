'use client';

import { useWalletAccount } from '@/modules/application/hooks/useWalletAccount';
import { VoteListFallback } from '@/modules/governance/components/voteList/voteListFallback';
import { SafeVoteList } from '@/modules/safe/components/safeVoteList';
import { workspaceUrlUtils } from '@/modules/workspace/utils/workspaceUrlUtils';
import { useDaoPlugins } from '@/shared/hooks/useDaoPlugins';
import { useDaoRoute } from '@/shared/hooks/useDaoRoute';
import { PluginType } from '@/shared/types';
import { daoUtils } from '@/shared/utils/daoUtils';
import { useSafeMultisigBodyState } from '../../hooks/useSafeMultisigBodyState';
import type { ISafeMultisigVoteListProps } from './safeMultisigVoteList.api';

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
                      { body: safeBodyPlugin.uniqueId },
                  );

    return (
        <SafeVoteList
            connectedAddress={connectedAddress}
            getSignerHref={getSignerHref}
            isLoading={safeInfo == null}
            isVeto={isVeto}
            signers={signers}
        />
    );
};
