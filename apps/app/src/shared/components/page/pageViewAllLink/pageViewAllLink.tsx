'use client';

import { Button, IconType } from '@aragon/gov-ui-kit';
import { useTranslations } from '../../translationsProvider';

export interface IPageViewAllLinkProps {
    /**
     * URL of the page listing every item.
     */
    href: string;
}

/**
 * "View all" link under the preview of a list in a main section, leading to the page of the full list.
 */
export const PageViewAllLink: React.FC<IPageViewAllLinkProps> = (props) => {
    const { href } = props;

    const { t } = useTranslations();

    return (
        <Button
            className="self-start"
            href={href}
            iconRight={IconType.CHEVRON_RIGHT}
            size="md"
            variant="tertiary"
        >
            {t('app.shared.page.viewAll')}
        </Button>
    );
};
