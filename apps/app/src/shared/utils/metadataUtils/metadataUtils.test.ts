import { metadataUtils } from './metadataUtils';

describe('metadata utils', () => {
    const originalAppUrl = process.env.NEXT_PUBLIC_APP_URL;

    afterEach(() => {
        if (originalAppUrl == null) {
            delete process.env.NEXT_PUBLIC_APP_URL;
        } else {
            process.env.NEXT_PUBLIC_APP_URL = originalAppUrl;
        }
    });

    const loadMetadataUtils = (appUrl?: string) => {
        if (appUrl == null) {
            delete process.env.NEXT_PUBLIC_APP_URL;
        } else {
            process.env.NEXT_PUBLIC_APP_URL = appUrl;
        }

        let loaded: typeof metadataUtils | undefined;
        jest.isolateModules(() => {
            loaded =
                jest.requireActual<typeof import('./metadataUtils')>(
                    './metadataUtils',
                ).metadataUtils;
        });

        return loaded!;
    };

    it('resolves relative default metadata urls against the canonical app origin', () => {
        const result = loadMetadataUtils().getDefaultMetadata();

        expect(result.metadataBase).toEqual(new URL('https://app.aragon.org'));
        // Resolved by Next against the path of each page, so a shared link is not reported as the home page.
        expect(result.openGraph?.url).toBe('./');
    });

    it('follows the app url of the environment', () => {
        const result = loadMetadataUtils(
            'https://new.app.aragon.org',
        ).getDefaultMetadata();

        expect(result.metadataBase).toEqual(
            new URL('https://new.app.aragon.org'),
        );
        expect(result.authors).toEqual([
            { name: 'Aragon', url: 'https://new.app.aragon.org' },
        ]);
    });

    it('builds metadata with expected structure', () => {
        const title = 'title';
        const description = 'description';
        const image = 'https://image.png';
        const type = 'article';

        const result = metadataUtils.buildMetadata({
            title,
            description,
            image,
            type,
        });

        expect(result).toEqual({
            title,
            description,
            openGraph: {
                title,
                description,
                siteName: 'Aragon',
                images: [image],
                type,
                locale: 'en_US',
                url: './',
            },
            twitter: {
                card: 'summary',
                site: '@aragonproject',
                title,
                description,
                images: [image],
            },
        });
    });

    it.each([undefined, ''])(
        'falls back to the large default share image when the page image is %p',
        (image) => {
            const result = metadataUtils.buildMetadata({
                title: 'title',
                description: 'description',
                image,
            });

            expect(result.openGraph?.images).toEqual([
                {
                    url: '/og-share-large.png',
                    width: 1200,
                    height: 630,
                    alt: 'Aragon Logo',
                },
            ]);
            expect(result.twitter).toEqual(
                expect.objectContaining({
                    card: 'summary_large_image',
                    images: ['/og-share-large.png'],
                }),
            );
        },
    );

    it('keeps the page url and locale the root layout sets, which Next does not merge into a page card', () => {
        const result = metadataUtils.buildMetadata({
            title: 'title',
            description: 'description',
        });

        expect(result.openGraph).toEqual(
            expect.objectContaining({ url: './', locale: 'en_US' }),
        );
    });
});
