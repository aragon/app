import type {
    ClientOptions,
    ErrorEvent,
    Event,
    EventHint,
    ScopeContext,
    TransactionEvent,
} from '@sentry/core';
import {
    captureException,
    captureMessage,
    captureRequestError,
    flush,
    metrics,
    setUser,
    withServerActionInstrumentation,
} from '@sentry/nextjs';
import { activityPath, plausiblePath } from '@/shared/utils/analyticsUtils';

export interface ILogErrorParams {
    /**
     * Additional data to be logged.
     */
    context?: Record<string, unknown>;
}

export interface ILogMessageParams {
    /**
     * Additional data to be logged.
     */
    context?: ScopeContext['tags'];
    /**
     * Severity level of the message.
     * @default info
     */
    level?: ScopeContext['level'];
    /**
     * Optional noise classification, applied as the `noise_class` tag using the same
     * typed taxonomy `beforeSend` uses — so explicit (call-site) and pattern-based
     * (`beforeSend`) tagging share one source of truth and never drift from the saved
     * views / alert filters.
     */
    noiseClass?: SentryNoiseClass;
}

/**
 * Classification of an event that we keep in Sentry but route out of the default
 * alert stream by tagging it. Used as the value of the `noise_class` tag.
 * - `expected`: normal user/wallet behaviour — kept so a complaint can still be
 *   investigated (search `user.id:0x... noise_class:expected`), just not alerted on.
 * - `infra`: backend/RPC/proxy failures — routed to devops/backend.
 * - `security-probe`: scanner/injection traffic — kept for security review.
 * - `internal-broken-link`: a broken link inside our own app (e.g. a bad network
 *   slug reached from an `aragon.org` referer) — worth triaging/fixing.
 */
export type SentryNoiseClass =
    | 'expected'
    | 'infra'
    | 'security-probe'
    | 'internal-broken-link';

type TracesSampler = (
    context: Parameters<NonNullable<ClientOptions['tracesSampler']>>[0],
) => number;

// Where Vercel exposes the context of the request a function is serving, see `MonitoringUtils.deliverBeforeSuspend`.
const requestContextKey = Symbol.for('@vercel/request-context');

interface IRequestContextHost {
    get?: () => { waitUntil?: (task: Promise<unknown>) => void } | undefined;
}

// Process-wide home of the secrets registry, see `MonitoringUtils.secrets`.
const secretsKey = Symbol.for('aragon.monitoringUtils.secrets');
const secretsHost = globalThis as unknown as Record<symbol, Set<string>>;

class MonitoringUtils {
    /**
     * Expected, non-actionable errors that represent normal user/wallet behaviour
     * (rejections, missing connection, expected RPC param errors). We do NOT hide these:
     * `beforeSend` tags them `noise_class=expected` and keeps them in Sentry so a future
     * complaint can be investigated (search `user.id:0x...`), but they stay out of the
     * default alert stream / bug board.
     */
    expectedErrorPatterns = [
        'User rejected the request', // Standard wallet rejection (MetaMask, WalletConnect, …)
        'Signing aborted by user', // Opera wallet rejection
        'User denied transaction signature', // Older wallet variants
        'User disapproved requested methods', // WalletConnect: user declined the requested session methods
        'User cancelled action on Trezor', // Trezor: confirmation or passphrase dismissed on the device
        'Invalid parameters: must provide an Ethereum address', // Wallet in-app browser dropping `from` from a valid eth_sendTransaction
        'must be connected', // Dialog invariants opened without a connected wallet
        'wallet must has at least one account', // Wallet connected with no selected account
        'exceeds the balance', // Insufficient balance for gas/value
        'replacement transaction underpriced', // Wallet has a stuck same-nonce transaction; user-resolvable
        "session topic doesn't exist", // WalletConnect: stale session
        'No matching key. session topic', // WalletConnect: stale session
        'Failed to disconnect', // AppKit: disconnect with an already-gone wallet session
        'BotIdUtils: automated request rejected', // Server action refused by BotID; the counter of botIdUtils is the monitored signal
    ];

