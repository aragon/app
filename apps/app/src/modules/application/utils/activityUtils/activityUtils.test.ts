/**
 * @jest-environment node
 */
import { neon } from '@neondatabase/serverless';
import { NextRequest } from 'next/server';
import { botIdUtils } from '@/shared/utils/botIdUtils';
import { monitoringUtils } from '@/shared/utils/monitoringUtils';
import { visitorIdUtils } from '../visitorIdUtils';
import { activityLimits, activityUtils } from './activityUtils';

jest.mock('@neondatabase/serverless', () => ({ neon: jest.fn() }));

describe('activity utils', () => {
    const originalEnv = process.env;
    const neonMock = jest.mocked(neon);
    const queryMock = jest.fn();
    const checkSpy = jest.spyOn(botIdUtils, 'check');
    const logErrorSpy = jest.spyOn(monitoringUtils, 'logError');
    const registerSecretSpy = jest.spyOn(monitoringUtils, 'registerSecret');
    const incrementCounterSpy = jest.spyOn(monitoringUtils, 'incrementCounter');

    const databaseUrl = 'postgres://writer:secret@db.example.org/neondb';
    const visitorId = '6f1c2b0e-3a4d-4e5f-8a9b-0c1d2e3f4a5b';
    const eventId = '0f9e8d7c-6b5a-4f3e-8d2c-1b0a9f8e7d6c';
    const workspaceId = '0b6a9c55-1e0f-4c7e-9d0a-6f1b2c3d4e5f';
    const address = '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5';
    const safeTxHash = `0x${'AB'.repeat(32)}`;

    // Column order of the insert statement.
    const columns = [
        'event_id',
        'event',
        'client_time',
        'visitor_id',
        'wallet_address',
        'wallet_chain_id',
        'workspace_id',
        'selected_account',
        'target_network',
        'target_address',
        'safe_tx_hash',
        'transaction_hash',
        'path',
        'referrer',
        'user_agent',
        'country',
        'app_version',
        'environment',
        'props',
        'automated',
    ];

    const getColumn = (column: string): unknown =>
        (queryMock.mock.calls[0][1] as unknown[])[columns.indexOf(column)];

    const validBody = {
        eventId,
        event: 'safe_transaction_sign_success',
        props: { network: 'ethereum-mainnet', confirmations: '2' },
        privateProps: {
            targetNetwork: 'ethereum-mainnet',
            targetAddress: address,
            safeTxHash,
        },
        clientTime: '2026-12-08T10:00:00.000Z',
        context: {
            walletAddress: address,
            walletChainId: 1,
            workspaceId,
            selectedAccount: `ethereum-mainnet-${address}`,
            path: '/dashboard?ws=1',
            referrer: '',
        },
    };
    const { context, privateProps } = validBody;

    const createRequest = (
        body: unknown,
        headers: Record<string, string> = {},
    ) =>
        new NextRequest('https://new.app.aragon.org/api/activity', {
            method: 'POST',
            body: typeof body === 'string' ? body : JSON.stringify(body),
            headers: { 'user-agent': 'Mozilla/5.0', ...headers },
        });

    beforeEach(() => {
        process.env = {
            ...originalEnv,
            NEXT_SECRET_ANALYTICS_DATABASE_URL: databaseUrl,
            NEXT_PUBLIC_ANALYTICS_EVENTS_ENABLED: 'true',
            NEXT_PUBLIC_ENV: 'occ',
            version: '1.50.0',
        };
        neonMock.mockReturnValue({ query: queryMock } as unknown as ReturnType<
            typeof neon
        >);
        queryMock.mockResolvedValue([]);
        checkSpy.mockResolvedValue('allowed');
        logErrorSpy.mockImplementation(jest.fn());
        registerSecretSpy.mockImplementation(jest.fn());
        incrementCounterSpy.mockImplementation(jest.fn());
    });

    afterEach(() => {
        process.env = originalEnv;
        neonMock.mockReset();
        queryMock.mockReset();
        checkSpy.mockReset();
        logErrorSpy.mockReset();
        registerSecretSpy.mockReset();
        incrementCounterSpy.mockReset();
        Object.assign(activityUtils, { lastReportAt: undefined });
    });

    it('inserts one row with the validated event and the server columns', async () => {
        const response = await activityUtils.request(
            createRequest(validBody, {
                cookie: `${visitorIdUtils.getCookieName()}=${visitorId}`,
                'x-vercel-ip-country': 'DE',
            }),
        );

        expect(response.status).toBe(204);
        expect(neonMock).toHaveBeenCalledWith(databaseUrl);
        expect(queryMock).toHaveBeenCalledTimes(1);
        expect(queryMock.mock.calls[0][0]).toMatch(
            /^INSERT INTO analytics_events[\s\S]*ON CONFLICT DO NOTHING$/,
        );
        expect(queryMock.mock.calls[0][1]).toEqual([
            eventId,
            'safe_transaction_sign_success',
            '2026-12-08T10:00:00.000Z',
            visitorId,
            address.toLowerCase(),
            1,
            workspaceId,
            `ethereum-mainnet-${address.toLowerCase()}`,
            'ethereum-mainnet',
            address.toLowerCase(),
            safeTxHash.toLowerCase(),
            null,
            '/dashboard?ws=1',
            null,
            'Mozilla/5.0',
            'DE',
            '1.50.0',
            'occ',
            JSON.stringify(validBody.props),
            false,
        ]);
        expect(
            response.cookies.get(visitorIdUtils.getCookieName()),
        ).toBeUndefined();
        expect(incrementCounterSpy).toHaveBeenCalledWith('analytics.store', {
            outcome: 'stored',
        });
    });

    it('checks the request with BotID, letting a failed challenge through', async () => {
        await activityUtils.request(createRequest(validBody));

        expect(checkSpy).toHaveBeenCalledWith('activity', {
            onError: 'allow',
            onFailedChallenge: 'allow',
        });
    });

    it('registers the database url as a secret of the Sentry events', async () => {
        await activityUtils.request(createRequest(validBody));

        expect(registerSecretSpy).toHaveBeenCalledWith(databaseUrl);
    });

    it.each([
        ['page_view', 'page_view'],
        ['wallet_connect', 'wallet_connect'],
    ])(
        'accepts a %s event with only the required fields',
        async (_label, event) => {
            const response = await activityUtils.request(
                createRequest({
                    eventId,
                    event,
                    clientTime: validBody.clientTime,
                    context: { path: '/', referrer: 'https://example.org/' },
                }),
            );

            expect(response.status).toBe(204);
            expect(getColumn('event')).toBe(event);
        },
    );

    it('stores the target workspace in place of the workspace of the context', async () => {
        const targetWorkspaceId = 'b1c2d3e4-f5a6-4b7c-8d9e-0f1a2b3c4d5e';

        await activityUtils.request(
            createRequest({
                ...validBody,
                privateProps: { ...validBody.privateProps, targetWorkspaceId },
            }),
        );

        expect(getColumn('workspace_id')).toBe(targetWorkspaceId);
    });

    it.each([
        ['the e2e suite sent it', 'allowed', { 'x-aragon-e2e-bypass': '1' }],
        ['BotID let an automated request through', 'allowed-automated', {}],
        [
            'headless Chrome sent it',
            'allowed',
            {
                'user-agent':
                    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/158.0.8127.0 Safari/537.36',
            },
        ],
    ] as const)(
        'marks the row as automated when %s',
        async (_label, verdict, headers) => {
            checkSpy.mockResolvedValue(verdict);

            await activityUtils.request(createRequest(validBody, headers));

            expect(getColumn('automated')).toBe(true);
        },
    );

    it('sets the visitor id cookie when the request has none and stores that id', async () => {
        const response = await activityUtils.request(createRequest(validBody));
        const cookie = response.cookies.get('__Host-app_vid');

        expect(cookie?.value).toMatch(/^[0-9a-f-]{36}$/);
        expect(getColumn('visitor_id')).toBe(cookie?.value);
    });

    it('cuts a text without leaving half of a surrogate pair', async () => {
        const path = `/${'a'.repeat(activityLimits.urlLength - 2)}😀`;

        await activityUtils.request(
            createRequest({ ...validBody, context: { ...context, path } }),
        );

        expect(getColumn('path')).toBe(path.slice(0, -2));
    });

    it.each([
        ['an http referrer', 'http://example.org/a', 'http://example.org/a'],
        ['an empty referrer', '', null],
        ['a javascript referrer', 'javascript:alert(1)', null],
    ])('stores %s as %s', async (_label, referrer, expected) => {
        await activityUtils.request(
            createRequest({ ...validBody, context: { ...context, referrer } }),
        );

        expect(getColumn('referrer')).toBe(expected);
    });

    it('cuts the path, the referrer and the user agent to their limits', async () => {
        const long = 'a'.repeat(5000);

        await activityUtils.request(
            createRequest(
                {
                    ...validBody,
                    context: {
                        path: `/${long.slice(0, 3000)}`,
                        referrer: `https://example.org/${long.slice(0, 3000)}`,
                    },
                },
                { 'user-agent': long },
            ),
        );

        expect(getColumn('path')).toHaveLength(activityLimits.urlLength);
        expect(getColumn('referrer')).toHaveLength(activityLimits.urlLength);
        expect(getColumn('user_agent')).toHaveLength(
            activityLimits.userAgentLength,
        );
    });

    it.each([
        ['no country header', {}],
        ['a three-letter country', { 'x-vercel-ip-country': 'USA' }],
        ['a lower-case country', { 'x-vercel-ip-country': 'us' }],
    ])(
        'stores the event with a null country for %s',
        async (_label, headers) => {
            const response = await activityUtils.request(
                createRequest(validBody, headers),
            );

            expect(response.status).toBe(204);
            expect(queryMock).toHaveBeenCalledTimes(1);
            expect(getColumn('country')).toBeNull();
        },
    );

    it.each([
        [
            'the database url is not set',
            { NEXT_SECRET_ANALYTICS_DATABASE_URL: '' },
        ],
        [
            'the events store is not enabled',
            { NEXT_PUBLIC_ANALYTICS_EVENTS_ENABLED: undefined },
        ],
    ])('answers 204 and does nothing when %s', async (_label, env) => {
        process.env = { ...process.env, ...env };

        const response = await activityUtils.request(createRequest(validBody));

        expect(response.status).toBe(204);
        expect(checkSpy).not.toHaveBeenCalled();
        expect(queryMock).not.toHaveBeenCalled();
    });

    it('answers 403 to a request BotID rejects', async () => {
        checkSpy.mockResolvedValue('rejected');

        const response = await activityUtils.request(createRequest(validBody));

        expect(response.status).toBe(403);
        expect(queryMock).not.toHaveBeenCalled();
    });

    it.each([
        ['a body that is not JSON', '{'],
        ['a body that is an array', [validBody]],
        [
            'a body above the size limit',
            { ...validBody, padding: 'a'.repeat(activityLimits.bodySize) },
        ],
        ['a missing event id', { ...validBody, eventId: undefined }],
        ['an event id that is not a uuid', { ...validBody, eventId: '1' }],
        ['an event outside the catalog', { ...validBody, event: 'Signup' }],
        ['a missing client time', { ...validBody, clientTime: undefined }],
        ['an invalid client time', { ...validBody, clientTime: 'yesterday' }],
        [
            'a client time before 2000',
            { ...validBody, clientTime: '1999-12-31T23:59:59.999Z' },
        ],
        [
            'a client time after 2100',
            { ...validBody, clientTime: '2101-01-01T00:00:00.000Z' },
        ],
        [
            'a client time without milliseconds',
            { ...validBody, clientTime: '2026-12-08T10:00:00Z' },
        ],
        [
            'a client time with an offset',
            { ...validBody, clientTime: '2026-12-08T10:00:00.000+01:00' },
        ],
        [
            'a client time on a day that does not exist',
            { ...validBody, clientTime: '2026-02-30T10:00:00.000Z' },
        ],
        ['a missing context', { ...validBody, context: undefined }],
        ['a missing path', { ...validBody, context: { referrer: '' } }],
        ['a relative path', { ...validBody, context: { path: 'dashboard' } }],
        [
            'a path to another host',
            { ...validBody, context: { ...context, path: '//evil.example' } },
        ],
        [
            'a path to another host with a backslash',
            { ...validBody, context: { ...context, path: '/\\evil.example' } },
        ],
        [
            'a null character in the path',
            { ...validBody, context: { ...context, path: '/a\u0000b' } },
        ],
        [
            'a lone surrogate in an unknown key',
            { ...validBody, extra: { '\ud800': 'a' } },
        ],
        [
            'an invalid wallet address',
            { ...validBody, context: { ...context, walletAddress: '0x1234' } },
        ],
        [
            'a chain id that is not an integer',
            { ...validBody, context: { ...context, walletChainId: '1' } },
        ],
        [
            'a malformed workspace id',
            { ...validBody, context: { ...context, workspaceId: 'a b' } },
        ],
        [
            'a malformed target workspace id',
            {
                ...validBody,
                privateProps: { ...privateProps, targetWorkspaceId: 'a b' },
            },
        ],
        [
            'a selected account on an unknown network',
            {
                ...validBody,
                context: { ...context, selectedAccount: `mars-${address}` },
            },
        ],
        [
            'private props that are not an object',
            { ...validBody, privateProps: [privateProps] },
        ],
        ['a malformed app version', { ...validBody, appVersion: '1 0' }],
        [
            'an invalid hash',
            { ...validBody, privateProps: { safeTxHash: '0x1234' } },
        ],
        [
            'an unknown target network',
            { ...validBody, privateProps: { targetNetwork: 'mars' } },
        ],
        ['props that are not an object', { ...validBody, props: 'a' }],
        ['a prop that is not a string', { ...validBody, props: { count: 2 } }],
        [
            'a prop value above the length limit',
            {
                ...validBody,
                props: { flow: 'a'.repeat(activityLimits.propValueLength + 1) },
            },
        ],
        ['a malformed prop key', { ...validBody, props: { 'a-b': 'c' } }],
        [
            'too many props',
            {
                ...validBody,
                props: Object.fromEntries(
                    Array.from(
                        { length: activityLimits.propCount + 1 },
                        (_, index) => [`p${String(index)}`, 'v'],
                    ),
                ),
            },
        ],
    ])('answers 400 and only counts it for %s', async (_label, body) => {
        const response = await activityUtils.request(createRequest(body));

        expect(response.status).toBe(400);
        expect(queryMock).not.toHaveBeenCalled();
        expect(logErrorSpy).not.toHaveBeenCalled();
        expect(incrementCounterSpy).toHaveBeenCalledWith('analytics.store', {
            outcome: 'invalid',
        });
    });

    it('ignores unknown keys of the body, the context and the private props, a country among them', async () => {
        const response = await activityUtils.request(
            createRequest({
                ...validBody,
                ip: '127.0.0.1',
                country: 'FR',
                context: { ...context, ip: '127.0.0.1', country: 'FR' },
                privateProps: { ...privateProps, email: 'a@b.c' },
            }),
        );

        expect(response.status).toBe(204);
        expect(getColumn('country')).toBeNull();
        expect(queryMock.mock.calls[0][1]).not.toContain('127.0.0.1');
        expect(queryMock.mock.calls[0][1]).not.toContain('a@b.c');
        expect(queryMock.mock.calls[0][1]).not.toContain('FR');
    });

    it('stores the version of the bundle that sent the event', async () => {
        await activityUtils.request(
            createRequest({ ...validBody, appVersion: '1.49.0' }),
        );

        expect(getColumn('app_version')).toBe('1.49.0');
    });

    it('retries a failed insert once with the same event id', async () => {
        queryMock.mockRejectedValueOnce(new Error('timeout'));

        const response = await activityUtils.request(createRequest(validBody));

        expect(response.status).toBe(204);
        expect(queryMock).toHaveBeenCalledTimes(2);
        expect(queryMock.mock.calls[1].slice(0, 2)).toEqual(
            queryMock.mock.calls[0].slice(0, 2),
        );
        expect(logErrorSpy).not.toHaveBeenCalled();
    });

    it('aborts each insert attempt after 5 seconds and counts a timed-out insert as failed', async () => {
        const timeoutSpy = jest.spyOn(AbortSignal, 'timeout');
        // The driver wraps the aborted fetch in an error without SQLSTATE.
        queryMock.mockRejectedValue(
            Object.assign(new Error('Error connecting to database'), {
                name: 'NeonDbError',
            }),
        );

        await activityUtils.request(createRequest(validBody));

        expect(timeoutSpy).toHaveBeenCalledTimes(2);
        expect(timeoutSpy).toHaveBeenCalledWith(5000);
        expect(queryMock.mock.calls[0][2].fetchOptions.signal).toBe(
            timeoutSpy.mock.results[0].value,
        );
        expect(queryMock.mock.calls[1][2].fetchOptions.signal).toBe(
            timeoutSpy.mock.results[1].value,
        );
        expect(incrementCounterSpy).toHaveBeenCalledWith('analytics.store', {
            outcome: 'insert_failed',
        });
        timeoutSpy.mockRestore();
    });

    // A Postgres error of the driver: its message and detail carry row values.
    const createDbError = (code: string) =>
        Object.assign(new Error(`invalid input: "${address}" ${databaseUrl}`), {
            name: 'NeonDbError',
            code,
            detail: `Failing row contains (${address})`,
        });

    it('reports an insert that fails twice with its class and code only, and still answers 204', async () => {
        queryMock.mockRejectedValue(createDbError('08006'));

        const response = await activityUtils.request(createRequest(validBody));

        expect(response.status).toBe(204);
        expect(queryMock).toHaveBeenCalledTimes(2);
        expect(incrementCounterSpy).toHaveBeenCalledWith('analytics.store', {
            outcome: 'insert_failed',
        });
        expect(logErrorSpy).toHaveBeenCalledWith(
            new Error('ActivityUtils: insert failed'),
            {
                context: {
                    errorType: 'analytics_event_insert_error',
                    event: 'safe_transaction_sign_success',
                    errorName: 'NeonDbError',
                    errorCode: '08006',
                },
            },
        );
        expect(JSON.stringify(logErrorSpy.mock.calls)).not.toMatch(
            /0x|secret|postgres:/i,
        );
    });

    it.each([
        ['a data exception', '22021'],
        ['an integrity constraint violation', '23502'],
    ])(
        'counts an insert Postgres refuses with %s as invalid, without retry or report',
        async (_label, code) => {
            queryMock.mockRejectedValue(createDbError(code));

            const response = await activityUtils.request(
                createRequest(validBody),
            );

            expect(response.status).toBe(204);
            expect(queryMock).toHaveBeenCalledTimes(1);
            expect(logErrorSpy).not.toHaveBeenCalled();
            expect(incrementCounterSpy).toHaveBeenCalledWith(
                'analytics.store',
                { outcome: 'invalid' },
            );
        },
    );

    it('reports insert failures at most once a minute and counts every one', async () => {
        const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(0);
        queryMock.mockRejectedValue(createDbError('08006'));

        await activityUtils.request(createRequest(validBody));
        nowSpy.mockReturnValue(59_999);
        await activityUtils.request(createRequest(validBody));

        expect(logErrorSpy).toHaveBeenCalledTimes(1);

        nowSpy.mockReturnValue(60_000);
        await activityUtils.request(createRequest(validBody));

        expect(logErrorSpy).toHaveBeenCalledTimes(2);
        expect(
            incrementCounterSpy.mock.calls.filter(
                ([, attributes]) => attributes?.outcome === 'insert_failed',
            ),
        ).toHaveLength(3);
        nowSpy.mockRestore();
    });
});
