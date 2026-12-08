import type { TokenVotingMemberDTO } from '@aragon/aragon-domain';
import { MemberDataListItem } from '@aragon/gov-ui-kit';
import { formatUnits } from 'viem';
import { workspaceUrlUtils } from '@/modules/workspace/utils/workspaceUrlUtils';
import { type IDaoPlugin, useDao } from '@/shared/api/daoService';
import { useDaoRoute } from '@/shared/hooks/useDaoRoute';
import { bigIntUtils } from '@/shared/utils/bigIntUtils';
import type { ITokenMemberListPluginSettings } from '../tokenMemberListBase';

export interface ITokenMemberListItemProps {
    /**
     * Member to display the information for.
     */
    member: TokenVotingMemberDTO;
    /**
     * ID of the DAO the user is member of.
     */
    daoId: string;
    /**
     * Plugin to display the member for.
     */
    plugin: IDaoPlugin<ITokenMemberListPluginSettings>;
    /**
     * Selected member source to preserve on the details route.
     */
    memberSourceId?: string;
    /**
     * Whether the member is the current user's delegate.
     */
    isDelegate?: boolean;
}

export const TokenMemberListItem: React.FC<ITokenMemberListItemProps> = (
    props,
) => {
    const { member, plugin, daoId, isDelegate, memberSourceId } = props;

    const tokenDecimals = plugin.settings.token.decimals;
    const parsedVotingPower = formatUnits(
        bigIntUtils.safeParse(member.votingPower),
        tokenDecimals,
    );
    const { data: dao } = useDao({ urlParams: { id: daoId } });
    const route = useDaoRoute();

    return (
        <MemberDataListItem.Structure
            address={member.address}
            className="min-w-0"
            delegationCount={member.delegationCount}
            href={
                dao == null
                    ? undefined
                    : workspaceUrlUtils.getMemberUrl(
                          route,
                          dao,
                          member.address,
                          dao,
                          memberSourceId,
                      )
            }
            isDelegate={isDelegate}
            key={member.address}
            tokenAmount={parsedVotingPower}
        />
    );
};
