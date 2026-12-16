/**
 * @jest-environment node
 */
import { NextRequest } from 'next/server';
import { proxyPlausibleUtils } from './proxyPlausibleUtils';

describe('proxyPlausible utils', () => {
    const fetchSpy = jest.spyOn(global, 'fetch');
    const body = '{"n":"pageview","u":"https://app.aragon.org/","d":"app"}';

    const createRequest = (
        headers: Record<string, string> = {},
        requestBody = body,
    ) =>
        new NextRequest('https://app.aragon.org/api/analytics', {
            method: 'POST',
            body: requestBody,
            headers: {
                'content-type': 'text/plain',
                'user-agent': 'Mozilla/5.0',
                'x-forwarded-for': '203.0.113.7, 10.0.0.1',
                cookie: '__Host-app_vid=6f1c2b0e; wagmi.store=0xabc',
                authorization: 'Bearer token',
                referer: 'https://app.aragon.org/dashboard',
                ...headers,
            },
        });

    // The event Plausible receives for an event with the given URL and referrer.
    const forwardEvent = async (event: Record<string, unknown>) => {
        await proxyPlausibleUtils.request(
            createRequest({}, JSON.stringify({ n: 'pageview', ...event })),
        );

        return JSON.parse(fetchSpy.mock.calls[0][1]?.body as string) as Record<
            string,
            unknown
        >;
    };

    beforeEach(() => {
        fetchSpy.mockResolvedValue(new Response('ok', { status: 202 }));
    });

    afterEach(() => {
        fetchSpy.mockReset();
    });

    it('forwards the event with the client IP and the browser headers Plausible reads only', async () => {
        await proxyPlausibleUtils.request(
            createRequest({
                accept: '*/*',
                'accept-language': 'en-GB',
                origin: 'https://app.aragon.org',
                pragma: 'no-cache',
                'cache-control': 'no-cache',
                'sec-ch-ua': '"Chromium";v="142"',
                'sec-ch-ua-platform': '"macOS"',
                'sec-fetch-mode': 'cors',
                'sec-fetch-site': 'same-origin',
                'x-vercel-id': 'fra1::abc',
            }),
        );

        const [url, init] = fetchSpy.mock.calls[0];
        const headers = new Headers(init?.headers);

        expect(url).toBe('https://plausible.io/api/event');
        expect(init?.method).toBe('POST');
        expect(init?.body).toBe(body);
        expect(Object.fromEntries(headers)).toEqual({
            'content-type': 'text/plain',
            'user-agent': 'Mozilla/5.0',
            'x-forwarded-for': '203.0.113.7',
            accept: '*/*',
            'accept-language': 'en-GB',
            origin: 'https://app.aragon.org',
            pragma: 'no-cache',
            'cache-control': 'no-cache',
            'sec-ch-ua': '"Chromium";v="142"',
            'sec-ch-ua-platform': '"macOS"',
            'sec-fetch-mode': 'cors',
            'sec-fetch-site': 'same-origin',
        });
    });

    it('gives up on Plausible after 5 seconds', async () => {
        const timeoutSpy = jest.spyOn(AbortSignal, 'timeout');

        await proxyPlausibleUtils.request(createRequest());

        expect(timeoutSpy).toHaveBeenCalledWith(5000);
        expect(fetchSpy.mock.calls[0][1]?.signal).toBe(
            timeoutSpy.mock.results[0].value,
        );
        timeoutSpy.mockRestore();
    });

    it('keeps the address in the path of a DAO page', async () => {
        const url = `https://app.aragon.org/dao/ethereum-mainnet/0x${'a'.repeat(40)}/dashboard`;

        const event = await forwardEvent({ u: `${url}?tab=1` });

        expect(event.u).toBe(url);
    });

    it('masks addresses and hashes in the path of an account page and drops the query and fragment of the URL', async () => {
        const address = '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5';
        const safeTxHash = `0x${'ab'.repeat(32)}`;

        const event = await forwardEvent({
            u: `https://app.aragon.org/account/ethereum-mainnet/${address}/transactions?safetx=${safeTxHash}&ws=1&scope=ethereum-mainnet-${address}#top`,
            d: 'app.aragon.org',
            p: { flow: 'sign' },
        });

        expect(event).toEqual({
            n: 'pageview',
            u: 'https://app.aragon.org/account/ethereum-mainnet/0x_/transactions',
            d: 'app.aragon.org',
            p: { flow: 'sign' },
        });
    });

    it('keeps the attribution parameters of the URL without an address or hash', async () => {
        const event = await forwardEvent({
            u: `https://app.aragon.org/?utm_source=x&ref=0x${'a'.repeat(40)}&utm_campaign=launch&page=2`,
        });

        expect(event.u).toBe(
            'https://app.aragon.org/?utm_source=x&utm_campaign=launch',
        );
    });

    it.each([
        [
            'origin and path, masked',
            `https://new.app.aragon.org/account/ethereum-mainnet/0x${'a'.repeat(40)}/transactions?safetx=0x1#a`,
            'https://new.app.aragon.org/account/ethereum-mainnet/0x_/transactions',
        ],
        ['null when it is not a URL', 'not a url', null],
    ])('sends the referrer as %s', async (_label, referrer, expected) => {
        const event = await forwardEvent({ r: referrer });

        expect(event.r).toBe(expected);
    });

    it.each([
        ['not JSON', '{'],
        ['not an object', '[]'],
    ])(
        'answers 400 to a body that is %s without forwarding it',
        async (_label, requestBody) => {
            const response = await proxyPlausibleUtils.request(
                createRequest({}, requestBody),
            );

            expect(response.status).toBe(400);
            expect(fetchSpy).not.toHaveBeenCalled();
        },
    );

    it('answers the dropped header of Plausible', async () => {
        fetchSpy.mockResolvedValue(
            new Response('ok', {
                status: 202,
                headers: { 'x-plausible-dropped': '1' },
            }),
        );

        const response = await proxyPlausibleUtils.request(createRequest());

        expect(response.headers.get('x-plausible-dropped')).toBe('1');
    });

    it('forwards no client IP when the request has none', async () => {
        await proxyPlausibleUtils.request(
            createRequest({ 'x-forwarded-for': '' }),
        );

        const headers = new Headers(fetchSpy.mock.calls[0][1]?.headers);

        expect(headers.has('x-forwarded-for')).toBe(false);
    });

    it.each([
        [202, 'ok'],
        [400, 'invalid'],
        [429, 'too many requests'],
    ])(
        'answers the status %s and the body of Plausible',
        async (status, text) => {
            fetchSpy.mockResolvedValue(new Response(text, { status }));

            const response = await proxyPlausibleUtils.request(createRequest());

            expect(response.status).toBe(status);
            await expect(response.text()).resolves.toBe(text);
        },
    );

    it('answers a status without body when Plausible sends none', async () => {
        fetchSpy.mockResolvedValue(new Response(null, { status: 204 }));

        const response = await proxyPlausibleUtils.request(createRequest());

        expect(response.status).toBe(204);
    });

    it('answers 502 without throwing when Plausible cannot be reached', async () => {
        fetchSpy.mockRejectedValue(new TypeError('fetch failed'));

        const response = await proxyPlausibleUtils.request(createRequest());

        expect(response.status).toBe(502);
    });

    it('answers 413 to a body above the size limit without forwarding it', async () => {
        const request = new NextRequest(
            'https://app.aragon.org/api/analytics',
            { method: 'POST', body: 'a'.repeat(64 * 1024 + 1) },
        );

        const response = await proxyPlausibleUtils.request(request);

        expect(response.status).toBe(413);
        expect(fetchSpy).not.toHaveBeenCalled();
    });
});
