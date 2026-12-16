import { workspaceUrlUtils } from '@/modules/workspace/utils/workspaceUrlUtils';
import type { IDao } from '@/shared/api/daoService';
import type { DaoRoute } from '@/shared/hooks/useDaoRoute';
import type { IDaoHeaderAction } from '@/shared/utils/daoUtils';

/**
 * Actions of the page header. The internal ones lead to the lists of the DAO: its pages on a DAO route, the sections of
 * the workspace, scoped to the DAO by the carried selection, inside a workspace.
 */
export const getActions = (dao: IDao, route: DaoRoute): IDaoHeaderAction[] => [
    {
        title: 'app.daos.cryptex.cryptexPageHeader.actions.getCtx.title',
        description:
            'app.daos.cryptex.cryptexPageHeader.actions.getCtx.description',
        href: 'https://www.coinbase.com/en-es/price/cryptex-finance',
        isExternal: true,
    },
    {
        title: 'app.daos.cryptex.cryptexPageHeader.actions.stake.title',
        description:
            'app.daos.cryptex.cryptexPageHeader.actions.stake.description',
        href: workspaceUrlUtils.getDaoSectionUrl(route, 'members', dao) ?? '',
        isExternal: false,
    },
    {
        title: 'app.daos.cryptex.cryptexPageHeader.actions.govern.title',
        description:
            'app.daos.cryptex.cryptexPageHeader.actions.govern.description',
        href: workspaceUrlUtils.getDaoSectionUrl(route, 'proposals', dao) ?? '',
        isExternal: false,
    },
];
