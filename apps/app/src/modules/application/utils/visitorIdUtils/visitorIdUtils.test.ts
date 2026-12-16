/**
 * @jest-environment node
 */
import { NextRequest, NextResponse } from 'next/server';
import { visitorIdUtils } from './visitorIdUtils';

describe('visitorId utils', () => {
    const originalEnv = process.env;
    const visitorId = '6f1c2b0e-3a4d-4e5f-8a9b-0c1d2e3f4a5b';

    const createRequest = (cookie?: string) =>
        new NextRequest('https://app.example.org/dashboard', {
            headers: cookie == null ? {} : { cookie },
        });

    beforeEach(() => {
        process.env = { ...originalEnv, NEXT_PUBLIC_ENV: 'occ' };
    });

    afterEach(() => {
        process.env = originalEnv;
    });

    it('returns the visitor id of the request and sets no cookie', () => {
        const response = NextResponse.next();

        const result = visitorIdUtils.ensure(
            createRequest(`__Host-app_vid=${visitorId}`),
            response,
        );

        expect(result).toBe(visitorId);
        expect(response.headers.get('set-cookie')).toBeNull();
    });

    it.each([
        ['missing', undefined],
        ['malformed', '__Host-app_vid=not-a-uuid'],
        ['set without the prefix', `app_vid=${visitorId}`],
    ])('sets a new visitor id when the cookie is %s', (_label, cookie) => {
        const response = NextResponse.next();

        const result = visitorIdUtils.ensure(createRequest(cookie), response);

        expect(result).toMatch(/^[0-9a-f-]{36}$/);
        expect(result).not.toBe(visitorId);
        expect(response.cookies.get('__Host-app_vid')).toEqual(
            expect.objectContaining({
                value: result,
                httpOnly: true,
                secure: true,
                sameSite: 'none',
                partitioned: true,
                path: '/',
                maxAge: 400 * 24 * 60 * 60,
            }),
        );
    });

    it('sets a lax cookie without the prefix that is not secure in local development', () => {
        process.env = { ...originalEnv, NEXT_PUBLIC_ENV: 'local' };
        const response = NextResponse.next();

        visitorIdUtils.ensure(createRequest(), response);

        expect(visitorIdUtils.getCookieName()).toBe('app_vid');
        expect(response.cookies.get('app_vid')).toEqual(
            expect.objectContaining({ secure: false, sameSite: 'lax' }),
        );
        expect(response.headers.get('set-cookie')).not.toMatch(/Partitioned/);
    });
});