    /**
     * Noise injected by the user's environment rather than our code or their actions:
     * in-app-browser scripts, conflicting wallet extensions, private-mode storage,
     * aborted streaming responses, deploy skew and malformed RSC request headers. Routed
     * exactly like expected user behaviour: kept for investigation, tagged `expected`,
     * demoted to info, out of alerts.
     */
    private environmentNoisePatterns = [
        // WKWebView in-app-browser scripts JSON.stringify-ing cyclic host objects. The Chrome
        // variant names the property (see the `__reactFiber` drop pattern); Safari's generic
        // text is kept-but-demoted so a genuine cyclic bug of ours stays searchable.
        'cannot serialize cyclic structures',
        "'get' on proxy: property 'removeListener'", // Two wallet extensions fighting over window.ethereum
        "Failed to execute 'removeChild'", // Extensions/Google Translate mutating the DOM behind React
        "Failed to execute 'insertBefore'", // Same extension DOM mutation, surfacing on insert instead of removal
        "Can't find variable: indexedDB", // Private mode / restricted WebView storage
        'The operation is insecure', // Safari: storage access denied (private mode, embedded context)
        'Access is denied for this document', // Chrome: storage blocked by site settings or an iframe
        'Relay service: ClientOffline', // WalletConnect: relay unreachable while the wallet is offline
        'Failed to find Server Action', // Deploy skew: the client bundle is older/newer than the server
        'was not found on the server', // Deploy skew: UnrecognizedActionError wording of the same case
        'The destination stream closed early', // Client aborted the streaming response mid-render
        // Next rejects the request itself when the `Next-Router-State-Tree` header of an RSC
        // request is not valid JSON: scanners fuzzing headers or proxies truncating them.
        'The router state header was sent but could not be parsed',
    ];

    /**
     * EIP-1193 provider error codes that represent normal user behaviour rather than bugs.
     * These often surface as unhandled rejections of plain `{ code, message }` objects
     * (so the message-based `ignoreErrors` cannot catch them) — `beforeSend` matches the
     * serialized payload instead.
     */
    private expectedProviderErrorCodes = [4001, 4100, 4900, 4901];

    /**
     * Non-actionable failures from infrastructure outside our control that belongs to the
     * user, not our backend: mainly ENS off-chain (CCIP) gateways returning malformed
     * data when resolving a user's ENS avatar/name. We can't fix someone else's gateway and
     * it only degrades an avatar, so — like expected user behaviour — these are kept at
     * `info` level (searchable for investigation) but never alerted on.
     */
    private nonActionableExternalPatterns = [
        'resolveWithGateways', // ENS forward resolution via off-chain gateway
        'reverseWithGateways', // ENS reverse resolution via off-chain gateway
        'OffchainLookupError', // viem CCIP-read lookup failure
    ];

    /**
     * Objectively zero-signal noise injected by the user's environment, not our code:
     * browser extensions and e-mail link crawlers. Safe to drop at the source.
     */
    private dropPatterns = [
        '__firefox__', // Firefox extension internals
        'window.ethereum.selectedAddress', // Wallet extension probing
        'Object Not Found Matching Id', // Outlook SafeLink crawler artifact
        // In-app-browser/WebView scripts JSON.stringify-ing a DOM node (React fiber).
        // Deliberately narrow: a genuine cyclic-serialization bug in OUR data does NOT
        // contain `__reactFiber`, so it is never dropped and will still surface.
        '__reactFiber',
    ];

    /**
     * Backend/RPC/proxy failures. Real signal, but the source is outside our codebase —
     * tagged `infra` so devops/backend can pick them up, kept visible (never dropped).
     */
    private infraPatterns = [
        "Unexpected token '<'", // Backend/proxy returned HTML instead of JSON
        '<html>',
        'Error parsing response',
        'RPC endpoint returned error status',
        'HTTP request failed',
        'fetch failed',
    ];

