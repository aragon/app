import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { init, track } from '@plausible-analytics/tracker';
import { generateResponse } from '@/shared/testUtils';
import {
    analyticsStoreEvents,
    analyticsUtils,
    type IAnalyticsActivityBody,
} from './analyticsUtils';

jest.mock('@plausible-analytics/tracker', () => ({
    init: jest.fn(),
    track: jest.fn(),
}));

describe('analytics utils', () => {
    const originalEnv = process.env;
    const fetchSpy = jest.spyOn(global, 'fetch');

    const address = '0xe8fd9fe445a037ee07fb98fdd4b146d939140de5';
    const safeTxHash = `0x${'ab'.repeat(32)}`;

    const setEnv = (env: Record<string, string | undefined>) => {
        process.env = { ...originalEnv, ...env };
    };

    const getSentBody = (): IAnalyticsActivityBody => {
        const [, options] = fetchSpy.mock.calls[0];

        return JSON.parse(options?.body as string) as IAnalyticsActivityBody;
    };

    beforeEach(() => {
        fetchSpy.mockResolvedValue(generateResponse());
    });

    afterEach(() => {
        process.env = originalEnv;
        Object.assign(analyticsUtils, {
            track: null,
            lastSentAt: undefined,
            heldBodies: undefined,
        });
        analyticsUtils.setContext({
            walletAddress: undefined,
            walletChainId: undefined,
            workspaceId: undefined,
            selectedAccount: undefined,
        });
        jest.mocked(init).mockReset();
        jest.mocked(track).mockReset();
        fetchSpy.mockReset();
        window.history.replaceState(null, '', '/');
    });

    describe('init', () => {
        it('initialises the tracker with the configured domain', async () => {
            setEnv({ NEXT_PUBLIC_PLAUSIBLE_DOMAIN: 'app.aragon.org' });

            await analyticsUtils.init();

            expect(init).toHaveBeenCalledWith({
                domain: 'app.aragon.org',
                endpoint: '/api/analytics',
            });
        });

        it('does not initialise the tracker when no domain is configured', async () => {
            setEnv({ NEXT_PUBLIC_PLAUSIBLE_DOMAIN: undefined });

            await analyticsUtils.init();

            expect(init).not.toHaveBeenCalled();
        });

        it('does not initialise the tracker when the domain is empty', async () => {
            setEnv({ NEXT_PUBLIC_PLAUSIBLE_DOMAIN: '' });

            await analyticsUtils.init();

            expect(init).not.toHaveBeenCalled();
        });
    });

    describe('trackEvent', () => {
        it('forwards the event name and props to Plausible once initialised, never the private props or the context', async () => {
            setEnv({ NEXT_PUBLIC_PLAUSIBLE_DOMAIN: 'app.aragon.org' });
            await analyticsUtils.init();
            analyticsUtils.setContext({
                walletAddress: address,
                workspaceId: 'ws-1',
            });

            analyticsUtils.trackEvent(
                'test_event',
                { network: 'ethereum-mainnet' },
                { targetAddress: address, safeTxHash },
            );

            expect(track).toHaveBeenCalledTimes(1);
            expect(track).toHaveBeenCalledWith('test_event', {
                props: { network: 'ethereum-mainnet' },
            });
        });

        it('sends undefined props to Plausible when no props are given', async () => {
            setEnv({ NEXT_PUBLIC_PLAUSIBLE_DOMAIN: 'app.aragon.org' });
            await analyticsUtils.init();

            analyticsUtils.trackEvent('test_event');

            expect(track).toHaveBeenCalledWith('test_event', {
                props: undefined,
            });
        });

        it('does not call Plausible before init (e.g. domain not configured)', () => {
            analyticsUtils.trackEvent('test_event');

            expect(track).not.toHaveBeenCalled();
        });

        it('posts the event with private props and context to the events store when enabled', () => {
            setEnv({
                NEXT_PUBLIC_ANALYTICS_EVENTS_ENABLED: 'true',
                version: '1.49.0',
            });
            window.history.replaceState(null, '', '/dashboard?ws=ws-1');
            analyticsUtils.setContext({
                walletAddress: address,
                walletChainId: 1,
                workspaceId: 'ws-1',
                selectedAccount: `ethereum-mainnet-${address}`,
            });

            analyticsUtils.trackEvent(
                'test_event',
                { network: 'ethereum-mainnet' },
                { targetAddress: address, safeTxHash },
            );

            expect(fetchSpy).toHaveBeenCalledWith(
                '/api/activity',
                expect.objectContaining({ method: 'POST', keepalive: true }),
            );
            expect(getSentBody()).toEqual({
                eventId: expect.any(String),
                event: 'test_event',
                props: { network: 'ethereum-mainnet' },
                privateProps: { targetAddress: address, safeTxHash },
                clientTime: expect.any(String),
                appVersion: '1.49.0',
                context: {
                    walletAddress: address,
                    walletChainId: 1,
                    workspaceId: 'ws-1',
                    selectedAccount: `ethereum-mainnet-${address}`,
                    path: '/dashboard?ws=ws-1',
                    referrer: '',
                },
            });
        });

        it('posts to the events store when Plausible is not configured', async () => {
            setEnv({
                NEXT_PUBLIC_PLAUSIBLE_DOMAIN: undefined,
                NEXT_PUBLIC_ANALYTICS_EVENTS_ENABLED: 'true',
            });
            await analyticsUtils.init();

            analyticsUtils.trackEvent('test_event');

            expect(track).not.toHaveBeenCalled();
            expect(fetchSpy).toHaveBeenCalledTimes(1);
        });

        it('does not post to the events store when it is not enabled', async () => {
            setEnv({ NEXT_PUBLIC_PLAUSIBLE_DOMAIN: 'app.aragon.org' });
            await analyticsUtils.init();

            analyticsUtils.trackEvent('test_event');

            expect(track).toHaveBeenCalledTimes(1);
            expect(fetchSpy).not.toHaveBeenCalled();
        });

        it('never throws when the events store request fails', async () => {
            setEnv({ NEXT_PUBLIC_ANALYTICS_EVENTS_ENABLED: 'true' });
            fetchSpy.mockRejectedValue(new Error('offline'));

            expect(() => analyticsUtils.trackEvent('test_event')).not.toThrow();
            await Promise.resolve();
            expect(fetchSpy).toHaveBeenCalledTimes(1);
        });

        it('gives every event its own id', () => {
            setEnv({ NEXT_PUBLIC_ANALYTICS_EVENTS_ENABLED: 'true' });

            analyticsUtils.trackEvent('test_event');
            analyticsUtils.trackEvent('test_event');

            const [first, second] = fetchSpy.mock.calls.map(
                ([, options]) =>
                    (
                        JSON.parse(
                            options?.body as string,
                        ) as IAnalyticsActivityBody
                    ).eventId,
            );
            expect(first).toMatch(/^[0-9a-f-]{36}$/);
            expect(second).not.toBe(first);
        });
    });

    describe('trackStoreEvent', () => {
        it.each(analyticsStoreEvents)(
            'sends %s to the events store only',
            async (event) => {
                setEnv({
                    NEXT_PUBLIC_PLAUSIBLE_DOMAIN: 'app.aragon.org',
                    NEXT_PUBLIC_ANALYTICS_EVENTS_ENABLED: 'true',
                });
                await analyticsUtils.init();

                analyticsUtils.trackStoreEvent(event);

                expect(track).not.toHaveBeenCalled();
                expect(getSentBody().event).toBe(event);
            },
        );
    });

    describe('trackResume', () => {
        const nowSpy = jest.spyOn(Date, 'now');
        const minute = 60 * 1000;

        beforeEach(() => {
            setEnv({ NEXT_PUBLIC_ANALYTICS_EVENTS_ENABLED: 'true' });
            nowSpy.mockReturnValue(0);
        });

        afterEach(() => {
            nowSpy.mockRestore();
        });

        it('sends app_resume when the last event is more than 30 minutes old', () => {
            analyticsUtils.trackStoreEvent('page_view');
            nowSpy.mockReturnValue(31 * minute);

            analyticsUtils.trackResume();

            expect(fetchSpy).toHaveBeenCalledTimes(2);
            const [, options] = fetchSpy.mock.calls[1];
            expect(
                (JSON.parse(options?.body as string) as IAnalyticsActivityBody)
                    .event,
            ).toBe('app_resume');
        });

        it('sends nothing within 30 minutes of the last event', () => {
            analyticsUtils.trackStoreEvent('page_view');
            nowSpy.mockReturnValue(29 * minute);

            analyticsUtils.trackResume();

            expect(fetchSpy).toHaveBeenCalledTimes(1);
        });

        it('sends nothing before any event was sent', () => {
            analyticsUtils.trackResume();

            expect(fetchSpy).not.toHaveBeenCalled();
        });
    });

    describe('events store switch', () => {
        // biome-ignore lint/correctness/noGlobalDirnameFilename: Jest runs tests as CommonJS, where `import.meta` does not parse.
        const configDir = join(__dirname, '../../../../config');

        it('is set in the occ environment only', () => {
            const settingFiles = readdirSync(configDir)
                .filter((name) => name.startsWith('.env.'))
                .filter((name) =>
                    /^\s*NEXT_PUBLIC_ANALYTICS_EVENTS_ENABLED\s*=/m.test(
                        readFileSync(join(configDir, name), 'utf8'),
                    ),
                );

            expect(settingFiles).toEqual(['.env.occ']);
        });
    });

    describe('holdStoreEvents', () => {
        it('posts a held event on release with the context of the release', () => {
            const eventId = '00000000-0000-4000-8000-000000000001';
            jest.useFakeTimers({ now: new Date('2026-12-08T10:00:00.000Z') });
            const randomUUIDSpy = jest
                .spyOn(crypto, 'randomUUID')
                .mockReturnValueOnce(eventId);
            setEnv({ NEXT_PUBLIC_ANALYTICS_EVENTS_ENABLED: 'true' });
            window.history.replaceState(null, '', '/overview');
            analyticsUtils.setContext({ walletAddress: address });
            analyticsUtils.holdStoreEvents();

            analyticsUtils.trackStoreEvent('page_view');
            const sentBefore = fetchSpy.mock.calls.length;
            jest.setSystemTime(new Date('2026-12-08T10:00:05.000Z'));
            window.history.replaceState(null, '', '/settings');
            analyticsUtils.setContext({ workspaceId: 'ws-1' });
            analyticsUtils.releaseStoreEvents();
            jest.useRealTimers();
            randomUUIDSpy.mockRestore();

            expect(sentBefore).toBe(0);
            expect(getSentBody()).toEqual(
                expect.objectContaining({
                    eventId,
                    event: 'page_view',
                    clientTime: '2026-12-08T10:00:00.000Z',
                    context: {
                        walletAddress: address,
                        workspaceId: 'ws-1',
                        path: '/overview',
                        referrer: '',
                    },
                }),
            );
        });
    });

    describe('setContext', () => {
        it('merges the given values into the context', () => {
            setEnv({ NEXT_PUBLIC_ANALYTICS_EVENTS_ENABLED: 'true' });
            analyticsUtils.setContext({ walletAddress: address });
            analyticsUtils.setContext({ workspaceId: 'ws-1' });

            analyticsUtils.trackStoreEvent('page_view');

            expect(getSentBody().context).toEqual(
                expect.objectContaining({
                    walletAddress: address,
                    workspaceId: 'ws-1',
                }),
            );
        });
    });
});
