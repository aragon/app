import 'server-only';
import { neon } from '@neondatabase/serverless';
import { type NextRequest, NextResponse } from 'next/server';
import {
    analyticsStoreEvents,
    analyticsUtils,
    type IAnalyticsPrivateProps,
    type IAnalyticsSessionContext,
} from '@/shared/utils/analyticsUtils';
import { botIdUtils } from '@/shared/utils/botIdUtils';
import { daoUtils } from '@/shared/utils/daoUtils';
import { monitoringUtils } from '@/shared/utils/monitoringUtils';
import { networkUtils } from '@/shared/utils/networkUtils';
import { plausibleAnalyticsEventNames } from '@/shared/utils/plausibleAnalyticsUtils';
import { requestUtils } from '@/shared/utils/requestUtils';
import { uuidPattern, visitorIdUtils } from '../visitorIdUtils';

/**
 * Columns of the `analytics_events` table (`docs/projectDocs/analyticsEvents.md`) the client sends; the server adds the
 * visitor ID, the user agent, the country, the environment and the automated flag, and its own version when the client sends none. `workspaceId` is the workspace
 * the event is about: `targetWorkspaceId` when sent, else the one of the context.
 */
interface IActivityEvent
    extends Required<Omit<IAnalyticsPrivateProps, 'targetWorkspaceId'>>,
        Required<IAnalyticsSessionContext> {
    eventId: string;
    event: string;
    clientTime: string;
    appVersion: string;
    props: Record<string, string>;
    path: string;
    referrer: string;
}

// The validated event: the optional columns are null when absent.
type IParsedActivityEvent = {
    [K in keyof IActivityEvent]: IActivityEvent[K] | null;
} & Pick<IActivityEvent, 'eventId' | 'event' | 'clientTime' | 'props' | 'path'>;

type JsonRecord = Record<string, unknown>;

/**
 * Validation limits of the events store payload.
 */
export const activityLimits = {
    /** Size of the request body, in bytes. */
    bodySize: 16 * 1024,
    propCount: 20,
    propKeyLength: 40,
    propValueLength: 100,
    workspaceIdLength: 64,
    /** Path and referrer are cut to this length, not refused. */
    urlLength: 1024,
    /** The user agent is cut to this length. */
    userAgentLength: 512,
};

// No conflict target: the writer role has INSERT only, and naming `(event_id)` would need SELECT on it.
const insertQuery = `INSERT INTO analytics_events (
    event_id, event, client_time, visitor_id, wallet_address, wallet_chain_id, workspace_id, selected_account,
    target_network, target_address, safe_tx_hash, transaction_hash, path, referrer, user_agent, country, app_version,
    environment, props, automated
) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)
ON CONFLICT DO NOTHING`;

/**
 * Header the e2e suite sends on every request (`e2e/playwright.config.ts`); its presence marks the row as automated.
 */
const e2eHeader = 'x-aragon-e2e-bypass';

/**
 * User agent of headless Chrome, which loads a deployment right after it goes live and passes BotID; its presence marks
 * the row as automated.
 */
const headlessUserAgent = /\bHeadlessChrome\//;

/**
 * Handler of `POST /api/activity`, the events store sink of `analyticsUtils`: validates one event and inserts it as
 * one row. Answers 204 whether or not the row was written, 400 for an invalid payload, 403 for a request BotID
 * refuses. Automated requests BotID lets through, e2e runs and headless Chrome are stored with `automated` set. The IP address is never
 * stored, only the country Vercel derives from it.
 */
class ActivityUtils {
    private readonly allowedEvents = new Set<string>([
        ...plausibleAnalyticsEventNames,
        ...analyticsStoreEvents,
    ]);

    private readonly addressPattern = /^0x[0-9a-f]{40}$/;
    private readonly hashPattern = /^0x[0-9a-f]{64}$/;
    private readonly propKeyPattern = /^[A-Za-z][A-Za-z0-9_]*$/;
    private readonly workspaceIdPattern = /^[A-Za-z0-9_-]+$/;
    private readonly errorNamePattern = /^\w{1,40}$/;
    private readonly sqlStatePattern = /^[0-9A-Z]{5}$/;
    // ISO 3166-1 alpha-2, as Vercel sets `x-vercel-ip-country` from the client IP.
    private readonly countryPattern = /^[A-Z]{2}$/;

