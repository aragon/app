'use client';

import { useResolveAddressText } from '@aragon/gov-ui-kit';
import classNames from 'classnames';
import { useMemo } from 'react';
import { useWalletAccount } from '@/modules/application/hooks/useWalletAccount';
import { Carousel } from '@/shared/components/carousel';
import { Container } from '@/shared/components/container';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useDaoRoute } from '@/shared/hooks/useDaoRoute';
import type { IDaoPageHeaderProps } from '@/shared/utils/daoUtils';
import { getActions } from '../../constants/actions';
import { BoundlessActionItem } from './boundlessActionItem';

export interface IBoundlessPageHeaderProps extends IDaoPageHeaderProps {}

export const BoundlessPageHeader: React.FC<IBoundlessPageHeaderProps> = (
    props,
) => {
    const { dao, className, ...otherProps } = props;
    const { address } = useWalletAccount();
    // The address book or ENS name of the user, else the short address; empty with no wallet connected.
    const userName = useResolveAddressText(address);

    const { t } = useTranslations();
    const route = useDaoRoute();
    const actions = useMemo(() => getActions(dao, route), [dao, route]);

    return (
        <header
            className={classNames(
                'relative flex h-fit flex-col gap-y-4 pt-6 pb-4 md:gap-y-12 md:pt-16 md:pb-10',
                className,
            )}
            {...otherProps}
        >
            <video
                autoPlay={true}
                className="absolute inset-0 -z-30 size-full object-cover"
                loop={true}
                muted={true}
                playsInline={true}
            >
                <source
                    src="/static/media/boundless-header-video.mp4"
                    type="video/mp4"
                />
            </video>
            <Container className="flex w-full flex-col gap-y-section-wide--fixed-48">
                <div className="flex max-w-[720px] flex-col gap-related--6-12 text-center md:text-left">
                    <p className="type-display text-[#000000]">
                        {t('app.daos.boundless.boundlessPageHeader.welcome')}{' '}
                        {userName && (
                            <span className="text-[#537263]">{userName}</span>
                        )}
                        <br />
                        {t('app.daos.boundless.boundlessPageHeader.to')}
                    </p>
                    <p className="type-body--partner-header text-[#2D2C2B]">
                        {t('app.daos.boundless.boundlessPageHeader.info')}
                    </p>
                </div>
                {/* Static row for desktop view */}
                <div className="hidden w-full items-center justify-between gap-group lg:flex">
                    {actions.map((action) => (
                        <BoundlessActionItem key={action.title} {...action} />
                    ))}
                </div>
            </Container>
            {/* Draggable unbounded carousel for mobile view */}
            <div className="hidden md:block lg:hidden">
                <Carousel
                    animationDelay={2}
                    gap={16}
                    speed={40}
                    speedOnHoverFactor={0.2}
                >
                    {actions.map((action) => (
                        <BoundlessActionItem key={action.title} {...action} />
                    ))}
                </Carousel>
            </div>
            <div className="block md:hidden">
                <Carousel
                    animationDelay={2}
                    gap={16}
                    isDraggable={true}
                    speed={40}
                    speedOnHoverFactor={0.2}
                >
                    {actions.map((action) => (
                        <BoundlessActionItem key={action.title} {...action} />
                    ))}
                </Carousel>
            </div>
        </header>
    );
};
