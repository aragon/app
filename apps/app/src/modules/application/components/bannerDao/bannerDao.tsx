'use client';

import { Button, IconType, invariant } from '@aragon/gov-ui-kit';
import { useSelectedLayoutSegment } from 'next/navigation';
import type { Hex } from 'viem';
import { CreateDaoDialogId } from '@/modules/createDao/constants/createDaoDialogId';
import type { ICreateProcessDetailsDialogParams } from '@/modules/createDao/dialogs/createProcessDetailsDialog';
import { daoMembersPageFilterParam } from '@/modules/governance/pages/daoMembersPage';
import type { IDao } from '@/shared/api/daoService';
import { Banner } from '@/shared/components/banner';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { useFeatureFlags } from '@/shared/components/featureFlagsProvider';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useAdminStatus } from '@/shared/hooks/useAdminStatus';
import { daoUtils } from '../../../../shared/utils/daoUtils';

export interface IBannerDaoProps {
    /**
     * DAO to check admin status for a user.
     */
    dao: IDao;
}

export const BannerDao: React.FC<IBannerDaoProps> = (props) => {
    const { dao } = props;

    const { t } = useTranslations();
    const { open } = useDialogContext();
    const { isEnabled } = useFeatureFlags();
    const segment = useSelectedLayoutSegment();

    const { isAdminMember, adminPlugin } = useAdminStatus({
        daoId: dao.id,
        network: dao.network,
    });

    // biome-ignore lint/plugin/noLegacyDaoUrl: legacy route, migrates with the DAO layout
    const daoUrl = daoUtils.getDaoUrl(dao)!;

    const handleBannerActionClick = () => {
        invariant(adminPlugin != null, 'BannerDao: admin plugin is expected.');
        const params: ICreateProcessDetailsDialogParams = {
            dao,
            pluginAddress: adminPlugin.address as Hex,
        };
        open(CreateDaoDialogId.CREATE_PROCESS_DETAILS, { params });
    };

    const isSettingsPage = segment === 'settings';

    const displayAdminMemberBanner =
        isAdminMember && isEnabled('governanceDesigner');

    const bannerType = displayAdminMemberBanner
        ? 'adminMember'
        : adminPlugin
          ? 'adminPlugin'
          : null;

    if (bannerType == null || !isSettingsPage) {
        return null;
    }

    return (
        <Banner message={t(`app.application.bannerDao.${bannerType}.message`)}>
            <div className="flex gap-group--fixed-12">
                {bannerType === 'adminMember' && (
                    <Button
                        iconLeft={IconType.PLUS}
                        onClick={handleBannerActionClick}
                        size="sm"
                        variant="secondary"
                    >
                        {t('app.application.bannerDao.adminMember.action')}
                    </Button>
                )}
                {bannerType === 'adminPlugin' && (
                    <Button
                        href={`${daoUrl}/members?${daoMembersPageFilterParam}=${adminPlugin!.slug}`}
                        iconRight={IconType.CHEVRON_RIGHT}
                        size="sm"
                        variant="tertiary"
                    >
                        {t('app.application.bannerDao.adminPlugin.action')}
                    </Button>
                )}
            </div>
        </Banner>
    );
};
