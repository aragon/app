import type { Metadata } from 'next';

export interface IBuildMetadataParams {
    /**
     * Title of the page.
     */
    title: string;
    /**
     * Description of the page. Falls back to the default description.
     */
    description?: string;
    /**
     * Open Graph site name.
     * @default Aragon
     */
    siteName?: string;
    /**
     * Optional image of the page, shown as a small square card. Falls back to the default share image.
     */
    image?: string;
    /**
     * Type of the page.
     * @default website
     */
    type?: 'website' | 'article';
}

class MetadataUtils {
    baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://app.aragon.org';

    /**
     * Description of the workspace product: the default of OCC (new.app.aragon.org) and the description of every
     * workspace card, wherever workspaces are on.
     */
    workspaceDescription =
        "See your balances, transactions, and what's waiting on your signature across your Safes and Aragon DAOs.";

    // OCC, the soft launch of the workspace product, describes that product rather than the DAO explorer.
    private isOcc = process.env.NEXT_PUBLIC_ENV === 'occ';

    private defaultTitle = this.isOcc
        ? 'Powered by Aragon'
        : 'Governed on Aragon';
    private defaultDescription = this.isOcc
        ? this.workspaceDescription
        : 'Explore the organizations using our modular governance stack to secure their onchain governance.';
    private defaultImage = '/og-share-large.png';
    private defaultSiteName = 'Aragon';

    private authors = [{ name: this.defaultSiteName, url: this.baseUrl }];

    // Next replaces `openGraph` and `twitter` as whole objects rather than merging them with the root layout's, so
    // every card repeats these. `./` resolves against the path of the page being rendered: an `og:url` of the app
    // root would tell scrapers that every shared link is the home page.
    private pageUrl = './';
    private locale = 'en_US';
    private twitterSite = '@aragonproject';
    private defaultImages = [
        {
            url: this.defaultImage,
            width: 1200,
            height: 630,
            alt: 'Aragon Logo',
        },
    ];

    getDefaultMetadata = (): Metadata => ({
        metadataBase: new URL(this.baseUrl),
        title: this.defaultTitle,
        description: this.defaultDescription,
        authors: this.authors,
        openGraph: {
            type: 'website',
            locale: this.locale,
            url: this.pageUrl,
            title: this.defaultTitle,
            description: this.defaultDescription,
            siteName: this.defaultSiteName,
            images: this.defaultImages,
        },
        twitter: {
            card: 'summary_large_image',
            site: this.twitterSite,
            title: this.defaultTitle,
            description: this.defaultDescription,
            images: [this.defaultImage],
        },
    });

    buildMetadata = (params: IBuildMetadataParams): Metadata => {
        const {
            title,
            description = this.defaultDescription,
            siteName = this.defaultSiteName,
            image,
            type = 'website',
        } = params;

        // A page image (a DAO avatar) is a square thumbnail: the small card. Without one the card falls back to the
        // large default share image rather than showing no image at all.
        const hasImage = image != null && image !== '';

        return {
            title,
            description,
            openGraph: {
                title,
                description,
                siteName,
                type,
                locale: this.locale,
                url: this.pageUrl,
                images: hasImage ? [image] : this.defaultImages,
            },
            twitter: {
                card: hasImage ? 'summary' : 'summary_large_image',
                site: this.twitterSite,
                title,
                description,
                images: [hasImage ? image : this.defaultImage],
            },
        };
    };
}

export const metadataUtils = new MetadataUtils();
