import { invariant } from '@aragon/gov-ui-kit';
import type { Hex } from 'viem';
import { workspaceUrlUtils } from '@/modules/workspace/utils/workspaceUrlUtils';
import type { IDao } from '@/shared/api/daoService';
import type { IDialogComponentProps } from '@/shared/components/dialogProvider';
import { useTranslations } from '@/shared/components/translationsProvider';
import {
    type IWizardDetailsDialogStep,
    WizardDetailsDialog,
} from '@/shared/components/wizardDetailsDialog';
import { useDaoRoute } from '@/shared/hooks/useDaoRoute';
import { useHelpCenterLink } from '@/shared/hooks/useHelpCenterLink';

export interface ICreateProcessDetailsDialogParams {
    /**
     * DAO to create the governance process for. The wizard link is built on the route the dialog was opened on: the
     * wizard of the DAO, or of the workspace account inside a workspace.
     */
    dao?: Pick<IDao, 'network' | 'address'> & Partial<Pick<IDao, 'ens'>>;
    /**
     * Plugin address used to create a proposal for adding a new process.
     */
    pluginAddress?: Hex;
    /**
     * Callback function to be called when the get started action is clicked.
     */
    onActionClick?: () => void;
}

export interface ICreateProcessDetailsDialogProps
    extends IDialogComponentProps<ICreateProcessDetailsDialogParams> {}

export const CreateProcessDetailsDialog: React.FC<
    ICreateProcessDetailsDialogProps
> = (props) => {
    const { location } = props;
    const { id } = location;

    invariant(
        location.params != null,
        'CreateProcessDetailsDialog: required parameters must be set.',
    );
    const { dao, pluginAddress, onActionClick } = location.params;

    const { t } = useTranslations();
    const route = useDaoRoute();

    // Staged governance processes on the help center, the SPP page of the developer portal while
    // the help center is off.
    const infoLink = useHelpCenterLink({
        path: '/governance/process#staged-governance-processes',
        fallback:
            'https://docs.aragon.org/spp/1.x/index.html#staged_governance_processes',
    });

    const steps: IWizardDetailsDialogStep[] = [
        {
            label: t('app.createDao.createProcessDetailsDialog.steps.describe'),
            icon: 'LABELS',
        },
        {
            label: t('app.createDao.createProcessDetailsDialog.steps.design'),
            icon: 'USERS',
        },
        {
            label: t(
                'app.createDao.createProcessDetailsDialog.steps.designate',
            ),
            icon: 'SETTINGS',
        },
        {
            label: t(
                'app.createDao.createProcessDetailsDialog.steps.permissions',
            ),
            icon: 'SMART_CONTRACT',
        },
    ];

    return (
        <WizardDetailsDialog
            actionLabel={t(
                'app.createDao.createProcessDetailsDialog.actionLabel',
            )}
            description={t(
                'app.createDao.createProcessDetailsDialog.description',
            )}
            dialogId={id}
            infoLink={infoLink}
            onActionClick={onActionClick}
            steps={steps}
            title={t('app.createDao.createProcessDetailsDialog.title')}
            wizardLink={
                pluginAddress && dao
                    ? workspaceUrlUtils.getDaoAccountUrl(
                          route,
                          dao,
                          `create/${pluginAddress}/process`,
                      )
                    : undefined
            }
        />
    );
};
