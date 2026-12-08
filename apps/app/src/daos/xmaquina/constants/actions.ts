import { workspaceUrlUtils } from '@/modules/workspace/utils/workspaceUrlUtils';
import type { IDao } from '@/shared/api/daoService';
import type { DaoRoute } from '@/shared/hooks/useDaoRoute';
import type { IDaoHeaderAction } from '@/shared/utils/daoUtils';
import ClaimIcon from '../assets/xmaquina_claim.svg';
import GovernIcon from '../assets/xmaquina_govern.svg';
import StakeIcon from '../assets/xmaquina_stake.svg';

/**
 * Actions of the page header. The internal ones lead to the lists of the DAO: its pages on a DAO route, the sections of
 * the workspace, scoped to the DAO by the carried selection, inside a workspace.
 */
export const getActions = (dao: IDao, route: DaoRoute): IDaoHeaderAction[] => [
    {
        title: 'app.daos.xmaquina.xmaquinaPageHeader.actions.stake.title',
        description:
            'app.daos.xmaquina.xmaquinaPageHeader.actions.stake.description',
        image: StakeIcon as string,
        href: 'https://dao.xmaquina.io/stake',
        isExternal: true,
    },
    {
        title: 'app.daos.xmaquina.xmaquinaPageHeader.actions.govern.title',
        description:
            'app.daos.xmaquina.xmaquinaPageHeader.actions.govern.description',
        image: GovernIcon as string,
        href: workspaceUrlUtils.getDaoSectionUrl(route, 'proposals', dao) ?? '',
        isExternal: false,
    },
    {
        title: 'app.daos.xmaquina.xmaquinaPageHeader.actions.claim.title',
        description:
            'app.daos.xmaquina.xmaquinaPageHeader.actions.claim.description',
        image: ClaimIcon as string,
        href: 'https://genesis.xmaquina.io/',
        isExternal: true,
    },
];
