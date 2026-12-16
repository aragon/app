export type AnalyticsEventProps = Record<string, string>;

/**
 * Identifiers of the account and transaction an event is about. They go to the
 * events store only, never to Plausible.
 */
export interface IAnalyticsPrivateProps {
    /** Network of the account acted on, e.g. `ethereum-mainnet`. */
    targetNetwork?: string;
    /** Address of the account acted on (the Safe a transaction goes through). */
    targetAddress?: string;
    safeTxHash?: string;
    /** Hash of the onchain transaction, when there is one. */
    transactionHash?: string;
    /**
     * Workspace the event is about, when it is not the one the page runs in (a workspace just
     * created, another workspace an account is added to). Stored in place of the context's workspace.
     */
    targetWorkspaceId?: string;
}

/**
 * State of the app an event happened in, kept up to date by `AnalyticsContextSync` and `WorkspaceGate`.
 */
export interface IAnalyticsSessionContext {
    /** Connected wallet, lower case. */
    walletAddress?: string;
    /** Chain the connected wallet is on. */
    walletChainId?: number;
    /** Workspace the page runs in. */
    workspaceId?: string;
    /** Account the workspace selector is scoped to (`scope`), `{network}-{address}`. */
    selectedAccount?: string;
}

export interface IAnalyticsContext extends IAnalyticsSessionContext {
    /** Path and query of the page. */
    path: string;
    /** Referrer of the document, empty when there is none. */
    referrer: string;
}

/**
 * Body of the `POST /api/activity` request, one per event.
 */
export interface IAnalyticsActivityBody {
    /** Random UUID of the event, so a retried insert cannot store it twice. */
    eventId: string;
    event: string;
    props?: AnalyticsEventProps;
    privateProps?: IAnalyticsPrivateProps;
    /** Time the event happened on the client, ISO 8601. */
    clientTime: string;
    /** Version of the bundle that sent the event. */
    appVersion?: string;
    context: IAnalyticsContext;
}

/**
 * Events sent to the events store only, never to Plausible: `page_view` on every pathname change (Plausible records
 * its own page views), `wallet_connect` when a wallet connects or changes, `app_resume` when the tab becomes visible
 * after a long silence (`trackResume`). Also part of the allow-list of `/api/activity`.
 */
export const analyticsStoreEvents = [
    'page_view',
    'wallet_connect',
    'app_resume',
] as const;

export type AnalyticsStoreEvent = (typeof analyticsStoreEvents)[number];

/**
 * Path of the events store sink. Filter lists such as EasyPrivacy block the usual names (`/api/events`,
 * `/api/track`, `/api/collect`), this one passes.
 */
export const activityPath = '/api/activity';

/**
 * Path the Plausible tracker sends its events to, proxied to Plausible by `proxyPlausibleUtils`.
 */
export const plausiblePath = '/api/analytics';

type PlausibleTrack = typeof import('@plausible-analytics/tracker')['track'];

class AnalyticsUtils {
    // The package reads `location.href` at module top-level, which crashes during
    // Next.js server rendering — imported dynamically so it only ever loads client-side.
    private track: PlausibleTrack | null = null;

    private sessionContext: IAnalyticsSessionContext = {};

    // Time the last event was sent to the events store, in ms.
    private lastSentAt: number | undefined;

    // Events of the events store kept back while held, undefined when not held.
    private heldBodies: IAnalyticsActivityBody[] | undefined;

    // Silence after which a tab becoming visible again counts as a new visit.
    private readonly resumeAfter = 30 * 60 * 1000;

    /**
     * Bootstraps the Plausible tracker. Called once, client-side only, from
     * `instrumentation-client.ts`. No-ops when no site domain is configured
     * for the current environment (see `config/.env.*`).
     */
    init = async () => {
        const domain = process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN;

        if (!domain) {
            return;
        }

        const { init: initPlausibleTracker, track } = await import(
            '@plausible-analytics/tracker'
        );

        // Sent to our own domain and proxied by `proxyPlausibleUtils`, so ad blockers that
        // filter requests to plausible.io don't drop the events.
        initPlausibleTracker({ domain, endpoint: plausiblePath });
        this.track = track;
    };

    /**
     * Whether events are also written to our own events store, see `docs/projectDocs/analyticsEvents.md`.
     */
    isStoreEnabled = (): boolean =>
        process.env.NEXT_PUBLIC_ANALYTICS_EVENTS_ENABLED === 'true';

    /**
     * Merges the given values into the context sent with every event to the events store.
     */
    setContext = (context: IAnalyticsSessionContext) => {
        this.sessionContext = { ...this.sessionContext, ...context };
    };

    /**
     * Keeps the events of the events store back until `releaseStoreEvents`, while the context is not known yet (the
     * workspace of the page). Events sent to Plausible are not held.
     */
    holdStoreEvents = () => {
        this.heldBodies ??= [];
    };

    /**
     * Sends the events kept back by `holdStoreEvents`, each with the context of now merged over its own, and stops
     * holding.
     */
    releaseStoreEvents = () => {
        const bodies = this.heldBodies ?? [];
        this.heldBodies = undefined;

        for (const body of bodies) {
            this.post({
                ...body,
                context: { ...body.context, ...this.sessionContext },
            });
        }
    };

    /**
     * Sends the event to Plausible with `props` and to the events store with `props`, `privateProps` and the
     * context. Each destination is enabled on its own.
     */
    trackEvent = (
        event: string,
        props?: AnalyticsEventProps,
        privateProps?: IAnalyticsPrivateProps,
    ) => {
        this.track?.(event, { props });
        this.sendToStore(event, props, privateProps);
    };

    /**
     * Sends an event of `analyticsStoreEvents` to the events store only, with the context.
     */
    trackStoreEvent = (event: AnalyticsStoreEvent) => {
        this.sendToStore(event);
    };

    /**
     * Sends `app_resume` when the last event of the events store is more than 30 minutes old, so a tab kept open and
     * used again later still records the visit. Called when the tab becomes visible.
     */
    trackResume = () => {
        if (
            this.lastSentAt != null &&
            Date.now() - this.lastSentAt > this.resumeAfter
        ) {
            this.trackStoreEvent('app_resume');
        }
    };

    private sendToStore = (
        event: string,
        props?: AnalyticsEventProps,
        privateProps?: IAnalyticsPrivateProps,
    ) => {
        if (!this.isStoreEnabled() || typeof window === 'undefined') {
            return;
        }

        try {
            const { pathname, search } = window.location;
            const body: IAnalyticsActivityBody = {
                eventId: crypto.randomUUID(),
                event,
                props,
                privateProps,
                clientTime: new Date().toISOString(),
                appVersion: process.env.version,
                context: {
                    ...this.sessionContext,
                    path: `${pathname}${search}`,
                    referrer: document.referrer,
                },
            };

            if (this.heldBodies == null) {
                this.post(body);
            } else {
                this.heldBodies.push(body);
            }
        } catch {
            // Analytics never breaks the app.
        }
    };

    // Fire and forget: `keepalive` lets the request outlive the page, failures are dropped without retry.
    private post = (body: IAnalyticsActivityBody) => {
        try {
            fetch(activityPath, {
                method: 'POST',
                keepalive: true,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
            }).catch(() => undefined);
            this.lastSentAt = Date.now();
        } catch {
            // Analytics never breaks the app.
        }
    };
}

export const analyticsUtils = new AnalyticsUtils();
