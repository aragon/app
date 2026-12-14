import {
    Client,
    type ClientOptions,
    type Envelope,
    type Event,
    getCurrentScope,
    type ParameterizedString,
    requestDataIntegration,
    setCurrentClient,
    startSpan,
    withIsolationScope,
} from '@sentry/core';
import { monitoringUtils } from './monitoringUtils';

describe('monitoring utils', () => {
    const originalEnv = process.env;

    afterEach(() => {
        process.env = originalEnv;
    });

    describe('getBaseConfig', () => {
        const isEnabledSpy = jest.spyOn(monitoringUtils as any, 'isEnabled');

        afterEach(() => {
            isEnabledSpy.mockReset();
        });

        afterAll(() => {
            isEnabledSpy.mockRestore();
        });

        it('returns the basic configurations for Sentry', () => {
            const env = 'staging';
            const version = '1.4.0';
            const enabled = true;
            process.env.NEXT_PUBLIC_ENV = env;
            process.env.version = version;
            isEnabledSpy.mockReturnValue(enabled);
            const result = monitoringUtils.getBaseConfig();
            expect(result.enabled).toEqual(enabled);
            expect(result.environment).toEqual(env);
            expect(result.release).toEqual(version);
        });
    });

    describe('beforeSend', () => {
        const buildEvent = (message: string, url?: string) =>
            ({
                exception: { values: [{ value: message }] },
                request: url == null ? undefined : { url },
            }) as never;

        it('drops zero-signal browser-extension and crawler noise', () => {
            expect(
                monitoringUtils.beforeSend(
                    buildEvent("Can't find variable: __firefox__"),
                ),
            ).toBeNull();
            expect(
                monitoringUtils.beforeSend(
                    buildEvent('Object Not Found Matching Id:3'),
                ),
            ).toBeNull();
            expect(
                monitoringUtils.beforeSend(
                    buildEvent(
                        "Converting circular structure to JSON --> 'HTMLMetaElement' property '__reactFiber$abc'",
                    ),
                ),
            ).toBeNull();
        });

        it('masks registered secrets wherever they appear in the event', () => {
            monitoringUtils.registerSecret('secret-alchemy_key');
            const keyedUrl =
                'https://eth-mainnet.g.alchemy.com/v2/secret-alchemy_key';
            const event = {
                exception: { values: [{ value: `fetch failed: ${keyedUrl}` }] },
                extra: {
                    rpcEndpoint: keyedUrl,
                    nested: [{ url: `${keyedUrl}?retry=1` }],
                },
                breadcrumbs: [{ category: 'http', data: { url: keyedUrl } }],
            } as never;

            const result = monitoringUtils.beforeSend(event);

            expect(JSON.stringify(result)).not.toContain('secret-alchemy_key');
            expect(result?.extra?.nested).toEqual([
                {
                    url: 'https://eth-mainnet.g.alchemy.com/v2/[redacted]?retry=1',
                },
            ]);
            expect(result?.breadcrumbs?.[0].data?.url).toEqual(
                'https://eth-mainnet.g.alchemy.com/v2/[redacted]',
            );
        });

        it('masks secrets registered through another copy of the module', () => {
            // Next bundles the module once per layer: the copy that reads the key is not the copy
            // whose hooks Sentry runs.
            let registering: typeof monitoringUtils | undefined;
            jest.isolateModules(() => {
                registering =
                    jest.requireActual<typeof import('./monitoringUtils')>(
                        './monitoringUtils',
                    ).monitoringUtils;
            });
            expect(registering).not.toBe(monitoringUtils);

            registering?.registerSecret('other-layer-key');
            const result = monitoringUtils.beforeSend(
                buildEvent('URL: https://rpc.example/v2/other-layer-key'),
            );

            expect(JSON.stringify(result)).not.toContain('other-layer-key');
        });

        it('keeps a genuine cyclic error (no __reactFiber) so we never miss our own bug', () => {
            const result = monitoringUtils.beforeSend(
                buildEvent('TypeError: Converting circular structure to JSON'),
            );
            expect(result).not.toBeNull();
            expect(result?.tags?.noise_class).toBeUndefined();
        });

        it('tags environment noise (in-app browsers, extension conflicts, deploy skew) as expected/info', () => {
            const environmentMessages = [
                'TypeError: JSON.stringify cannot serialize cyclic structures.',
                "TypeError: 'get' on proxy: property 'removeListener' is a read-only and non-configurable data property",
                "NotFoundError: Failed to execute 'removeChild' on 'Node'",
                "ReferenceError: Can't find variable: indexedDB",
                'SecurityError: The operation is insecure.',
                "SecurityError: Failed to read the 'localStorage' property from 'Window': Access is denied for this document.",
                'Error: Relay service: ClientOffline',
                'Error: Failed to find Server Action. This request might be from an older or newer deployment.',
                'UnrecognizedActionError: Server Action "403be7de8c" was not found on the server.',
                'Error: The destination stream closed early.',
            ];

            environmentMessages.forEach((message) => {
                const result = monitoringUtils.beforeSend(buildEvent(message));
                expect(result).not.toBeNull();
                expect(result?.tags?.noise_class).toEqual('expected');
                expect(result?.level).toEqual('info');
            });
        });

        it('tags AppKit disconnect failures as expected wallet behaviour', () => {
            const result = monitoringUtils.beforeSend(
                buildEvent('AppKitError: Failed to disconnect'),
            );
            expect(result).not.toBeNull();
            expect(result?.tags?.noise_class).toEqual('expected');
        });

        it('keeps expected wallet behaviour, tags it expected and demotes to info', () => {
            const result = monitoringUtils.beforeSend(
                buildEvent('Error: User rejected the request'),
            );
            expect(result).not.toBeNull();
            expect(result?.tags?.noise_class).toEqual('expected');
            expect(result?.level).toEqual('info');
        });

        it('tags wallet-side failures surfaced as RPC errors as expected/info', () => {
            const cancellationMessages = [
                'TransactionExecutionError: An unknown RPC error occurred. Details: User disapproved requested methods',
                'TransactionExecutionError: An internal error was received. Details: User cancelled action on Trezor device (Passphrase dismissed)',
                'TransactionExecutionError: Invalid parameters were provided to the RPC method. Details: Invalid parameters: must provide an Ethereum address.',
            ];

            cancellationMessages.forEach((message) => {
                const result = monitoringUtils.beforeSend(buildEvent(message));
                expect(result).not.toBeNull();
                expect(result?.tags?.noise_class).toEqual('expected');
                expect(result?.level).toEqual('info');
            });
        });

        it('treats non-actionable ENS gateway failures as expected/info', () => {
            const result = monitoringUtils.beforeSend(
                buildEvent(
                    'ContractFunctionExecutionError: The contract function "resolveWithGateways" reverted',
                ),
            );
            expect(result).not.toBeNull();
            expect(result?.tags?.noise_class).toEqual('expected');
            expect(result?.level).toEqual('info');
        });

        it('keeps a request refused by the RPC relay as an error, even for an ENS lookup', () => {
            const result = monitoringUtils.beforeSend(
                buildEvent(
                    'HTTP request failed.\n\nStatus: 403\nURL: /api/rpc/1\nRequest body: {"method":"eth_call"}\n\nContract Call:\n  function: reverseWithGateways(bytes reverseName)',
                ),
            );
            expect(result).not.toBeNull();
            expect(result?.tags?.noise_class).toBeUndefined();
            expect(result?.level).toBeUndefined();
        });

        it('keeps unhandled wallet rejections (EIP-1193 code 4001) tagged expected', () => {
            const event = {
                exception: {
                    values: [{ value: 'Object captured as promise rejection' }],
                },
                extra: { __serialized__: { code: 4001, message: 'denied' } },
            } as never;
            const result = monitoringUtils.beforeSend(event);
            expect(result).not.toBeNull();
            expect(result?.tags?.noise_class).toEqual('expected');
        });

        it('tags backend/RPC failures as infra and keeps them', () => {
            const result = monitoringUtils.beforeSend(
                buildEvent('SyntaxError: Unexpected token \'<\', "<html>"'),
            );
            expect(result).not.toBeNull();
            expect(result?.tags?.noise_class).toEqual('infra');
        });

        it('tags injection/scanner URLs as security-probe and keeps them', () => {
            const probeUrl =
                // biome-ignore lint/suspicious/noTemplateCurlyInString: literal SSTI probe payload
                'https://app.aragon.org/dao/ethereum-mainnet/dfb__${98991*97996}__::.x/dashboard';
            const result = monitoringUtils.beforeSend(
                buildEvent('Error: Bad parameters', probeUrl),
            );
            expect(result).not.toBeNull();
            expect(result?.tags?.noise_class).toEqual('security-probe');
        });

        it('passes a genuine error through untagged', () => {
            const result = monitoringUtils.beforeSend(
                buildEvent(
                    'TypeError: Cannot read properties of null',
                    'https://app.aragon.org/dao/base-mainnet/0x690C2e187c8254a887B35C0B4477ce6787F92855/proposals/DIP-17',
                ),
            );
            expect(result).not.toBeNull();
            expect(result?.tags?.noise_class).toBeUndefined();
        });

        it('does not mis-tag a real bug when a broad phrase only appears in unrelated serialized data', () => {
            const event = {
                exception: {
                    values: [
                        { value: 'TypeError: cannot read properties of x' },
                    ],
                },
                // A broad phrase buried in an arbitrary field must NOT classify the
                // event — only the exception text / `.message` is matched.
                extra: {
                    __serialized__: {
                        detail: 'the wallet must be connected to the gauge',
                    },
                },
            } as never;
            const result = monitoringUtils.beforeSend(event);
            expect(result).not.toBeNull();
            expect(result?.tags?.noise_class).toBeUndefined();
        });

        it('still tags plain-object wallet rejections that carry their text in .message', () => {
            const event = {
                exception: {
                    values: [{ value: 'Object captured as promise rejection' }],
                },
                extra: {
                    __serialized__: { message: 'User rejected the request' },
                },
            } as never;
            const result = monitoringUtils.beforeSend(event);
            expect(result).not.toBeNull();
            expect(result?.tags?.noise_class).toEqual('expected');
        });
    });

    describe('beforeSendTransaction', () => {
        it('masks registered secrets in span data', () => {
            monitoringUtils.registerSecret('drpc-secret');
            const event = {
                type: 'transaction',
                spans: [
                    {
                        data: {
                            'http.url':
                                'https://lb.drpc.live/katana/drpc-secret',
                        },
                    },
                ],
            } as never;

            const result = monitoringUtils.beforeSendTransaction(event);

            expect(JSON.stringify(result)).not.toContain('drpc-secret');
            expect(result.spans?.[0].data?.['http.url']).toEqual(
                'https://lb.drpc.live/katana/[redacted]',
            );
        });
    });

    describe('request data of the events sent', () => {
        const visitorId = '6f1c2b0e-3a4d-4e5f-8a9b-0c1d2e3f4a5b';
        const address = '0xe8fd9fe445a037ee07fb98fdd4b146d939140de5';
        const sent: Event[] = [];
        let client: TestClient;

        // A client of the SDK running the hooks of the app, whose transport keeps what would be sent.
        class TestClient extends Client {
            // Makes the protected constructor of the SDK public.
            constructor(options: ClientOptions) {
                super(options);
            }

            eventFromException(error: unknown): PromiseLike<Event> {
                return Promise.resolve({
                    exception: {
                        values: [{ type: 'Error', value: String(error) }],
                    },
                });
            }

            eventFromMessage(message: ParameterizedString): PromiseLike<Event> {
                return Promise.resolve({ message: String(message) });
            }
        }

        const createRequest = (path: string) => ({
            url: `https://new.app.aragon.org${path}`,
            method: 'POST',
            headers: {
                cookie: `__Host-app_vid=${visitorId}; wagmi.store=${address}`,
                'user-agent': 'Mozilla/5.0',
            },
            cookies: { '__Host-app_vid': visitorId, 'wagmi.store': address },
            data: JSON.stringify({ context: { walletAddress: address } }),
        });

        const withRequest = (path: string, callback: () => void) =>
            withIsolationScope((scope) => {
                scope.setSDKProcessingMetadata({
                    normalizedRequest: createRequest(path),
                });
                callback();
            });

        beforeEach(() => {
            sent.length = 0;
            client = new TestClient({
                ...monitoringUtils.getBaseConfig(),
                dsn: 'https://key@o1.ingest.sentry.io/1',
                enabled: true,
                tracesSampler: undefined,
                tracesSampleRate: 1,
                integrations: [requestDataIntegration()],
                stackParser: () => [],
                transport: () => ({
                    send: (envelope: Envelope) => {
                        for (const [, payload] of envelope[1]) {
                            sent.push(payload as Event);
                        }
                        return Promise.resolve({});
                    },
                    flush: () => Promise.resolve(true),
                }),
            });
            setCurrentClient(client);
            client.init();
        });

        afterEach(async () => {
            await client.close();
            getCurrentScope().setClient(undefined);
        });

        it('sends no cookie and no body of the events store with an error', async () => {
            withRequest('/api/activity', () =>
                monitoringUtils.logError(new Error('insert failed')),
            );
            await client.flush();

            expect(sent).toHaveLength(1);
            expect(sent[0].request?.url).toBe(
                'https://new.app.aragon.org/api/activity',
            );
            expect(sent[0].request?.headers?.['user-agent']).toBe(
                'Mozilla/5.0',
            );
            expect(JSON.stringify(sent)).not.toMatch(
                new RegExp(`${visitorId}|wagmi|${address}`, 'i'),
            );
        });

        it('keeps the body of other requests, without cookies', async () => {
            withRequest('/api/backend/daos', () =>
                monitoringUtils.logError(new Error('backend failed')),
            );
            await client.flush();

            expect(sent[0].request?.data).toContain(address);
            expect(JSON.stringify(sent)).not.toMatch(
                new RegExp(`${visitorId}|wagmi`, 'i'),
            );
        });

        it('sends no cookie and no body of the events store with a transaction', async () => {
            withRequest('/api/activity', () =>
                startSpan(
                    {
                        name: 'POST /api/activity',
                        forceTransaction: true,
                        attributes: {
                            'http.request.header.cookie.__host_app_vid':
                                visitorId,
                        },
                    },
                    () =>
                        startSpan(
                            {
                                name: 'child',
                                attributes: {
                                    'http.response.header.set_cookie.__host_app_vid':
                                        visitorId,
                                },
                            },
                            () => undefined,
                        ),
                ),
            );
            await client.flush();

            expect(sent).toHaveLength(1);
            expect(sent[0].type).toBe('transaction');
            expect(sent[0].spans).toHaveLength(1);
            expect(JSON.stringify(sent)).not.toMatch(
                new RegExp(`${visitorId}|wagmi|${address}`, 'i'),
            );
        });

        it('drops the lifecycle spans of Next.js and keeps their children', async () => {
            startSpan(
                { name: 'GET /api/backend/[...url]', forceTransaction: true },
                () => {
                    startSpan({ name: 'load route module' }, () => undefined);
                    startSpan(
                        {
                            name: 'executing api route (app) /api/backend/[...url]',
                        },
                        () =>
                            startSpan(
                                {
                                    name: 'GET https://backend.aragonservices.in/v2/daos',
                                },
                                () => undefined,
                            ),
                    );
                },
            );
            await client.flush();

            const [transaction] = sent;
            expect(transaction.spans?.map((span) => span.description)).toEqual([
                'GET https://backend.aragonservices.in/v2/daos',
            ]);
            expect(transaction.spans?.[0].parent_span_id).toBe(
                transaction.contexts?.trace?.span_id,
            );
        });
    });

    describe('delivery before the function is suspended', () => {
        const requestContextKey = Symbol.for('@vercel/request-context');
        const host = globalThis as Record<symbol, unknown>;
        const waitUntil = jest.fn();

        beforeEach(() => {
            host[requestContextKey] = { get: () => ({ waitUntil }) };
        });

        afterEach(() => {
            delete host[requestContextKey];
            waitUntil.mockReset();
        });

        it.each([
            ['logError', () => monitoringUtils.logError(new Error('test'))],
            ['logMessage', () => monitoringUtils.logMessage('test')],
            [
                'incrementCounter',
                () => monitoringUtils.incrementCounter('test'),
            ],
            [
                'logRequestError',
                () =>
                    monitoringUtils.logRequestError(
                        new Error('test'),
                        { path: '/', method: 'GET', headers: {} },
                        {
                            routerKind: 'App Router',
                            routePath: '/',
                            routeType: 'route',
                        },
                    ),
            ],
        ])(
            'keeps the function running until the capture of %s is sent',
            (_name, capture) => {
                capture();
                expect(waitUntil).toHaveBeenCalledWith(expect.any(Promise));
            },
        );

        it('captures without a request context', () => {
            delete host[requestContextKey];
            expect(() => monitoringUtils.logMessage('test')).not.toThrow();
            expect(waitUntil).not.toHaveBeenCalled();
        });
    });

    describe('serverTracesSampler', () => {
        const sample = (
            headers?: Record<string, string>,
            parentSampleRate?: number,
        ) =>
            monitoringUtils.serverTracesSampler({
                name: 'GET /',
                normalizedRequest: headers && { headers },
                inheritOrSampleWith: (fallback) => parentSampleRate ?? fallback,
            });

        it('never records the trace of an uptime probe', () => {
            const headers = { 'user-agent': 'Blackbox Exporter/0.26.0' };
            expect(sample(headers, 1)).toEqual(0);
        });

        it('records a few traces of requests without a user agent, whatever the parent decided', () => {
            const rate = sample({ 'sec-fetch-mode': 'cors' }, 1);
            expect(rate).toBeGreaterThan(0);
            expect(rate).toBeLessThan(sample({ 'user-agent': 'curl' }));
        });

        it('records a HEAD request at the rate of requests without a user agent', () => {
            const rate = monitoringUtils.serverTracesSampler({
                name: 'HEAD /',
                normalizedRequest: {
                    method: 'HEAD',
                    headers: { 'user-agent': 'Mozilla/5.0' },
                },
                inheritOrSampleWith: () => 1,
            });
            expect(rate).toEqual(sample({ 'sec-fetch-mode': 'cors' }));
        });

        it.each(['/api/analytics', '/api/activity'])(
            'never records the trace of a request to the analytics sink %s',
            (path) => {
                const rate = monitoringUtils.serverTracesSampler({
                    name: `POST ${path}`,
                    normalizedRequest: {
                        url: `https://app.aragon.org${path}`,
                        headers: { 'sec-fetch-mode': 'cors' },
                    },
                    inheritOrSampleWith: () => 1,
                });
                expect(rate).toEqual(0);
            },
        );

        it('records browser requests more often than other requests', () => {
            const browser = sample({
                'user-agent': 'Mozilla/5.0',
                'sec-fetch-mode': 'navigate',
            });
            expect(browser).toBeGreaterThan(sample({ 'user-agent': 'curl' }));
        });

        it('applies the lower rate to a trace without a request', () => {
            expect(sample()).toEqual(sample({ 'user-agent': 'curl' }));
        });

        it('keeps the sampling decision of the parent trace', () => {
            expect(sample({ 'user-agent': 'curl' }, 1)).toEqual(1);
        });
    });

    describe('browserTracesSampler', () => {
        it('applies the browser rate to a trace started in the browser', () => {
            const inheritOrSampleWith = (fallback: number) => fallback;
            const name = 'navigation';
            const rate = monitoringUtils.browserTracesSampler({
                name,
                inheritOrSampleWith,
            });
            const browserRequestRate = monitoringUtils.serverTracesSampler({
                name,
                normalizedRequest: {
                    headers: {
                        'user-agent': 'Mozilla/5.0',
                        'sec-fetch-mode': 'cors',
                    },
                },
                inheritOrSampleWith,
            });
            expect(rate).toEqual(browserRequestRate);
        });

        it('keeps the sampling decision of the document request', () => {
            const rate = monitoringUtils.browserTracesSampler({
                name: 'pageload',
                inheritOrSampleWith: () => 1,
            });
            expect(rate).toEqual(1);
        });
    });

    describe('shouldSampleReplay', () => {
        it('samples a replay for an unclassified error', () => {
            const event = { tags: { foo: 'bar' } } as never;
            expect(monitoringUtils.shouldSampleReplay(event)).toBeTruthy();
        });

        it('skips the replay of an error tagged as noise', () => {
            const event = { tags: { noise_class: 'expected' } } as never;
            expect(monitoringUtils.shouldSampleReplay(event)).toBeFalsy();
        });
    });

    describe('toError', () => {
        it('rebuilds an Error from a serialized error so Sentry titles and groups it by name and message', () => {
            const serialized = {
                name: 'AragonBackendServiceError',
                message: 'Error parsing response (status=502)',
                stack: 'AragonBackendServiceError: Error parsing response\n    at n.fromResponse',
                code: 'parseError',
                status: 502,
            };
            const result = monitoringUtils['toError'](serialized) as Error & {
                code?: string;
                status?: number;
            };
            expect(result).toBeInstanceOf(Error);
            expect(result.name).toEqual(serialized.name);
            expect(result.message).toEqual(serialized.message);
            expect(result.stack).toEqual(serialized.stack);
            expect(result.code).toEqual(serialized.code);
            expect(result.status).toEqual(serialized.status);
        });

        it('passes errors, primitives and objects without a message through untouched', () => {
            const error = new Error('boom');
            const noMessage = { code: 4001 };
            expect(monitoringUtils['toError'](error)).toBe(error);
            expect(monitoringUtils['toError']('boom')).toEqual('boom');
            expect(monitoringUtils['toError'](undefined)).toBeUndefined();
            expect(monitoringUtils['toError'](noMessage)).toBe(noMessage);
        });
    });

    describe('isEnabled', () => {
        test.each([
            { env: 'staging', result: true },
            { env: 'development', result: true },
            { env: 'production', result: true },
            { env: 'occ', result: true },
            { env: 'local', result: false },
            { env: 'unknown', result: false },
        ])('returns $result for $env environment', ({ env, result }) => {
            process.env.NEXT_PUBLIC_ENV = env;
            expect(monitoringUtils['isEnabled']()).toEqual(result);
        });
    });
});
