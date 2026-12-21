import { Dropdown, IconType } from '@aragon/gov-ui-kit';
import { useTranslations } from '@/shared/components/translationsProvider';

export interface IActionsMoreMenuProps {
    /**
     * Downloads the actions as a JSON file.
     */
    onDownloadActions: () => void;
    /**
     * Removes all the actions.
     */
    onRemoveAllActions: () => void;
    /**
     * Whether the actions are being prepared for the download (e.g. pinned to IPFS).
     */
    isPinning?: boolean;
    /**
     * Whether the last download failed while preparing the actions: the item offers to retry.
     */
    hasPinErrors?: boolean;
    /**
     * Size of the menu button: `md` beside the actions, `lg` in a wizard footer.
     * @default md
     */
    size?: 'md' | 'lg';
}

/**
 * The "More" menu of a list of actions being composed: download them as JSON, or remove them all.
 */
export const ActionsMoreMenu: React.FC<IActionsMoreMenuProps> = (props) => {
    const {
        onDownloadActions,
        onRemoveAllActions,
        isPinning = false,
        hasPinErrors = false,
        size = 'md',
    } = props;

    const { t } = useTranslations();

    const downloadLabel = isPinning
        ? t('app.governance.actionComposer.downloadPinning')
        : hasPinErrors
          ? t('app.governance.actionComposer.retry')
          : t('app.governance.actionComposer.downloadAsJSON');

    return (
        <Dropdown.Container
            constrainContentWidth={false}
            label={t('app.governance.actionComposer.moreActions')}
            size={size}
            variant="tertiary"
        >
            <Dropdown.Item
                disabled={isPinning}
                icon={IconType.DEPOSIT}
                iconPosition="left"
                onClick={onDownloadActions}
            >
                {downloadLabel}
            </Dropdown.Item>
            <Dropdown.Item
                icon={IconType.REMOVE}
                iconPosition="left"
                onClick={onRemoveAllActions}
            >
                {t('app.governance.actionComposer.removeAllActions')}
            </Dropdown.Item>
        </Dropdown.Container>
    );
};
