import { Icon, IconType } from '@aragon/gov-ui-kit';
import { useTranslations } from '@/shared/components/translationsProvider';
import { PermissionsListHeaderLabel } from './permissionsListHeaderLabel';

export const PermissionsListHeader: React.FC = () => {
    const { t } = useTranslations();

    return (
        // Sticks to the top of the window beside the sidebar, and under the top bar where the sidebar is hidden (the bar
        // measures its own height into the variable).
        // The page colour fades out at the bottom, and a masked blur lets the rows show through as they scroll under.
        <div className="sticky top-(--app-top-bar-height) z-20 hidden md:block screen-lg:top-0">
            <div
                aria-hidden={true}
                className="pointer-events-none absolute inset-0 mask-b-from-60% backdrop-blur-sm"
            />
            <div className="relative flex items-baseline justify-between gap-x-group-stepped gradient-body-to-b px-inset-item pt-inset-tight--fixed-4 pb-inset-item-flat--fixed-16 type-supporting--compact-detail text-surface-secondary">
                <div className="grid w-full grid-cols-4 gap-group">
                    <PermissionsListHeaderLabel
                        labelKey="app.settings.permissionsList.header.who"
                        tooltipKey="app.settings.permissionsList.header.whoTooltip"
                        tooltipLabelKey="app.settings.permissionsList.header.whoTooltipLabel"
                    />
                    <PermissionsListHeaderLabel
                        labelKey="app.settings.permissionsList.header.where"
                        tooltipKey="app.settings.permissionsList.header.whereTooltip"
                        tooltipLabelKey="app.settings.permissionsList.header.whereTooltipLabel"
                    />
                    <span>
                        {t('app.settings.permissionsList.header.permission')}
                    </span>
                    <span>
                        {t('app.settings.permissionsList.header.condition')}
                    </span>
                </div>
                <span
                    aria-hidden="true"
                    className="invisible inline-flex shrink-0"
                >
                    <Icon icon={IconType.CHEVRON_DOWN} size="sm" />
                </span>
            </div>
        </div>
    );
};