    // The 403 the RPC relay answers when BotID refuses a request, as viem reports it.
    private relayRejectionPatterns = ['Status: 403', 'URL: /api/rpc/'];

    /**
     * User agents of uptime probes: they request the home page of every environment several times a minute, so
     * their traces would take most of the span quota and are never recorded.
     */
    private probeUserAgents = ['Blackbox Exporter'];

    // Paths of the analytics sinks: every page sends to them, so their traces would take a large share of the quota.
    private untracedPaths = [plausiblePath, activityPath];

    /**
     * Spans Next.js opens for every request that last a few milliseconds and tell nothing the request span does not:
     * module loading, the response start and the API route wrapper, as long as the request span itself. They were
     * over a third of all spans.
     */
    private ignoredSpans = [
        /^(resolve page components|prepare route module|load route module|start response)$/,
        /^executing api route /,
    ];

    /**
     * Paths whose request body never reaches Sentry: the server SDK attaches the body of incoming requests whatever
     * `sendDefaultPii` says, and the events store body holds wallets, addresses and hashes.
     */
    private privateBodyPaths = [activityPath];

    // Request headers and span attributes holding cookies: `cookie`, `set-cookie`, `http.request.header.cookie.<name>`.
    private cookieKeyPattern =
        /^(http\.(request|response)\.header\.)?(set[-_])?cookie/i;

    // Share of traces recorded for browsers: the browser SDK and the server requests carrying Sec-Fetch headers.
    private browserTracesSampleRate = 0.5;

    // Share of traces recorded for the other server requests: scripts, crawlers, link previews.
    private serverTracesSampleRate = 0.1;

    /**
     * Share of traces recorded for requests no browser sends: without a user agent (polling scripts, one asks for the
     * latest proposal of a DAO every second) or HEAD (link checkers, crawlers). Enough for Explore to estimate their
     * volume from `count()`.
     */
    private scriptTracesSampleRate = 0.01;

    getBaseConfig = (): Pick<
        ClientOptions,
        | 'enabled'
        | 'dsn'
        | 'tracesSampler'
        | 'ignoreSpans'
        | 'environment'
        | 'release'
        | 'beforeSend'
        | 'beforeSendTransaction'
    > => ({
        enabled: this.isEnabled(),
        dsn: process.env.SENTRY_DSN ?? process.env.NEXT_PUBLIC_SENTRY_DSN,
        tracesSampler: this.serverTracesSampler,
        ignoreSpans: this.ignoredSpans,
        environment: process.env.NEXT_PUBLIC_ENV,
        release: process.env.version,
        beforeSend: this.beforeSend,
        beforeSendTransaction: this.beforeSendTransaction,
    });

    /**
     * Server-side head sampling. A trace continued from a sampled parent keeps the parent's decision; a trace without
     * a request (startup) gets the lower rate.
     */
    serverTracesSampler: TracesSampler = ({
        inheritOrSampleWith,
        normalizedRequest,
    }) => {
        const headers = normalizedRequest?.headers ?? {};
        const userAgent = headers['user-agent'] ?? '';

        if (this.probeUserAgents.some((probe) => userAgent.includes(probe))) {
            return 0;
        }

        // The SDK gives the absolute URL of the request; a path is read as well.
        const pathname = URL.parse(
            normalizedRequest?.url ?? '',
            'http://localhost',
        )?.pathname;

        if (this.untracedPaths.includes(pathname ?? '')) {
            return 0;
        }

        if (
            normalizedRequest != null &&
            (userAgent === '' || normalizedRequest.method === 'HEAD')
        ) {
            return this.scriptTracesSampleRate;
        }

        const isBrowserRequest = headers['sec-fetch-mode'] != null;

        return inheritOrSampleWith(
            isBrowserRequest
                ? this.browserTracesSampleRate
                : this.serverTracesSampleRate,
        );
    };

