import { dehydrate, QueryClient } from '@tanstack/react-query';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import { headers } from 'next/headers';
import NextTopLoader from 'nextjs-toploader';
import type { ReactNode } from 'react';
import { cookieToInitialState } from 'wagmi';
import { initActionViewRegistry } from '@/actions';
import { initPluginRegistry } from '@/initPluginRegistry';
import { wagmiConfig } from '@/modules/application/constants/wagmi';
import { fetchInterceptorUtils } from '@/modules/application/utils/fetchInterceptorUtils';
import { tokenPreviewUtils } from '@/modules/application/utils/tokenPreviewUtils';
import { sanctionedAddressesOptions } from '@/shared/api/cmsService';
import { translations } from '@/shared/constants/translations';
import { featureFlags } from '@/shared/featureFlags';
import { DebugPanelLazy } from '../../debugPanel/lazyDebugPanel';
import { ErrorBoundary } from '../../errorBoundary';
import { Footer } from '../../footer';
import { Providers } from '../../providers';
import {
    SupportChatContextProvider,
    SupportChatPanel,
} from '../../supportChat';
import './layoutRoot.css';
// The kit's Sio value sets and their faces. Loaded on every page so a feature-flagged mode renders on the first paint;
// each rule applies only under its `data-theme`, `data-typography` or `data-spacing` value, so without one the page
// keeps the current values, and a browser downloads a face only while a mode uses it.
import '../../../../../../node_modules/@aragon/gov-ui-kit/design-system/tokens/nextTypographyFonts.css';
import '../../../../../../node_modules/@aragon/gov-ui-kit/design-system/tokens/preview/index.css';

export interface ILayoutRootProps {
    /**
     * Children of the root layout.
     */
    children?: ReactNode;
}

// Initialise plugin registry and intercept fetch requests (if enabled) for server-side components
initPluginRegistry();
fetchInterceptorUtils.intercept();
initActionViewRegistry();

export const LayoutRoot: React.FC<ILayoutRootProps> = async (props) => {
    const { children } = props;

    const [translationAssets, requestHeaders, featureFlagsSnapshot] =
        await Promise.all([
            translations.en(),
            headers(),
            featureFlags.getSnapshot(),
        ]);

    const wagmiInitialState = cookieToInitialState(
        wagmiConfig,
        requestHeaders.get('cookie'),
    );

    const isDebugPanelEnabled =
        featureFlagsSnapshot.find((f) => f.key === 'debugPanel')?.enabled ??
        false;

    // Token modes: the Sio mode of each axis whose feature flag is enabled, and a mode stored by the debug panel only
    // while the panel is enabled, so a user without the panel gets the flagged or the current values.
    const tokenPreviewAttributes = tokenPreviewUtils.getServerAttributes({
        isDebugPanelEnabled,
        isFlagEnabled: (key) =>
            featureFlagsSnapshot.find((flag) => flag.key === key)?.enabled ??
            false,
        cookieSource: requestHeaders.get('cookie'),
    });

    const queryClient = new QueryClient();
    await Promise.all([
        queryClient.prefetchQuery(sanctionedAddressesOptions()),
    ]);
    const dehydratedState = dehydrate(queryClient);

    return (
        <html className="h-full" lang="en" {...tokenPreviewAttributes}>
            <body className="flex h-full flex-col bg-body text-surface-primary has-[[data-app-sidebar]]:bg-body-sidebar">
                <NextTopLoader
                    color="var(--guk-bg-accent-solid)"
                    easing="ease-in-out"
                    height={4}
                    shadow="0 1px 3px 0 #003BF510, 0 1px 2px -1px #003BF510"
                    showSpinner={false}
                />
                <Providers
                    dehydratedState={dehydratedState}
                    featureFlagsSnapshot={featureFlagsSnapshot}
                    translations={translationAssets}
                    wagmiInitialState={wagmiInitialState}
                >
                    {/* App column + chat panel: the panel is an in-flow sibling so the whole
                        app (header, content and footer) resizes to fit when the chat is open.
                        The app column is the `app` query container the breakpoint variants
                        measure (see breakpoints.css), so opening the chat downgrades the app to
                        a narrower layout instead of leaving desktop rules to collide. The chat
                        panel measures the browser window through `screen-*` variants. */}
                    <SupportChatContextProvider>
                        <div className="flex grow flex-row">
                            <div className="group/app @container/app flex min-w-0 grow flex-col">
                                <ErrorBoundary>
                                    <div className="flex grow flex-col">
                                        {children}
                                    </div>
                                    {isDebugPanelEnabled && <DebugPanelLazy />}
                                </ErrorBoundary>
                                {/* Pages with the side navigation end their content column with their own footer (see LayoutSidebar). */}
                                <Footer className="group-has-[[data-app-sidebar]]/app:hidden group-has-[[data-ftue-landing]]/app:hidden" />
                            </div>
                            <SupportChatPanel />
                        </div>
                    </SupportChatContextProvider>
                </Providers>
                <Analytics />
                <SpeedInsights />
            </body>
        </html>
    );
};
