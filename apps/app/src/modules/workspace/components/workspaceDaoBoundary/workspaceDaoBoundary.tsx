import {
    dehydrate,
    HydrationBoundary,
    QueryClient,
} from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { daoOptions } from '@/shared/api/daoService';

export interface IWorkspaceDaoBoundaryProps {
    /**
     * ID of the DAO, i.e. the ID of the DAO account.
     */
    daoId: string;
    /**
     * Children reading the DAO.
     */
    children?: ReactNode;
}

/**
 * Reads the DAO of a DAO account and hydrates it for the DAO page below, the way `LayoutDao` does for `/dao/…`. A
 * failed read throws, for the error boundary to catch: the DAO pages render nothing without their DAO.
 */
export const WorkspaceDaoBoundary: React.FC<
    IWorkspaceDaoBoundaryProps
> = async (props) => {
    const { daoId, children } = props;

    const queryClient = new QueryClient();
    await queryClient.fetchQuery(daoOptions({ urlParams: { id: daoId } }));

    return (
        <HydrationBoundary state={dehydrate(queryClient)}>
            {children}
        </HydrationBoundary>
    );
};