    // Head sampling of the browser SDK; a page load keeps the decision the server made for its document request.
    browserTracesSampler: TracesSampler = ({ inheritOrSampleWith }) =>
        inheritOrSampleWith(this.browserTracesSampleRate);

    /**
     * Routes events instead of hiding them. Only objectively zero-value third-party junk
     * (extensions, crawlers, WebView scripts serializing DOM nodes) is dropped. Everything
     * that could ever aid an investigation is KEPT and, when noisy, tagged via `noise_class`
     * so it can be filtered out of the default alert stream but still searched later:
     * - expected user/wallet behaviour → `expected`
     * - backend/RPC failures → `infra`
     * - scanner/injection traffic → `security-probe`
     */
    beforeSend = (event: ErrorEvent, hint?: EventHint): ErrorEvent | null => {
        const message = this.getEventMessage(event, hint);

        // Drop only zero-signal third-party junk (never our users' or our own errors).
        if (this.dropPatterns.some((pattern) => message.includes(pattern))) {
            return null;
        }

        const noiseClass = this.classifyNoise(event, message, hint);
        if (noiseClass != null) {
            event.tags = { ...event.tags, noise_class: noiseClass };
            // Expected/non-actionable events are kept for investigation but demoted to
            // `info` so they read as non-bugs and stay out of error-level alerts.
            if (noiseClass === 'expected') {
                event.level = 'info';
            }
        }

        return this.redactSecrets(this.scrubRequestData(event));
    };

    // Outgoing-request spans carry the upstream URL, so transactions are scrubbed like errors.
    beforeSendTransaction = (event: TransactionEvent): TransactionEvent =>
        this.redactSecrets(this.scrubRequestData(event));

    /**
     * Drops the cookies of the request (the visitor id, the connected accounts of `wagmi.store`) from the event and its
     * spans, and the request body of the `privateBodyPaths`.
     */
    private scrubRequestData = <TEvent extends Event>(
        event: TEvent,
    ): TEvent => {
        if (event.request != null) {
            const {
                cookies: _cookies,
                headers,
                data,
                ...request
            } = event.request;
            const pathname = URL.parse(
                request.url ?? '',
                'http://localhost',
            )?.pathname;

            event.request = {
                ...request,
                headers: headers && this.omitCookies(headers),
                data: this.privateBodyPaths.includes(pathname ?? '')
                    ? undefined
                    : data,
            };
        }

        const trace = event.contexts?.trace;

        if (trace?.data != null) {
            trace.data = this.omitCookies(trace.data);
        }

        for (const span of event.spans ?? []) {
            span.data = this.omitCookies(span.data);
        }

        return event;
    };

    private omitCookies = <TValue>(record: Record<string, TValue>) =>
        Object.fromEntries(
            Object.entries(record).filter(
                ([key]) => !this.cookieKeyPattern.test(key),
            ),
        );

    /**
     * Replay `beforeErrorSampling` hook, called with the event as sent (after `beforeSend`): only errors without a
     * `noise_class` tag spend the replay quota.
     */
    shouldSampleReplay = (event: Event): boolean =>
        event.tags?.noise_class == null;

    logError = (error: unknown, params?: ILogErrorParams) => {
        const { context } = params ?? {};
        captureException(this.toError(error), { extra: context });
        this.deliverBeforeSuspend();
    };

