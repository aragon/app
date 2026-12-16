import 'server-only';
import { type NextRequest, NextResponse } from 'next/server';
import { addressOrHashPattern } from '@/shared/utils/plausibleAnalyticsUtils';
import { requestUtils } from '@/shared/utils/requestUtils';

/**
 * Handler of `POST /api/analytics`, the endpoint of the Plausible tracker: forwards the event to Plausible through our
 * own domain, so ad blockers that filter plausible.io keep the events. The page URL (`u`) and the referrer (`r`) of the
 * event are cut to origin and path, with addresses and hashes masked in the path of an account page; the URL keeps
 * the attribution parameters Plausible reads. Forwarded headers: the content type, the client IP and the browser headers Plausible's bot filter
 * reads (https://plausible.io/docs/proxy/introduction), never the cookies, the authorization or the Referer, which
 * holds the full page URL. Plausible's status, body and `x-plausible-dropped` header are answered.
 */
class ProxyPlausibleUtils {
    private readonly eventUrl = 'https://plausible.io/api/event';

    // An event of the tracker is well under 4 KiB.
    private readonly maxBodySize = 64 * 1024;

    // Time Plausible may take to answer, in milliseconds.
    private readonly timeout = 5000;

    private readonly forwardedHeaders = new Set([
        'content-type',
        'user-agent',
        'accept',
        'accept-language',
        'origin',
        'pragma',
        'cache-control',
    ]);

    private readonly forwardedHeaderPrefixes = ['sec-ch-ua', 'sec-fetch-'];

    // Set by Plausible on an event its bot filter dropped, which it still answers with 202.
    private readonly droppedHeader = 'x-plausible-dropped';

    // Query parameters Plausible reads for the source of a visit (https://plausible.io/docs/top-referrers).
    private readonly attributionParams = new Set([
        'ref',
        'source',
        'utm_source',
        'utm_medium',
        'utm_campaign',
        'utm_content',
        'utm_term',
    ]);

    // Pages of a workspace account (a Safe or a DAO), whose path holds its address.
    private readonly maskedPathPrefix = '/account/';

    private readonly addressOrHashGlobalPattern = new RegExp(
        addressOrHashPattern.source,
        `${addressOrHashPattern.flags}g`,
    );

    request = async (request: NextRequest): Promise<NextResponse> => {
        const text = await requestUtils.readText(request, this.maxBodySize);

        if (text == null) {
            return new NextResponse(null, { status: 413 });
        }

        const body = this.normalizeBody(text);

        if (body == null) {
            return new NextResponse(null, { status: 400 });
        }

        try {
            const response = await fetch(this.eventUrl, {
                method: 'POST',
                headers: this.buildHeaders(request),
                body,
                cache: 'no-store',
                signal: AbortSignal.timeout(this.timeout),
            });
            const responseBody = await response.arrayBuffer();
            const dropped = response.headers.get(this.droppedHeader);

            return new NextResponse(
                responseBody.byteLength > 0 ? responseBody : null,
                {
                    status: response.status,
                    headers:
                        dropped == null
                            ? undefined
                            : { [this.droppedHeader]: dropped },
                },
            );
        } catch {
            return new NextResponse(null, { status: 502 });
        }
    };

    // The body with its URL and referrer normalized, undefined when it is not a JSON object.
    private normalizeBody = (text: string): string | undefined => {
        let body: unknown;

        try {
            body = JSON.parse(text);
        } catch {
            return undefined;
        }

        if (body == null || typeof body !== 'object' || Array.isArray(body)) {
            return undefined;
        }

        const { u, r } = body as Record<string, unknown>;

        return JSON.stringify({
            ...body,
            ...(typeof u === 'string' && { u: this.normalizeUrl(u, true) }),
            ...(typeof r === 'string' && { r: this.normalizeUrl(r, false) }),
        });
    };

    // Origin and path, plus the attribution parameters when asked; null when the value is not a URL with a host.
    // Addresses and hashes are masked in the path of an account page only: DAO pages keep theirs, as Plausible
    // reports pages per DAO.
    private normalizeUrl = (
        value: string,
        keepAttribution: boolean,
    ): string | null => {
        const url = URL.parse(value);

        if (!url?.host) {
            return null;
        }

        const path = url.pathname.startsWith(this.maskedPathPrefix)
            ? url.pathname.replace(this.addressOrHashGlobalPattern, '0x_')
            : url.pathname;
        const query = new URLSearchParams(
            keepAttribution
                ? [...url.searchParams].filter(
                      ([key, param]) =>
                          this.attributionParams.has(key) &&
                          !addressOrHashPattern.test(param),
                  )
                : [],
        ).toString();

        return `${url.protocol}//${url.host}${path}${query ? `?${query}` : ''}`;
    };

    private buildHeaders = (request: NextRequest): Headers => {
        const headers = new Headers();

        for (const [name, value] of request.headers) {
            if (
                this.forwardedHeaders.has(name) ||
                this.forwardedHeaderPrefixes.some((prefix) =>
                    name.startsWith(prefix),
                )
            ) {
                headers.set(name, value);
            }
        }

        // The client IP, from which Plausible derives the visitor; the platform sets it first in the list.
        const clientIp = request.headers
            .get('x-forwarded-for')
            ?.split(',')[0]
            ?.trim();

        if (clientIp) {
            headers.set('x-forwarded-for', clientIp);
        }

        return headers;
    };
}

export const proxyPlausibleUtils = new ProxyPlausibleUtils();
