import { type NextRequest, NextResponse } from 'next/server';
import { botIdUtils } from '@/shared/utils/botIdUtils';
import { monitoringUtils } from '@/shared/utils/monitoringUtils';

interface IGraphqlBody {
    /**
     * Text of the query or mutation.
     */
    query: string;
    /**
     * Values of its variables.
     */
    variables?: unknown;
    /**
     * Which operation to run, when the text has several.
     */
    operationName?: unknown;
}

/**
 * Relays GraphQL requests of the browser to the gateway of the Aragon backend. The gateway sits behind Cloudflare
 * Access, which lets only the service token of this server through, so the token must never reach the browser.
 */
export class ProxyGraphqlUtils {
    // The gateway gives its own sources 15 seconds.
    private readonly timeoutMs = 20_000;

    // The only response headers passed on: Cloudflare answers a service token with a session cookie, which would let
    // a browser in as this server.
    private readonly responseHeaders = ['content-type', 'retry-after'];

    request = async (request: NextRequest): Promise<NextResponse> => {
        const verdict = await botIdUtils.check('graphql', {
            onError: 'allow',
            onFailedChallenge: 'allow',
        });

        if (verdict === 'rejected') {
            return this.errorResponse('Access denied', 403);
        }

        const body = await this.readBody(request);

        if (body == null) {
            return this.errorResponse('Invalid GraphQL request', 400);
        }

        // Mutations spend paid services or store something. The keyword cannot be written any other way in GraphQL; a
        // query that has it as a name is refused too, only for requests that already failed the check.
        if (verdict === 'allowed-automated' && /mutation/.test(body.query)) {
            return this.errorResponse('Access denied', 403);
        }

        const url = process.env.ARAGON_GRAPHQL_URL;
        const accessId = process.env.NEXT_SECRET_ARAGON_BACKEND_ACCESS_ID;
        const accessSecret =
            process.env.NEXT_SECRET_ARAGON_BACKEND_ACCESS_SECRET;

        if (!url || !accessId || !accessSecret) {
            return this.errorResponse(
                'The GraphQL backend is not configured',
                503,
            );
        }

        // Set by Vercel, never by the client: the gateway counts its limit per user on it.
        const clientIp = request.headers.get('x-vercel-forwarded-for');

        try {
            const result = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'CF-Access-Client-Id': accessId,
                    'CF-Access-Client-Secret': accessSecret,
                    ...(clientIp != null && {
                        'x-vercel-forwarded-for': clientIp,
                    }),
                },
                body: JSON.stringify(body),
                cache: 'no-store',
                // A redirect is Cloudflare's sign-in page: the token is wrong or has expired.
                redirect: 'error',
                signal: AbortSignal.timeout(this.timeoutMs),
            });

            const headers = new Headers();

            for (const name of this.responseHeaders) {
                const value = result.headers.get(name);

                if (value != null) {
                    headers.set(name, value);
                }
            }

            return new NextResponse(await result.text(), {
                status: result.status,
                headers,
            });
        } catch (error) {
            monitoringUtils.logError(error, {
                context: { module: 'proxyGraphqlUtils' },
            });

            return this.errorResponse(
                'Failed to connect to the GraphQL backend',
                502,
            );
        }
    };

    private readBody = async (
        request: NextRequest,
    ): Promise<IGraphqlBody | undefined> => {
        const body = (await request.json().catch(() => null)) as
            | Partial<IGraphqlBody>
            | null
            | undefined;

        if (typeof body?.query !== 'string') {
            return undefined;
        }

        const { query, variables, operationName } = body;

        return { query, variables, operationName };
    };

    // The shape GraphQL clients read errors from.
    private errorResponse = (message: string, status: number): NextResponse =>
        NextResponse.json({ errors: [{ message }] }, { status });
}

export const proxyGraphqlUtils = new ProxyGraphqlUtils();