    /**
     * Errors crossing the server/client boundary arrive as plain objects (see
     * errorUtils.serialize). Sentry titles a captured plain object after the capturing
     * function, which minifies to a different name per release and groups nothing.
     * Rebuilding an Error restores name, message and stack for grouping; the other fields
     * (code, status, …) are kept so `beforeSend` can still classify on them.
     */
    private toError = (error: unknown): unknown => {
        if (
            error instanceof Error ||
            error == null ||
            typeof error !== 'object'
        ) {
            return error;
        }

        const { name, message, stack, ...rest } = error as Record<
            string,
            unknown
        >;

        if (typeof message !== 'string') {
            return error;
        }

        const rebuilt = new Error(message);
        if (typeof name === 'string') {
            rebuilt.name = name;
        }
        if (typeof stack === 'string') {
            rebuilt.stack = stack;
        }

        return Object.assign(rebuilt, rest);
    };

    /**
     * Attaches (or clears) the current user so events become searchable by `user.id`.
     * Pass the connected wallet address, or null on disconnect.
     */
    identifyUser = (id: string | null) => {
        setUser(id == null ? null : { id });
    };

    logMessage = (name: string, params?: ILogMessageParams) => {
        const { context, level = 'info', noiseClass } = params ?? {};
        const tags =
            noiseClass != null
                ? { ...context, noise_class: noiseClass }
                : context;
        captureMessage(name, { level, tags });
        this.deliverBeforeSuspend();
    };

    // Counts an occurrence that is watched as a rate, not triaged as an issue. Attributes must be low-cardinality.
    incrementCounter = (name: string, attributes?: Record<string, string>) => {
        metrics.count(name, 1, { attributes });
        this.deliverBeforeSuspend();
    };

    logRequestError: typeof captureRequestError = (...args) => {
        captureRequestError(...args);
        this.deliverBeforeSuspend();
    };

    /**
     * Vercel suspends a function once its response is sent, and the SDK sends in the background: what a request
     * captured right before responding was delivered late or lost. The platform keeps the function running for a
     * promise handed to `waitUntil`; the SDK does that on the edge runtime only. No-op in the browser and outside
     * Vercel, where no request context exists.
     */
    private deliverBeforeSuspend = () => {
        const host = (globalThis as Record<symbol, IRequestContextHost>)[
            requestContextKey
        ];

        host?.get?.()?.waitUntil?.(flush(2000));
    };

    serverActionWrapper = withServerActionInstrumentation;

    private classifyNoise = (
        event: Event,
        message: string,
        hint?: EventHint,
    ): SentryNoiseClass | undefined => {
        // The RPC relay refused the user's own request (see botIdUtils): the user is locked out of chain data.
        // Checked first because the failed call is usually an ENS lookup, which the patterns below demote.
        if (
            this.relayRejectionPatterns.every((pattern) =>
                message.includes(pattern),
            )
        ) {
            return undefined;
        }

        // Expected user/wallet behaviour and non-actionable external (ENS gateway)
        // failures: kept for investigation, demoted to info, out of alerts.
        if (
            this.expectedErrorPatterns.some((pattern) =>
                message.includes(pattern),
            ) ||
            this.nonActionableExternalPatterns.some((pattern) =>
                message.includes(pattern),
            ) ||
            this.environmentNoisePatterns.some((pattern) =>
                message.includes(pattern),
            ) ||
            this.hasExpectedProviderErrorCode(hint, event)
        ) {
            return 'expected';
        }

        if (this.infraPatterns.some((pattern) => message.includes(pattern))) {
            return 'infra';
        }

        if (this.isProbeUrl(event.request?.url)) {
            return 'security-probe';
        }

        return undefined;
    };

