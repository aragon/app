'use client';

import {
    AlertInline,
    Button,
    Card,
    CardEmptyState,
    Heading,
    Spinner,
} from '@aragon/gov-ui-kit';
import { useDisconnect } from '@reown/appkit/react';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { NavigationWizard } from '@/modules/application/components/navigations/navigationWizard';
import { useWalletAccount } from '@/modules/application/hooks/useWalletAccount';
import { useWalletConnected } from '@/modules/application/hooks/useWalletConnected';
import { Page } from '@/shared/components/page';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkUtils } from '@/shared/utils/networkUtils';
import { plausibleAnalyticsUtils } from '@/shared/utils/plausibleAnalyticsUtils';
import {
    type IAddWorkspaceAccountsParams,
    type IWorkspace,
    type IWorkspaceAccount,
    type IWorkspaceAccountDetails,
    useAddWorkspaceAccounts,
    workspaceServiceKeys,
} from '../../api/workspaceService';
import {
    WorkspaceAccountSelect,
    WorkspaceAccountSelectStatusAlert,
} from '../../components/workspaceAccountSelect';
import { useTrackShown } from '../../hooks/useTrackShown';
import { useWorkspaceAccountSuggestions } from '../../hooks/useWorkspaceAccountSuggestions';
import { useWorkspaceCreateAccountDialog } from '../../hooks/useWorkspaceCreateAccountDialog';
import { useWorkspaceNameSafes } from '../../hooks/useWorkspaceNameSafes';
import { workspaceAnalyticsUtils } from '../../utils/workspaceAnalyticsUtils';
import { workspaceOnboardingUtils } from '../../utils/workspaceOnboardingUtils';
import { workspaceUrlUtils } from '../../utils/workspaceUrlUtils';
import { workspaceUtils } from '../../utils/workspaceUtils';
import { workspaceWelcomeUtils } from '../../utils/workspaceWelcomeUtils';

export interface IWorkspaceGettingStartedProps {
    /**
     * ID of the default workspace, which the accounts the wallet picks are added to.
     */
    workspaceId: string;
}

/**
 * Fills the default workspace, created by the app on the first visit, with the accounts the wallet picks.
 */
export const WorkspaceGettingStarted: React.FC<
    IWorkspaceGettingStartedProps
