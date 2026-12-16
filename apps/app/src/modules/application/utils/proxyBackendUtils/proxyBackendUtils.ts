import { type NextRequest, NextResponse } from 'next/server';
import { botIdUtils } from '@/shared/utils/botIdUtils';
import { responseUtils } from '@/shared/utils/responseUtils';

export class ProxyBackendUtils {
    private proxyUrl = '/api/backend';

    request = async (request: NextRequest) => {
        // Writes (simulations, dispatches) spend paid upstream services, reads are public on the backend anyway.
        const isPost = request.method.toUpperCase() === 'POST';

        if (
            isPost &&
            (await botIdUtils.shouldReject('backend', { onError: 'allow' }))
        ) {
            return NextResponse.json(
                { error: 'Access denied' },
                { status: 403 },
            );
        }

        const url = this.buildBackendUrl(request);
        const requestOptions = await this.buildRequestOptions(request);

        const result = await fetch(url, requestOptions);

        // Forward no-content responses as-is without a body
        if (
            result.status === 204 ||
            result.status === 205 ||
            result.status === 304
        ) {
            return new NextResponse(null, {
                status: result.status,
                headers: result.headers,
            });
        }

        const contentType = result.headers.get('content-type') ?? '';

        // JSON responses
        if (contentType.includes('application/json')) {
            const parsedResult =
                await responseUtils.safeJsonParseForResponse(result);
            if (parsedResult == null) {
                return new NextResponse(null, {
                    status: result.status,
                    headers: result.headers,
                });
            }
            return NextResponse.json(parsedResult, {
                status: result.status,
                headers: result.headers,
            });
        }

        // Non-JSON responses: stream back as text
        const bodyText = await result.text().catch(() => '');
        return new NextResponse(bodyText, {
            status: result.status,
            headers: result.headers,
        });
    };

    private buildBackendUrl = (request: NextRequest): string => {
        const [, relativeUrl] = request.nextUrl.href.split(this.proxyUrl);
        const url = `${process.env.ARAGON_BACKEND_URL!}${relativeUrl}`;

        return url;
    };

    // Headers that must not be forwarded to the upstream server as per RFC 7230.
    private readonly hopByHopHeaders = [
        'connection',
        'keep-alive',
        'proxy-authenticate',
        'proxy-authorization',
        'te',
        'trailer',
        'trailers',
        'transfer-encoding',
        'upgrade',
        'host',
        // Body is re-read as text so Node recomputes length; strip the
        // original to prevent a stale value confusing undici.
        'content-length',
    ];

    private buildRequestOptions = async (
        request: NextRequest,
    ): Promise<RequestInit> => {
        const { method, headers } = request;
        const body =
            method.toUpperCase() === 'POST' ? await request.text() : undefined;

        // Keep the client IP headers Vercel sets (`x-vercel-forwarded-for`, `x-forwarded-for`): the backend
        // counts per-IP limits on them, e.g. new Safe registrations from /v2/workspaces/track. It reads
        // `x-vercel-forwarded-for` first and falls back to the left-most `x-forwarded-for` entry; without
        // either, every user shares a single limit.
        const processedHeaders = new Headers(headers);

        for (const header of this.hopByHopHeaders) {
            processedHeaders.delete(header);
        }

        if (process.env.NEXT_SECRET_ARAGON_BACKEND_API_KEY) {
            processedHeaders.set(
                'X-API-Key',
                process.env.NEXT_SECRET_ARAGON_BACKEND_API_KEY,
            );
        }

        return { method, body, headers: processedHeaders };
    };
}

export const proxyBackendUtils = new ProxyBackendUtils();
