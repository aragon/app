import type { Route } from 'next';
import type { ReactNode } from 'react';
import { LayoutWizard } from '@/modules/application/components/layouts/layoutWizard';
import type { IDaoPageParams } from '@/shared/types';

export interface ILayoutWizardCreateProcessProps {
    /**
     * URL parameters of the create process page.
     */
    params: Promise<IDaoPageParams>;
    /**
     * Where the wizard exits to. Defaults to the settings of the DAO; a workspace passes the settings of its account.
     */
    exitPath?: string;
    /**
     * Children of the layout.
     */
    children?: ReactNode;
}

export const LayoutWizardCreateProcess: React.FC<
    ILayoutWizardCreateProcessProps
> = async (props) => {
    const { params, exitPath, ...otherProps } = props;
    const { addressOrEns, network } = await params;

    return (
        <LayoutWizard
            exitPath={
                (exitPath ??
                    // biome-ignore lint/plugin/noLegacyDaoUrl: legacy route, the default exit of the DAO wizard; the workspace passes its own
                    `/dao/${network}/${addressOrEns}/settings`) as Route
            }
            name="app.createDao.layoutWizardCreateProcess.name"
            params={params}
            {...otherProps}
        />
    );
};
