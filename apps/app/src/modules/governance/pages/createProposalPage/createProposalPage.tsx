import type { IWorkspaceUrlParams } from '@/modules/workspace/utils/workspaceUrlUtils';
import { Page } from '@/shared/components/page';
import { daoUtils } from '@/shared/utils/daoUtils';
import type { ICreateProposalPageParams } from '../../types';
import { CreateProposalPageClient } from './createProposalPageClient';

export interface ICreateProposalPageProps {
    /**
     * DAO page parameters.
     */
    params: Promise<ICreateProposalPageParams>;
    /**
     * Exit of the wizard when the reader cannot create the proposal. Defaults to the proposals of the DAO.
     */
    exitPath?: string;
    /**
     * Workspace selection of the wizard, set when the wizard runs inside a workspace.
     */
    workspaceParams?: IWorkspaceUrlParams;
}

export const CreateProposalPage: React.FC<ICreateProposalPageProps> = async (
    props,
) => {
    const { params, exitPath, workspaceParams } = props;
    const { addressOrEns, network, pluginAddress } = await params;
    const daoId = await daoUtils.resolveDaoId({ addressOrEns, network });

    return (
        <Page.Container>
            <CreateProposalPageClient
                daoId={daoId}
                exitPath={exitPath}
                pluginAddress={pluginAddress}
                workspaceParams={workspaceParams}
            />
        </Page.Container>
    );
};