    private readonly appVersionPattern = /^[0-9A-Za-z.+-]{1,40}$/;
    // As `toISOString` writes it.
    private readonly clientTimePattern =
        /^(\d{4})-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
    // A path the browser would read as another host (`//host`, `/\host`) is refused.
    private readonly pathPattern = /^\/(?![/\\])/;

    /**
     * Sentry counter of what became of each request BotID lets through, with the `outcome` attribute: `stored`,
     * `invalid` (answered 400, or refused by Postgres) or `insert_failed`. Requests BotID refuses are counted by
     * `botid.detection`.
     */
    private readonly outcomeMetric = 'analytics.store';

    // Insert failures are reported at most once per interval per instance, as the endpoint is open to anyone.
    private readonly reportInterval = 60_000;
    private lastReportAt?: number;

    // Time an insert attempt may take, in milliseconds.
    private readonly insertTimeout = 5000;

    request = async (request: NextRequest): Promise<NextResponse> => {
        const databaseUrl = process.env.NEXT_SECRET_ANALYTICS_DATABASE_URL;

        // The secret is shared with environments that keep the store off, so the switch is checked too.
        if (!(databaseUrl && analyticsUtils.isStoreEnabled())) {
            return new NextResponse(null, { status: 204 });
        }

        // Kept out of any Sentry event, as the driver can put the connection string in its messages.
        monitoringUtils.registerSecret(databaseUrl);

        const verdict = await botIdUtils.check('activity', {
            onError: 'allow',
            onFailedChallenge: 'allow',
        });

        if (verdict === 'rejected') {
            return NextResponse.json(
                { error: 'Access denied' },
                { status: 403 },
            );
        }

        const event = await this.readEvent(request);

        if (event == null) {
            this.countOutcome('invalid');

            return NextResponse.json(
                { error: 'Invalid payload' },
                { status: 400 },
            );
        }

        const response = new NextResponse(null, { status: 204 });
        const visitorId = visitorIdUtils.ensure(request, response);
        const userAgent = request.headers.get('user-agent');
        const country = request.headers.get('x-vercel-ip-country');
        const isAutomated =
            verdict === 'allowed-automated' ||
            request.headers.has(e2eHeader) ||
            headlessUserAgent.test(userAgent ?? '');
        const params = [
            event.eventId,
            event.event,
            event.clientTime,
            visitorId,
            event.walletAddress,
            event.walletChainId,
            event.workspaceId,
            event.selectedAccount,
            event.targetNetwork,
            event.targetAddress,
            event.safeTxHash,
            event.transactionHash,
            event.path,
            event.referrer,
            userAgent == null
                ? null
                : this.cut(userAgent, activityLimits.userAgentLength),
            this.matchOrUndefined(country, this.countryPattern) ?? null,
            // The bundle that sent the event; open tabs can run an older one than the server.
            event.appVersion ?? process.env.version ?? null,
            process.env.NEXT_PUBLIC_ENV ?? null,
            JSON.stringify(event.props),
            isAutomated,
        ];

        try {
            await this.insert(databaseUrl, params);
            this.countOutcome('stored');
        } catch (error: unknown) {
            if (this.isDataError(error)) {
                this.countOutcome('invalid');
            } else {
                this.countOutcome('insert_failed');
                this.reportInsertError(error, event.event);
            }
        }

        return response;
    };

    private countOutcome = (outcome: 'stored' | 'invalid' | 'insert_failed') =>
        monitoringUtils.incrementCounter(this.outcomeMetric, { outcome });

    // The driver's messages can carry the connection string or row values (wallets, addresses, hashes), so only the
    // error class and the Postgres SQLSTATE code are reported, under one fixed message.
    private reportInsertError = (error: unknown, event: string) => {
        const now = Date.now();

        if (
            this.lastReportAt != null &&
            now - this.lastReportAt < this.reportInterval
        ) {
            return;
        }

        this.lastReportAt = now;
        const { name } = (error ?? {}) as { name?: unknown };

        monitoringUtils.logError(new Error('ActivityUtils: insert failed'), {
            context: {
                errorType: 'analytics_event_insert_error',
                event,
                errorName: this.matchOrUndefined(name, this.errorNamePattern),
                errorCode: this.getSqlState(error),
            },
        });
    };

