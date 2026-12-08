'use client';

import { useDao } from '@/shared/api/daoService';
import { useDaoPlugins } from '@/shared/hooks/useDaoPlugins';
import { PluginType } from '@/shared/types';
import { DaoProcessDetailsPageContent } from './daoProcessDetailsPageContent';

export interface IDaoProcessDetailsPageClientProps {
    /**
     * Slug of the process.
     */
    slug: string;
    /**
     * ID of the DAO.
     */
    daoId: string;
}

export const DaoProcessDetailsPageClient: React.FC<
    IDaoProcessDetailsPageClientProps
> = (props) => {
    const { slug, daoId } = props;

    const { data: dao } = useDao({ urlParams: { id: daoId } });

    const plugin = useDaoPlugins({
        daoId,
        slug: slug.toLowerCase(),
        type: PluginType.PROCESS,
        includeSubPlugins: true,
        includeLinkedAccounts: true,
    })?.[0]?.meta;

    // On a workspace account page loaded directly, the DAO can be missing on the first render: the sidebar creates its
    // query before the account layout hydrates it, and the hydration of a query that exists already waits for an effect.
    if (dao == null || plugin == null) {
        return null;
    }

    return (
        <DaoProcessDetailsPageContent
            dao={dao}
            daoId={daoId}
            plugin={plugin}
            slug={slug}
        />
    );
};
