/**
 * @jest-environment node
 */

import { checkBotId } from 'botid/server';
import { headers } from 'next/headers';
import { NextRequest } from 'next/server';
import { monitoringUtils } from '@/shared/utils/monitoringUtils';
import { proxyGraphqlUtils } from './proxyGraphqlUtils';

jest.mock('next/headers', () => ({ headers: jest.fn() }));

describe('proxyGraphql utils', () => {
    const originalEnv = process.env;
    const fetchSpy = jest.spyOn(global, 'fetch');
    const logErrorSpy = jest.spyOn(monitoringUtils, 'logError');
    const checkBotIdMock = checkBotId as jest.Mock;
    const headersMock = headers as jest.Mock;

    const query = 'query ($id: String!) { Dao_by_pk(id: $id) { id } }';

    const send = async (body: unknown, requestHeaders?: HeadersInit) =>
        proxyGraphqlUtils.request(
            new NextRequest('https://app.test/api/graphql', {
                method: 'POST',
                body: typeof body === 'string' ? body : JSON.stringify(body),
                headers: requestHeaders,
            }),
        );

    beforeEach(() => {
        process.env = {
            ...originalEnv,
            ARAGON_GRAPHQL_URL: 'https://graphql.test/v1/graphql',
            NEXT_SECRET_ARAGON_BACKEND_ACCESS_ID: 'token-id',
            NEXT_SECRET_ARAGON_BACKEND_ACCESS_SECRET: 'token-secret',
        };
        fetchSpy.mockResolvedValue(Response.json({ data: {} }));
        logErrorSpy.mockImplementation(jest.fn());
        checkBotIdMock.mockResolvedValue({ isBot: false });
        headersMock.mockResolvedValue(new Headers({ 'x-is-human': 'yes' }));
    });

    afterEach(() => {
        fetchSpy.mockReset();
        logErrorSpy.mockReset();
        checkBotIdMock.mockReset();
        headersMock.mockReset();
        process.env = originalEnv;
    });

    it('sends the query with the service token and nothing else of the browser but its address', async () => {
        const variables = { id: '1-0x1' };

        await send(
            { query, variables, extensions: {} },
            {
                cookie: 'session=1',
                authorization: 'Bearer user',
                'x-hasura-admin-secret': 'guess',
                'x-vercel-forwarded-for': '203.0.113.7',
            },
        );

        const [url, options] = fetchSpy.mock.calls[0];
        expect(url).toEqual('https://graphql.test/v1/graphql');
        expect(options?.headers).toEqual({
            'Content-Type': 'application/json',
            'CF-Access-Client-Id': 'token-id',
            'CF-Access-Client-Secret': 'token-secret',
            'x-vercel-forwarded-for': '203.0.113.7',
        });
        expect(JSON.parse(options?.body as string)).toEqual({
            query,
            variables,
        });
        expect(options?.redirect).toEqual('error');
    });

    it('returns the status and body of the gateway without the session cookie of Cloudflare', async () => {
        fetchSpy.mockResolvedValue(
            Response.json(
                { errors: [{ message: 'Too many requests' }] },
                {
                    status: 429,
                    headers: {
                        'retry-after': '30',
                        'set-cookie': 'CF_Authorization=jwt',
                        'cf-ray': '1',
                    },
                },
            ),
        );

        const result = await send({ query });

        expect(result.status).toEqual(429);
        expect(Object.fromEntries(result.headers)).toEqual({
            'content-type': 'application/json',
            'retry-after': '30',
        });
        expect(await result.json()).toEqual({
            errors: [{ message: 'Too many requests' }],
        });
    });

    it.each(['not json', 'null', {}, { query: 1 }, [{ query }]])(
        'refuses the body %j',
        async (body) => {
            const result = await send(body);

            expect(result.status).toEqual(400);
            expect(fetchSpy).not.toHaveBeenCalled();
        },
    );

    it('refuses clients that never ran the page', async () => {
        checkBotIdMock.mockResolvedValue({ isBot: true });
        headersMock.mockResolvedValue(new Headers());

        expect((await send({ query })).status).toEqual(403);
        expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('lets a browser that fails the bot check read, but not run mutations', async () => {
        checkBotIdMock.mockResolvedValue({ isBot: true });

        expect((await send({ query })).status).toEqual(200);
        const mutation = '{"query":"\\u006dutation { simulate { url } }"}';
        expect((await send(mutation)).status).toEqual(403);
        expect(fetchSpy).toHaveBeenCalledTimes(1);
    });

    it('lets a human run mutations', async () => {
        const result = await send({ query: 'mutation { simulate { url } }' });

        expect(result.status).toEqual(200);
    });

    it.each([
        'ARAGON_GRAPHQL_URL',
        'NEXT_SECRET_ARAGON_BACKEND_ACCESS_ID',
        'NEXT_SECRET_ARAGON_BACKEND_ACCESS_SECRET',
    ])('answers 503 without %s', async (name) => {
        delete process.env[name];

        expect((await send({ query })).status).toEqual(503);
        expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('answers 502 and logs when the gateway cannot be reached', async () => {
        const error = new Error('unexpected redirect');
        fetchSpy.mockRejectedValue(error);

        expect((await send({ query })).status).toEqual(502);
        expect(logErrorSpy).toHaveBeenCalledWith(error, {
            context: { module: 'proxyGraphqlUtils' },
        });
    });
});
