'use client';

import classNames from 'classnames';
import type { ComponentProps } from 'react';
import { AragonLogo } from '@/shared/components/aragonLogo';
import { Container } from '@/shared/components/container';
import { Link } from '@/shared/components/link';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useApplicationVersion } from '@/shared/hooks/useApplicationVersion';
import { analyticsUtils } from '@/shared/utils/analyticsUtils';
import { ARAGON_WEBSITE_URL, footerLinks } from './footerLinks';

export interface IFooterContentProps extends ComponentProps<'footer'> {}

const linkClassNames =
    'text-link-secondary-default hover:text-link-secondary-hover-nav';

/**
 * Footer of the pages with the side navigation: one line at the end of the content column, lined up with the content.
 */
export const FooterContent: React.FC<IFooterContentProps> = (props) => {
    const { className, ...otherProps } = props;

    const { t } = useTranslations();
    const version = useApplicationVersion();

    const year = new Date().getFullYear();

    return (
        <footer
            className={classNames(
                'mt-auto pt-section-wide pb-section',
                className,
            )}
            {...otherProps}
        >
            {/* One line from md (the two groups need about 630px, md leaves 720): the links on the left, the notices on
                the right, 16px apart at least. Narrower, the two groups stack 8px apart, each centred and in a row. */}
            <Container className="flex flex-col items-center gap-y-tight--fixed-8 text-center type-body-sm text-surface-secondary md:flex-row md:justify-between md:gap-x-group md:text-left">
                <div className="flex flex-wrap items-center justify-center gap-x-group gap-y-tight--fixed-8">
                    <Link
                        className={classNames(
                            'group flex items-center gap-nav-tight--fixed-6 text-nowrap',
                            linkClassNames,
                        )}
                        href={ARAGON_WEBSITE_URL}
                        target="_blank"
                    >
                        {t('app.application.footer.governed')}
                        {/* 24px: the wordmark is 18 of the logo's 40 units, so its capitals match the 16px text. */}
                        <AragonLogo
                            eagleClassName="transition-colors duration-150 group-hover:icon-brand-primary"
                            size="sm"
                            variant="inherit"
                        />
                    </Link>
                    <div className="flex flex-wrap gap-x-nav-related--fixed-12">
                        {footerLinks.map(({ link, label, target }) => (
                            <Link
                                className={linkClassNames}
                                href={link}
                                key={label}
                                target={target}
                            >
                                {t(`app.application.footer.link.${label}`)}
                            </Link>
                        ))}
                    </div>
                </div>
                {/* Plain text stays apart from the links, at the other end of the line. */}
                <div className="flex flex-wrap justify-center gap-x-nav-group gap-y-tight--fixed-8">
                    {analyticsUtils.isStoreEnabled() && (
                        <p>{t('app.application.footer.analyticsNotice')}</p>
                    )}
                    <p className="flex gap-x-nav-related--fixed-12">
                        <span>
                            {t('app.application.footer.copyright', { year })}
                        </span>
                        <span>{version}</span>
                    </p>
                </div>
            </Container>
        </footer>
    );
};
