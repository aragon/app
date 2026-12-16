import type { NextRequest, NextResponse } from 'next/server';

/**
 * Lower-case UUID, the form of `crypto.randomUUID()`: visitor and event IDs.
 */
export const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

class VisitorIdUtils {
    // The longest lifetime browsers accept (Chrome caps cookies at 400 days).
    private readonly maxAge = 400 * 24 * 60 * 60;

    /**
     * Whether the cookie is Secure: everywhere but local development, which runs on plain http.
     */
    isSecure = (): boolean => process.env.NEXT_PUBLIC_ENV !== 'local';

    /**
     * Name of the cookie holding the persistent visitor ID of the events store (`/api/activity`). A Secure cookie
     * takes the `__Host-` prefix, so no sibling `*.aragon.org` host can set or fix it.
     */
    getCookieName = (): string =>
        this.isSecure() ? '__Host-app_vid' : 'app_vid';

    /**
     * Returns the visitor ID of the request, setting a new one on the response when the request has none or a
     * malformed one. The cookie is set by the server and is HttpOnly: Safari deletes script-set storage after 7 days
     * without a visit, not cookies set by a response header of the site itself. The Secure cookie is `SameSite=None`
     * and `Partitioned` (CHIPS), as the CSP lets other sites embed the app (`frame-ancestors`): inside an embedding site
     * the visitor keeps one ID per embedding site, and a page of another site cannot send the first-party cookie.
     * @param request - Incoming request.
     * @param response - Response to set the cookie on.
     * @returns The visitor ID.
     */
    ensure = (request: NextRequest, response: NextResponse): string => {
        const cookieName = this.getCookieName();
        const current = request.cookies.get(cookieName)?.value;

        if (current != null && uuidPattern.test(current)) {
            return current;
        }

        const visitorId = crypto.randomUUID();
        const isSecure = this.isSecure();
        response.cookies.set(cookieName, visitorId, {
            httpOnly: true,
            secure: isSecure,
            sameSite: isSecure ? 'none' : 'lax',
            partitioned: isSecure,
            path: '/',
            maxAge: this.maxAge,
        });

        return visitorId;
    };
}

export const visitorIdUtils = new VisitorIdUtils();