    private getSqlState = (error: unknown) =>
        this.matchOrUndefined(
            (error as { code?: unknown } | null)?.code,
            this.sqlStatePattern,
        );

    // Postgres refused the values (SQLSTATE class 22 data exception, 23 integrity constraint violation): retrying
    // cannot help, and the request is invalid rather than the store failing.
    private isDataError = (error: unknown) =>
        /^2[23]/.test(this.getSqlState(error) ?? '');

    private matchOrUndefined = (value: unknown, pattern: RegExp) =>
        typeof value === 'string' && pattern.test(value) ? value : undefined;

    // Parses and validates the body of the request, undefined when the payload is invalid.
    private readEvent = async (
        request: NextRequest,
    ): Promise<IParsedActivityEvent | undefined> => {
        const text = await requestUtils.readText(
            request,
            activityLimits.bodySize,
        );

        if (text == null) {
            return undefined;
        }

        try {
            return this.parseEvent(JSON.parse(text, this.refuseUnsafeString));
        } catch {
            return undefined;
        }
    };

    // Every key and string value of the body, checked once as it is parsed: Postgres refuses `\u0000` in text and
    // jsonb, and a lone surrogate (an escape like `\ud800`) is not valid UTF-8.
    private refuseUnsafeString = (key: string, value: unknown): unknown => {
        for (const text of [key, value]) {
            if (
                typeof text === 'string' &&
                (text.includes('\u0000') || !text.isWellFormed())
            ) {
                throw new TypeError('string');
            }
        }

        return value;
    };

    // Inserts the row, retrying once unless Postgres refused the values. Each attempt is aborted after
    // `insertTimeout`, so a database that does not answer cannot hold the function open.
    private insert = async (databaseUrl: string, params: unknown[]) => {
        const sql = neon(databaseUrl);
        const attempt = () =>
            sql.query(insertQuery, params, {
                fetchOptions: {
                    signal: AbortSignal.timeout(this.insertTimeout),
                },
            });

        try {
            await attempt();
        } catch (error: unknown) {
            if (this.isDataError(error)) {
                throw error;
            }

            await attempt();
        }
    };

    // Cuts the text to `maxLength`, without leaving half of a surrogate pair at the end.
    private cut = (text: string, maxLength: number): string => {
        const result = text.slice(0, maxLength);

        return result.isWellFormed() ? result : result.slice(0, -1);
    };

    // Throws on any invalid field, caught by readEvent. Unknown keys of the body, `privateProps` and `context` are
    // ignored, not refused: a bundle newer than the server (during a rollback) may send fields added later, which
    // are therefore optional on the server.
    private parseEvent = (body: unknown): IParsedActivityEvent => {
        const record = this.parseRecord(body);
        const privateProps =
            record.privateProps == null
                ? {}
                : this.parseRecord(record.privateProps);
        const context = this.parseRecord(record.context);

        if (
            typeof record.event !== 'string' ||
            !this.allowedEvents.has(record.event)
        ) {
            throw new TypeError('event');
        }

        // Both are validated; the workspace the event is about wins.
        const targetWorkspaceId = this.optional(
            privateProps.targetWorkspaceId,
            this.parseWorkspaceId,
        );
        const contextWorkspaceId = this.optional(
            context.workspaceId,
            this.parseWorkspaceId,
        );

        return {
            eventId: this.parsePattern(record.eventId, uuidPattern),
            event: record.event,
            clientTime: this.parseClientTime(record.clientTime),
            appVersion: this.optional(record.appVersion, (value) =>
                this.parsePattern(value, this.appVersionPattern),
            ),
            props: this.parseProps(record.props),
            targetNetwork: this.optional(
                privateProps.targetNetwork,
                this.parseNetwork,
            ),
            targetAddress: this.optional(
                privateProps.targetAddress,
                this.parseAddress,
            ),
            safeTxHash: this.optional(privateProps.safeTxHash, this.parseHash),
            transactionHash: this.optional(
                privateProps.transactionHash,
                this.parseHash,
            ),
            walletAddress: this.optional(
                context.walletAddress,
                this.parseAddress,
            ),
            walletChainId: this.optional(
                context.walletChainId,
                this.parseChainId,
            ),
            workspaceId: targetWorkspaceId ?? contextWorkspaceId,
            selectedAccount: this.optional(
                context.selectedAccount,
                this.parseAccountId,
            ),
            path: this.parsePath(context.path),
            referrer: this.optional(context.referrer, this.parseReferrer),
        };
    };