> = (props) => {
    const { workspaceId } = props;

    const { t } = useTranslations();
    const router = useRouter();
    const queryClient = useQueryClient();
    const { disconnect } = useDisconnect();
    const isConnected = useWalletConnected();
    const { address } = useWalletAccount();
    const {
        suggestions,
        isPending: isScanning,
        isError: isScanError,
        isIncomplete,
    } = useWorkspaceAccountSuggestions(address);

    const [selected, setSelected] = useState<IWorkspaceAccount[]>([]);
    // The name and details of the accounts created here, by account ID: saved as their aliases.
    const [createdDetails, setCreatedDetails] = useState<
        Record<string, IWorkspaceAccountDetails>
    >({});
    const [isAddressViewOpen, setIsAddressViewOpen] = useState(false);
    // An account added by address or created stays listed even unchecked, so the list is no longer empty.
    const [hasKeptAccount, setHasKeptAccount] = useState(false);

    const handleSelectionChange = (accounts: IWorkspaceAccount[]) => {
        setSelected(accounts);

        if (accounts.length > 0 && isAddressViewOpen) {
            setHasKeptAccount(true);
        }
    };

    // Another wallet account starts from an empty selection, on the list.
    const [selectionAddress, setSelectionAddress] = useState(address);
    if (selectionAddress !== address) {
        setSelectionAddress(address);
        setSelected([]);
        setHasKeptAccount(false);
        setIsAddressViewOpen(false);
    }

    // Prefetched, so a disconnect leaves at once.
    useEffect(() => router.prefetch('/'), [router]);

    useTrackShown('getting_started_start');

    // Every disconnect returns to the landing page.
    useEffect(() => {
        if (!isConnected) {
            router.replace('/');
        }
    }, [isConnected, router]);

    // Leaves through the effect above, or directly if the disconnect fails.
    const handleExit = async (event: React.MouseEvent<HTMLAnchorElement>) => {
        event.preventDefault();

        try {
            await disconnect();
        } catch {
            router.replace('/');
        }
    };

    // The IDs of the accounts created here, whose adding started in the create dialog.
    const createdIdsRef = useRef(new Set<string>());

    const openCreateAccount = useWorkspaceCreateAccountDialog();
    const nameSafes = useWorkspaceNameSafes();
    const handleCreateAccount = () =>
        openCreateAccount({
            onCreated: (account, details) => {
                createdIdsRef.current.add(account.id);
                setHasKeptAccount(true);
                if (details != null) {
                    setCreatedDetails((current) => ({
                        ...current,
                        [account.id]: details,
                    }));
                }
                setSelected((current) =>
                    current.some((selected) =>
                        workspaceUtils.isSameNetworkAddress(selected, account),
                    )
                        ? current
                        : [...current, account],
                );
            },
        });

    const handleSuccess = async (
        workspace: IWorkspace,
        { body: { accounts } }: IAddWorkspaceAccountsParams,
    ) => {
        workspaceAnalyticsUtils.trackSelectionAdded(
            accounts,
            createdIdsRef.current,
            workspace.id,
        );
        plausibleAnalyticsUtils.track(
            'getting_started_success',
            { accountCount: accounts.length },
            { targetWorkspaceId: workspace.id },
        );
        await Promise.all([
            queryClient.invalidateQueries({
                queryKey: workspaceServiceKeys.workspace({
                    urlParams: { id: workspace.id },
                }),
            }),
            queryClient.invalidateQueries({
                queryKey: workspaceServiceKeys.workspaceList(),
            }),
        ]);
        workspaceOnboardingUtils.markOnboardingDone();
        // The Safes not created here are named first: the greeting on arrival would replace their dialog.
        nameSafes(
            workspace.id,
            accounts.filter((account) => createdDetails[account.id] == null),
            () => {
                // The workspace layout greets the user on arrival.
                workspaceWelcomeUtils.markPendingWelcome();
                // The default workspace, which a URL without `ws` opens.
                router.replace(workspaceUrlUtils.getSectionUrl('overview'));
            },
        );
    };

    // A ref, as a second click can land before the pending state renders.
    const isAddingRef = useRef(false);

    const {
        mutate: addWorkspaceAccounts,
        variables,
        isPending,
        isSuccess,
        isError,
    } = useAddWorkspaceAccounts({
        onSuccess: handleSuccess,
        onError: () => {
            isAddingRef.current = false;
        },
    });

    // "Add accounts later" adds none, which leaves the workspace as it is.
    const handleAdd = (accounts: IWorkspaceAccount[]) => {
        if (isAddingRef.current) {
            return;
        }

        isAddingRef.current = true;
        workspaceAnalyticsUtils.trackSelectionAddStart(
            accounts,
            createdIdsRef.current,
        );
        addWorkspaceAccounts({
            urlParams: { id: workspaceId },
            body: { accounts, details: createdDetails },
        });
    };

    // Busy until the navigation leaves the page.
    const isBusy = isPending || isSuccess;
    const isAddingLater = isBusy && variables?.body.accounts.length === 0;

    const hasNoAccounts =
        address != null &&
        !isScanning &&
        !isScanError &&
        suggestions.length === 0;
    // A finished scan found nothing, and nothing was added by address, created or selected.
    const hasNothingToList =
        hasNoAccounts && !hasKeptAccount && selected.length === 0;
    // Replaces the empty selector once a complete scan found nothing, unless its address view is open.
    const showEmptyCard =
        hasNothingToList && !isIncomplete && !isAddressViewOpen;

    const addLabel =
        selected.length === 0
            ? t('app.workspace.workspaceGettingStarted.action.add')
            : selected.length === 1
              ? t('app.workspace.workspaceGettingStarted.action.addOne')
              : t('app.workspace.workspaceGettingStarted.action.addMany', {
                    count: selected.length,
                });

    // The disconnect effect is already leaving.
    if (!isConnected) {
        return null;
    }

    return (
        <>
            <NavigationWizard
                exitPath="/"
                name="app.workspace.workspaceGettingStarted.name"
                onExit={handleExit}
            />
            {/* Main's `h-full` must resolve against the space below the nav, not the whole page. */}
            <div className="flex grow flex-col">
                <Page.Main fullWidth={true}>
                    <div className="mx-auto flex w-full max-w-[800px] flex-col gap-section--fixed-32">
                        <div className="flex flex-col gap-group">
                            <div className="flex flex-col gap-related--fixed-8">
                                <Heading size="h1">
                                    {t(
                                        'app.workspace.workspaceGettingStarted.title',
                                    )}
                                </Heading>
                                <p className="type-body text-surface-secondary">
                                    {t(
                                        'app.workspace.workspaceGettingStarted.description',
                                    )}
                                </p>
                            </div>
                            {isScanning && (
                                <div
                                    // biome-ignore lint/plugin/noPrimitiveTypography: added on main after the migration; no role assigned yet
                                    className="flex items-center gap-related--fixed-8 text-sm text-surface-secondary"
                                    role="status"
                                >
                                    <Spinner size="sm" variant="neutral" />
                                    {t(
                                        'app.workspace.workspaceGettingStarted.scanning',
                                        {
                                            count: networkUtils.getSupportedNetworks()
                                                .length,
                                            found: suggestions.length,
                                        },
                                    )}
                                </div>
                            )}
                        </div>
                        <div className="flex flex-col gap-group">
                            <WorkspaceAccountSelectStatusAlert />
                            {showEmptyCard ? (
                                <CardEmptyState
                                    description={t(
                                        'app.workspace.workspaceGettingStarted.emptyState.description',
                                    )}
                                    heading={t(
                                        'app.workspace.workspaceGettingStarted.emptyState.heading',
                                    )}
                                    isStacked={true}
                                    objectIllustration={{ object: 'WALLET' }}
                                    primaryButton={{
                                        label: t(
                                            'app.workspace.workspaceGettingStarted.action.createAccount',
                                        ),
                                        onClick: handleCreateAccount,
                                    }}
                                    secondaryButton={{
                                        label: t(
                                            'app.workspace.workspaceGettingStarted.emptyState.addByAddress',
                                        ),
                                        onClick: () =>
                                            setIsAddressViewOpen(true),
                                    }}
                                />
                            ) : (
                                <>
                                    <Card className="p-inset-surface shadow-surface-sm">
                                        <WorkspaceAccountSelect
                                            initialMode={
                                                isAddressViewOpen
                                                    ? 'address'
                                                    : 'list'
                                            }
                                            // Another wallet account starts from a fresh list.
                                            key={address}
                                            onChange={handleSelectionChange}
                                            onModeChange={(mode) =>
                                                setIsAddressViewOpen(
                                                    mode === 'address',
                                                )
                                            }
                                            value={selected}
                                        />
                                    </Card>
                                    <Button
                                        className="self-start"
                                        onClick={handleCreateAccount}
                                        size="md"
                                        variant={
                                            hasNothingToList
                                                ? 'primary'
                                                : 'secondary'
                                        }
                                    >
                                        {t(
                                            'app.workspace.workspaceGettingStarted.action.createAccount',
                                        )}
                                    </Button>
                                </>
                            )}
                        </div>
                        {!showEmptyCard && (
                            // Below `md`, a full-width bar stuck to the bottom; negative margins cancel `Page.Main`'s padding.
                            // biome-ignore lint/plugin/noPrimitiveSpacing: the phone bar cancels the page padding and clears the safe area
                            <div className="sticky bottom-0 z-5 -mx-4 -mb-10 flex flex-col gap-section border-t border-surface-secondary bg-surface-primary px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] md:static md:z-auto md:mx-0 md:mb-0 md:border-t-0 md:bg-transparent md:p-0">
                                {isError && (
                                    <AlertInline
                                        message={t(
                                            'app.workspace.workspaceGettingStarted.error',
                                        )}
                                        variant="critical"
                                    />
                                )}
                                <div className="flex flex-wrap justify-end gap-related">
                                    <Button
                                        disabled={isBusy}
                                        isLoading={isAddingLater}
                                        onClick={() => handleAdd([])}
                                        size="lg"
                                        variant="ghost"
                                    >
                                        {t(
                                            'app.workspace.workspaceGettingStarted.action.later',
                                        )}
                                    </Button>
                                    <Button
                                        disabled={
                                            selected.length === 0 || isBusy
                                        }
                                        isLoading={isBusy && !isAddingLater}
                                        onClick={() => handleAdd(selected)}
                                        size="lg"
                                        variant="primary"
                                    >
                                        {addLabel}
                                    </Button>
                                </div>
                            </div>
                        )}
                    </div>
                </Page.Main>
            </div>
        </>
    );
};
