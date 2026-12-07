'use client';

import { Wallet } from '@aragon/gov-ui-kit';
import classNames from 'classnames';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { SupportChatTrigger } from '@/modules/application/components/supportChat';
import { ApplicationDialogId } from '@/modules/application/constants/applicationDialogId';
import { useConnectWallet } from '@/modules/application/hooks/useConnectWallet';
import { useWalletAccount } from '@/modules/application/hooks/useWalletAccount';
import { useWalletConnected } from '@/modules/application/hooks/useWalletConnected';
import { useEnsName } from '@/modules/ens';
import { AragonLogo } from '@/shared/components/aragonLogo';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { Navigation } from '@/shared/components/navigation';
import { useIsMounted } from '@/shared/hooks/useIsMounted';

export const ExploreNav: React.FC = () => {
    const { address } = useWalletAccount();
    const { data: displayName } = useEnsName(address, {
        stripAragonRegistrySuffix: true,
    });
    const isConnected = useWalletConnected();
    const isMounted = useIsMounted();
    const effectiveIsConnected = isMounted && isConnected && address != null;
    const walletUser =
        isMounted && address != null
            ? { address, name: displayName ?? undefined }
            : undefined;
    const { open } = useDialogContext();
    const { connect } = useConnectWallet();

    const [isPostHero, setIsPostHero] = useState(false);

    useEffect(() => {
        // TODO: check if IntersectionObserver can be used instead as a more performant solution (APP-4042)
        const checkScrollPosition = () => {
            // Find the hero element by its id
            const heroElement = document.querySelector('#explore-page-hero');
            if (heroElement) {
                const heroRect = heroElement.getBoundingClientRect();

                // Consider navbar height (72px) plus small margin to avoid flickering
                setIsPostHero(heroRect.bottom <= 90);
            }
        };

        // Initial check
        checkScrollPosition();

        window.addEventListener('scroll', checkScrollPosition);

        return () => window.removeEventListener('scroll', checkScrollPosition);
    }, []);

    const handleWalletClick = () =>
        effectiveIsConnected ? open(ApplicationDialogId.USER) : connect();

    return (
        <Navigation.Container
            className={classNames(
                'border-b-0',
                isPostHero
                    ? 'bg-brand-solid!'
                    : 'bg-transparent bg-gradient-to-b from-(--guk-gradient-brand-primary) to-transparent',
            )}
            containerClasses={classNames(
                'flex items-center justify-between gap-nav-section px-inset-nav-bar--fixed-16 py-inset-nav-bar--fixed-12 lg:gap-nav-section--fixed-48 lg:px-inset-nav-bar--fixed-24 lg:py-inset-nav-bar--fixed-20',
            )}
            trailing={<SupportChatTrigger />}
        >
            <div className="h-10">
                <Link href="/">
                    <AragonLogo
                        responsiveIconOnly={true}
                        size="lg"
                        variant="white"
                    />
                </Link>
            </div>

            <div className="flex items-center justify-end gap-nav-group lg:gap-nav-section">
                <Wallet onClick={handleWalletClick} user={walletUser} />
            </div>
        </Navigation.Container>
    );
};