    /**
     * Detects scanner/probe traffic. Legitimate routes only ever contain a network slug,
     * an address/ENS and path segments, so any of the following marks an attack/scan:
     * double-encoding, a URL that fails to decode, or template/injection metacharacters
     * (e.g. the SSTI probe `…/dfb__${98991*97996}__::.x/…`).
     */
    private isProbeUrl = (url?: string) => {
        if (url == null) {
            return false;
        }

        if (url.includes('%25')) {
            // Double-encoded characters — almost always a scanner, not a real navigation.
            return true;
        }

        let decoded: string;
        try {
            decoded = decodeURIComponent(url);
        } catch {
            return true;
        }

        // Metacharacters that never appear in a valid network/address/ENS/slug path.
        return /[<>${}`;()|]|\]\]|\*\*/.test(decoded);
    };

    private getEventMessage = (event: Event, hint?: EventHint): string => {
        const fromException =
            hint?.originalException instanceof Error
                ? hint.originalException.message
                : '';
        const fromEvent =
            event.exception?.values
                ?.map((value) => value.value ?? '')
                .join(' ') ?? '';
        // Unhandled rejections of plain objects carry their real text in `.message`.
        // We match only that field — never a JSON dump of the whole object — so a broad
        // phrase (e.g. `must be connected`) can't accidentally match unrelated nested
        // data and mis-route a genuine bug into the `expected`/`infra` noise classes.
        const fromSerializedMessage = this.getSerializedMessage(
            hint?.originalException ?? event.extra?.__serialized__,
        );

        return [
            fromException,
            fromEvent,
            event.message ?? '',
            fromSerializedMessage,
        ].join(' ');
    };

    /**
     * True when the captured payload is an EIP-1193 provider error with an expected
     * (user-driven) code — e.g. an unhandled rejection of `{ code: 4001, message }`.
     */
    private hasExpectedProviderErrorCode = (
        hint: EventHint | undefined,
        event: Event,
    ): boolean => {
        const candidate = (hint?.originalException ??
            event.extra?.__serialized__) as { code?: unknown } | undefined;
        const code = candidate?.code;

        return (
            typeof code === 'number' &&
            this.expectedProviderErrorCodes.includes(code)
        );
    };

    /**
     * Values that must never reach Sentry, registered by the code that reads them (the RPC
     * proxy's provider keys). A keyed URL reaches events through more than one door: error
     * context, the `url` of a parsed response, breadcrumbs and spans of outgoing requests. Every
     * string of an outgoing event is therefore scrubbed of the registered values.
     *
     * The set is shared through `globalThis`: Next bundles this module once per layer
     * (instrumentation, route handlers, RSC, SSR), and `Sentry.init` holds the hooks of the
     * instrumentation copy while the keys are registered from the others.
     */
    private secrets = (secretsHost[secretsKey] ??= new Set<string>());

    registerSecret = (secret: string | undefined) => {
        if (secret) {
            this.secrets.add(secret);
        }
    };

    /**
     * Replaces the registered secrets in every string of plain data (Sentry events, serialized
     * errors handed to client components).
     */
    redactSecrets = <TValue>(value: TValue): TValue =>
        this.secrets.size === 0 ? value : (this.redactStrings(value) as TValue);

    // Walks plain data only: class instances in the event metadata are left untouched.
    private redactStrings = (value: unknown): unknown => {
        if (typeof value === 'string') {
            let redacted = value;
            for (const secret of this.secrets) {
                redacted = redacted.replaceAll(secret, '[redacted]');
            }

            return redacted;
        }

        if (Array.isArray(value)) {
            return value.map((item) => this.redactStrings(item));
        }

        if (
            value != null &&
            typeof value === 'object' &&
            Object.getPrototypeOf(value) === Object.prototype
        ) {
            return Object.fromEntries(
                Object.entries(value).map(([key, item]) => [
                    key,
                    this.redactStrings(item),
                ]),
            );
        }

        return value;
    };

    private getSerializedMessage = (value: unknown): string => {
        if (value == null || typeof value !== 'object') {
            return '';
        }
        const message = (value as { message?: unknown }).message;
        return typeof message === 'string' ? message : '';
    };

    // Error tracking runs on the deployed environments only: not locally, not on PR previews.
    private isEnabled = () =>
        ['development', 'staging', 'production', 'occ'].includes(
            process.env.NEXT_PUBLIC_ENV!,
        );
}

export const monitoringUtils = new MonitoringUtils();