    private parseRecord = (value: unknown): JsonRecord => {
        if (
            value == null ||
            typeof value !== 'object' ||
            Array.isArray(value)
        ) {
            throw new TypeError('record');
        }

        return value as JsonRecord;
    };

    private optional = <T>(
        value: unknown,
        parse: (value: unknown) => T,
    ): T | null => (value == null ? null : parse(value));

    private parseString = (value: unknown, maxLength: number): string => {
        if (typeof value !== 'string' || value.length > maxLength) {
            throw new TypeError('string');
        }

        return value;
    };

    private parsePattern = (value: unknown, pattern: RegExp): string => {
        const text =
            typeof value === 'string' ? value.toLowerCase() : undefined;

        if (text == null || !pattern.test(text)) {
            throw new TypeError('pattern');
        }

        return text;
    };

    private parseAddress = (value: unknown) =>
        this.parsePattern(value, this.addressPattern);

    private parseHash = (value: unknown) =>
        this.parsePattern(value, this.hashPattern);

    private parseNetwork = (value: unknown): string => {
        if (!networkUtils.isValidNetwork(value)) {
            throw new TypeError('network');
        }

        return value as string;
    };

    // `{network}-{address}`, stored in lower case.
    private parseAccountId = (value: unknown): string => {
        const { network, address } = daoUtils.parseDaoId(
            this.parseString(value, 100),
        );

        return `${this.parseNetwork(network)}-${this.parseAddress(address)}`;
    };

    private parseChainId = (value: unknown): number => {
        if (
            typeof value !== 'number' ||
            !Number.isInteger(value) ||
            value < 1 ||
            value > 2_147_483_647
        ) {
            throw new TypeError('chainId');
        }

        return value;
    };

    private parseWorkspaceId = (value: unknown): string => {
        const text = this.parseString(value, activityLimits.workspaceIdLength);

        if (!this.workspaceIdPattern.test(text)) {
            throw new TypeError('workspaceId');
        }

        return text;
    };

    // ISO 8601 in UTC as `toISOString` writes it, with a year Postgres and the reports can use.
    private parseClientTime = (value: unknown): string => {
        const year = Number(
            typeof value === 'string'
                ? this.clientTimePattern.exec(value)?.[1]
                : undefined,
        );

        if (
            !(year >= 2000 && year <= 2100) ||
            new Date(value as string).toISOString() !== value
        ) {
            throw new TypeError('clientTime');
        }

        return value as string;
    };

    private parsePath = (value: unknown): string => {
        if (typeof value !== 'string' || !this.pathPattern.test(value)) {
            throw new TypeError('path');
        }

        return this.cut(value, activityLimits.urlLength);
    };

    // Stored only when it is an http(s) URL, else null.
    private parseReferrer = (value: unknown): string | null => {
        if (typeof value !== 'string') {
            throw new TypeError('referrer');
        }

        const protocol = URL.parse(value)?.protocol;

        return protocol === 'http:' || protocol === 'https:'
            ? this.cut(value, activityLimits.urlLength)
            : null;
    };

    private parseProps = (value: unknown): Record<string, string> => {
        if (value == null) {
            return {};
        }

        if (typeof value !== 'object' || Array.isArray(value)) {
            throw new TypeError('props');
        }

        const entries = Object.entries(value);

        if (entries.length > activityLimits.propCount) {
            throw new TypeError('props');
        }

        for (const [key, propValue] of entries) {
            this.parseString(key, activityLimits.propKeyLength);
            this.parseString(propValue, activityLimits.propValueLength);

            if (!this.propKeyPattern.test(key)) {
                throw new TypeError('props');
            }
        }

        return value as Record<string, string>;
    };
}

export const activityUtils = new ActivityUtils();
