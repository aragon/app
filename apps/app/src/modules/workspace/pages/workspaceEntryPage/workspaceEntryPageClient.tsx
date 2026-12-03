'use client';

import { Spinner } from '@aragon/gov-ui-kit';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useWalletAccount } from '@/modules/application/hooks/useWalletAccount';
import { useWalletConnected } from '@/modules/application/hooks/useWalletConnected';
import { Page } from '@/shared/components/page';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useIsMounted } from '@/shared/hooks/useIsMounted';
import { useDefaultWorkspace } from '../../api/workspaceService';
import { workspaceOnboardingUtils } from '../../utils/workspaceOnboardingUtils';
import {
    workspaceAllAccountsSegment,
    workspaceUtils,
} from '../../utils/workspaceUtils';
import { WorkspaceGettingStarted } from './workspaceGettingStarted';

export interface IWorkspaceEntryPageClientProps {}

type WorkspaceEntryOutcome = 'open' | 'landing' | 'gettingStarted' | 'wait';

export const WorkspaceEntryPageClient: React.FC<
    IWorkspaceEntryPageClientProps
> = () => {
    const { t } = useTranslations();
    const router = useRouter();
    // Retrying is pointless as the registry is read from local storage and fails the same way every time.
    // Only this route marks Getting started owed when it creates the default workspace, as it is the way in from the
    // landing page.
    const { data: defaultWorkspace, error } = useDefaultWorkspace(
        { marksOnboarding: true },
        { retry: false },
    );
    const { address, isConnecting, isReconnecting } = useWalletAccount();
    const isConnected = useWalletConnected();
    const isMounted = useIsMounted();

    const defaultWorkspaceId = defaultWorkspace?.id;
    // Read once the default workspace is known, as creating it is what marks the onboarding pending.
    const isOnboardingPending =
        defaultWorkspaceId != null &&
        workspaceOnboardingUtils.isOnboardingPending();
    // Only a pending onboarding waits on the wallet. AppKit lags wagmi on load (see DesyncWatcher), so both must agree.
    const isWalletSettled =
        isMounted &&
        !isConnecting &&
        !isReconnecting &&
        (isConnected || address == null);

    // Latched: once shown, Getting started owns the page until it navigates away.
    const [hasGettingStarted, setHasGettingStarted] = useState(false);

    const getOutcome = (): WorkspaceEntryOutcome => {
        if (hasGettingStarted) {
            return 'gettingStarted';
        }

        if (defaultWorkspaceId == null) {
            return 'wait';
        }

        if (!isOnboardingPending) {
            return 'open';
        }

        if (!isWalletSettled) {
            return 'wait';
        }

        return isConnected ? 'gettingStarted' : 'landing';
    };
    const outcome = getOutcome();

    if (outcome === 'gettingStarted' && !hasGettingStarted) {
        setHasGettingStarted(true);
    }

    useEffect(() => {
        if (outcome === 'open' && defaultWorkspaceId != null) {
            router.replace(
                workspaceUtils.getAccountScopeUrl(
                    defaultWorkspaceId,
                    workspaceAllAccountsSegment,
                    'overview',
                ),
            );
        } else if (outcome === 'landing') {
            router.replace('/');
        }
    }, [outcome, defaultWorkspaceId, router]);

    if (outcome === 'gettingStarted' && defaultWorkspaceId != null) {
        return <WorkspaceGettingStarted workspaceId={defaultWorkspaceId} />;
    }

    if (error != null) {
        return (
            <Page.Error
                descriptionKey="app.workspace.workspaceEntryPage.error.description"
                error={error}
                titleKey="app.workspace.workspaceEntryPage.error.title"
            />
        );
    }

    // The workspace route can be slow to load; the short wallet wait shows nothing.
    if (outcome === 'open') {
        return (
            <div
                // biome-ignore lint/plugin/noPrimitiveSpacing: loading placeholder, 80 px above and below the spinner
                className="flex grow flex-col items-center justify-center gap-related py-20 text-surface-secondary"
                role="status"
            >
                <Spinner size="lg" variant="neutral" />
                <p className="type-control">
                    {t('app.workspace.workspaceEntryPage.opening')}
                </p>
            </div>
        );
    }

    return null;
};
