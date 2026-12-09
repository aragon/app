import { workspaceUrlUtils } from '@/modules/workspace/utils/workspaceUrlUtils';
import type { IDao } from '@/shared/api/daoService';
import type { DaoRoute } from '@/shared/hooks/useDaoRoute';
import type { IDaoHeaderAction } from '@/shared/utils/daoUtils';
import ClaimImage from '../assets/boundless-img-claim.png';
import GovernImage from '../assets/boundless-img-govern.png';
import StakeImage from '../assets/boundless-img-stake.png';

/**
 * Actions of the page header. The internal ones lead to the lists of the DAO: its pages on a DAO route, the sections of
 * the workspace, scoped to the DAO by the carried selection, inside a workspace.
 */
export const getActions = (dao: IDao, route: DaoRoute): IDaoHeaderAction[] => [
    {
        title: 'app.daos.boundless.boundlessPageHeader.actions.claim.title',
        description:
            'app.daos.boundless.boundlessPageHeader.actions.claim.description',
        image: ClaimImage,
        href: 'https://airdrop.boundless.network/',
        isExternal: true,
    },
    {
        title: 'app.daos.boundless.boundlessPageHeader.actions.stake.title',
        description:
            'app.daos.boundless.boundlessPageHeader.actions.stake.description',
        image: StakeImage,
        href: 'https://staking.boundless.network',
        isExternal: true,
    },
    {
        title: 'app.daos.boundless.boundlessPageHeader.actions.govern.title',
        description:
            'app.daos.boundless.boundlessPageHeader.actions.govern.description',
        image: GovernImage,
        href: workspaceUrlUtils.getDaoSectionUrl(route, 'proposals', dao) ?? '',
        isExternal: false,
    },
];
