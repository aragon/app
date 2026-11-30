import {
    EXPLORE_SEARCH_API_TIMEOUT,
    EXPLORE_SEARCH_UI_TIMEOUT,
    ExplorePage,
} from '@e2e/helpers';
import {
    type BrowserContext,
    expect,
    type Response,
    test,
} from '@playwright/test';

const isSearchResponse = (res: Response) =>
    res.url().includes('/v2/daos') &&
    res.url().includes('search=aragon') &&
    res.ok();

const enableWorkspaces = async (context: BrowserContext, baseURL: string) => {
    await context.addCookies([
        {
            name: 'aragon.featureFlags.overrides',
            value: encodeURIComponent(JSON.stringify({ workspaces: true })),
            url: baseURL,
        },
    ]);
};

test.describe('Explore page', () => {
    let explore: ExplorePage;

    test.beforeEach(async ({ baseURL, context, page }) => {
        await enableWorkspaces(context, baseURL!);
        explore = await new ExplorePage(page).navigate();
    });

    test('renders hero, featured, and explore sections', async () => {
        await expect(explore.heroHeading()).toBeVisible();
        await expect(explore.featuredHeading()).toBeVisible();
        await expect(explore.exploreHeading()).toBeVisible();
        await expect(explore.ctaHeading()).toBeVisible();
    });

    test('shows filter controls and search', async () => {
        await expect(explore.filterAllDaos()).toBeVisible();
        await expect(explore.searchInput()).toBeVisible();
        await expect(explore.createDaoButton()).toBeVisible();
    });

    test('displays a non-empty DAO list from the API', async () => {
        await expect(explore.daoCards().first()).toBeVisible();
    });

    test('search filters the DAO list', async ({ page }) => {
        const cards = explore.daoCards();
        await expect(cards.first()).toBeVisible();
        const countBefore = await cards.count();

        // DaoList debounces search by 500ms — wait for the filtered API response.
        const searchResponse = page.waitForResponse(isSearchResponse, {
            timeout: EXPLORE_SEARCH_API_TIMEOUT,
        });
        await explore.searchInput().fill('aragon');
        await searchResponse;

        await expect(cards.first()).toBeVisible({
            timeout: EXPLORE_SEARCH_UI_TIMEOUT,
        });

        const countAfter = await cards.count();
        expect(countAfter).toBeGreaterThan(0);
        expect(countAfter).toBeLessThanOrEqual(countBefore);
    });
});

test.describe('Explore page before hydration', () => {
    test('search typed before hydration filters the DAO list', async ({
        baseURL,
        context,
        page,
    }) => {
        await enableWorkspaces(context, baseURL!);

        // Hold the app's scripts until the query is typed, so it lands in the server-rendered page before React
        // hydrates it.
        let releaseScripts: () => void = () => undefined;
        const scriptsReleased = new Promise<void>((resolve) => {
            releaseScripts = resolve;
        });
        let heldScripts = 0;
        await page.route('**/_next/static/chunks/*.js', async (route) => {
            heldScripts += 1;
            await scriptsReleased;
            await route.continue();
        });

        const explore = await new ExplorePage(page).navigate();
        const resultCount = explore.resultCount();
        await expect(resultCount).toBeVisible();
        const totalBefore = Number.parseInt(
            (await resultCount.textContent()) ?? '',
            10,
        );

        const searchResponse = page.waitForResponse(isSearchResponse, {
            timeout: EXPLORE_SEARCH_API_TIMEOUT,
        });
        await explore.searchInput().fill('aragon');
        expect(heldScripts).toBeGreaterThan(0);
        releaseScripts();

        const { metadata } = await (await searchResponse).json();
        await expect(resultCount).toHaveText(`${metadata.totalRecords} DAOs`, {
            timeout: EXPLORE_SEARCH_UI_TIMEOUT,
        });
        expect(metadata.totalRecords).toBeGreaterThan(0);
        expect(metadata.totalRecords).toBeLessThan(totalBefore);
        await expect(explore.searchInput()).toHaveValue('aragon');
    });
});
