import { type BrowserContext, expect, type Page, test } from '@playwright/test';
import workspaceDemoFixture from '../../../../src/modules/workspace/fixtures/workspaceDemo.fixture.json';

const featureFlagCookieName = 'aragon.featureFlags.overrides';
const workspaceStorageKey = 'aragon-workspaces';
const onboardingStorageKey = 'aragon-ftue-getting-started';
const aragonDemoName = workspaceDemoFixture['aragon-demo'].name;
const xmaquinaDemoName = workspaceDemoFixture['xmaquina-demo'].name;

const setWorkspacesFlag = async (
    context: BrowserContext,
    baseURL: string,
    enabled: boolean,
) => {
    await context.addCookies([
        {
            name: featureFlagCookieName,
            value: encodeURIComponent(JSON.stringify({ workspaces: enabled })),
            url: baseURL,
        },
    ]);
};

// A returning user: a stored workspace and no onboarding pending, which an earlier visit of the test may have left.
const seedEmptyWorkspace = async (page: Page) => {
    await page.goto('/');
    await page.evaluate(
        ([key, onboardingKey, id]) => {
            localStorage.setItem(
                key,
                JSON.stringify({
                    [id]: {
                        id,
                        name: 'My workspace',
                        description: '',
                        avatar: null,
                        links: [],
                        accounts: [],
                        targets: [],
                    },
                }),
            );
            localStorage.removeItem(onboardingKey);
        },
        [workspaceStorageKey, onboardingStorageKey, 'my-workspace-12345678'],
    );
};

const readStoredState = (page: Page) =>
    page.evaluate(
        ([key, onboardingKey]) => ({
            workspaces: Object.values(
                JSON.parse(localStorage.getItem(key) ?? '{}') as Record<
                    string,
                    { name: string }
                >,
            ).map(({ name }) => name),
            onboarding: localStorage.getItem(onboardingKey),
        }),
        [workspaceStorageKey, onboardingStorageKey],
    );

test.describe('First-time workspace experience', () => {
    test('preserves the existing root and hides new routes when disabled', async ({
        baseURL,
        context,
        page,
    }) => {
        await setWorkspacesFlag(context, baseURL!, false);

        await page.goto('/');
        await expect(
            page.getByRole('heading', {
                level: 1,
                name: /Governed on Aragon/i,
            }),
        ).toBeVisible();

        const exploreResponse = await page.goto('/explore');
        expect(exploreResponse?.status()).toBe(404);

        const demoResponse = await page.goto('/demo');
        expect(demoResponse?.status()).toBe(404);
    });

    test.describe('when enabled', () => {
        test.beforeEach(async ({ baseURL, context }) => {
            await setWorkspacesFlag(context, baseURL!, true);
        });

        test('keeps the existing Explore experience on its separate route', async ({
            page,
        }) => {
            const response = await page.goto('/explore');

            expect(response?.status()).toBe(200);
            await expect(
                page.getByRole('heading', { name: 'Explore', exact: true }),
            ).toBeVisible();
        });

        test('links the landing page to the real demo workspace without an Explore DAOs CTA', async ({
            page,
        }) => {
            await page.goto('/');

            await expect(
                page.getByRole('heading', {
                    level: 1,
                    name: 'Your team’s onchain finances, in one place',
                }),
            ).toBeVisible();
            await expect(
                page.getByRole('button', { name: 'Continue with wallet' }),
            ).toBeVisible();
            await expect(
                page.getByRole('link', { name: 'Explore DAOs' }),
            ).toHaveCount(0);

            await page
                .getByRole('link', { name: 'Explore a demo workspace' })
                .click();
            await expect(page).toHaveURL(/\/overview\?ws=aragon-demo$/);
            await expect(
                page.getByRole('heading', {
                    level: 1,
                    name: aragonDemoName,
                }),
            ).toBeVisible();
        });

        test('installs the fixture from a copied demo account link in a fresh tab', async ({
            page,
        }) => {
            await page.goto(
                '/overview?ws=aragon-demo&scope=polygon-mainnet-0x311Ff044882bf953cA3A70867f5B1836C2a9b76B',
            );

            await expect(
                page.getByRole('heading', {
                    level: 1,
                    name: 'Polygon Safe',
                }),
            ).toBeVisible();
        });

        test('does not treat nested demo paths as the installer', async ({
            page,
        }) => {
            const response = await page.goto('/demo/not-a-route');

            expect(response?.status()).toBe(404);
        });

        test('opens a valid workspace after replacing differently-IDed or blank registries', async ({
            baseURL,
            context,
            page,
        }) => {
            await context.addCookies([
                {
                    name: featureFlagCookieName,
                    value: encodeURIComponent(
                        JSON.stringify({
                            debugPanel: true,
                            workspaces: true,
                        }),
                    ),
                    url: baseURL!,
                },
            ]);
            await page.goto('/');
            await page.evaluate(
                ([key, registry]) =>
                    localStorage.setItem(key, JSON.stringify(registry)),
                [
                    workspaceStorageKey,
                    {
                        'my-workspace-12345678': {
                            id: 'my-workspace-12345678',
                            name: 'Old workspace',
                            description: '',
                            avatar: null,
                            links: [],
                            accounts: [],
                            targets: [],
                        },
                    },
                ],
            );
            await page.goto('/overview?ws=my-workspace-12345678');
            await page.locator('button[class*="top-1/2"]').click();
            await expect(
                page.getByRole('heading', { name: 'Workspace registry' }),
            ).toBeVisible();
            const debugHeadings = await page
                .getByRole('heading', { level: 3 })
                .allTextContents();
            expect(debugHeadings.indexOf('Workspace registry')).toBeLessThan(
                debugHeadings.indexOf('Simulation'),
            );

            // Scoped to the debug panel: the Add workspace dialog has a file input of its own.
            const registryFileInput = page
                .locator('section')
                .filter({
                    has: page.getByRole('heading', {
                        name: 'Workspace registry',
                    }),
                })
                .locator('input[type="file"]');

            const downloadPromise = page.waitForEvent('download');
            await page.getByRole('button', { name: 'Export JSON' }).click();
            const download = await downloadPromise;
            expect(download.suggestedFilename()).toMatch(
                /^aragon-workspaces-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}Z\.json$/,
            );

            page.once('dialog', (dialog) => dialog.accept());
            await registryFileInput.setInputFiles({
                name: 'aragon-workspaces.json',
                mimeType: 'application/json',
                buffer: Buffer.from(
                    JSON.stringify({
                        'imported-workspace': {
                            id: 'imported-workspace',
                            name: 'Imported workspace',
                            description: '',
                            avatar: null,
                            links: [],
                            accounts: [],
                            targets: [],
                        },
                    }),
                ),
            });

            // The entry route opens the default workspace, the first one of the imported registry.
            await expect(page).toHaveURL(/\/overview$/);
            await expect(
                page.getByRole('heading', {
                    level: 1,
                    name: 'Imported workspace',
                }),
            ).toBeVisible();

            await page.locator('button[class*="top-1/2"]').click();
            page.once('dialog', (dialog) => dialog.accept());
            await registryFileInput.setInputFiles({
                name: 'blank-aragon-workspaces.json',
                mimeType: 'application/json',
                buffer: Buffer.from('{}'),
            });

            await expect(page).toHaveURL(/\/$/);
        });

        test('installs the demo fixture and keeps normal workspace navigation working', async ({
            page,
        }) => {
            await page.goto('/workspace');
            await expect(page).toHaveURL(/\/$/);

            await page
                .getByRole('link', { name: 'Explore a demo workspace' })
                .first()
                .click();

            await expect(page).toHaveURL(/\/overview\?ws=aragon-demo$/);
            await expect(
                page.getByRole('link', { name: 'Members', exact: true }),
            ).toBeVisible();
            const polygonSafe = page
                .getByRole('link', { name: /Polygon Safe/ })
                .last();
            await expect(polygonSafe).toBeVisible();
            // An account of the overview opens the overview scoped to it.
            await polygonSafe.click();
            await expect(page).toHaveURL(
                /\/overview\?ws=aragon-demo&scope=polygon-mainnet-0x311Ff044882bf953cA3A70867f5B1836C2a9b76B$/,
            );
            await expect(
                page.getByRole('heading', {
                    level: 1,
                    name: 'Polygon Safe',
                }),
            ).toBeVisible();

            await page
                .getByRole('button', {
                    name: /Polygon Safe 0x311F…b76B/,
                })
                .click();
            await page
                .getByRole('menuitem', { name: /Aragon X \(Mainnet\)/ })
                .click();
            // The account selector keeps the section, here the overview, with the new scope. The DAO dashboard then
            // writes the tabs it opens on to the query.
            await expect(page).toHaveURL(
                /\/overview\?ws=aragon-demo&scope=ethereum-mainnet-0x9c25a6b1bf3F6Fd2F68a62169c043045C2460482(?:&|$)/,
            );
            await page.getByRole('link', { name: 'Proposals' }).first().click();
            // The section opens as a tab of the account overview, named by the query, keeping the selection.
            await expect(page).toHaveURL(/\/overview\?.*proposals=/);
            await expect(page).toHaveURL(/[?&]ws=aragon-demo(?:&|$)/);
            await expect(page).toHaveURL(
                /[?&]scope=ethereum-mainnet-0x9c25a6b1bf3F6Fd2F68a62169c043045C2460482(?:&|$)/,
            );
            await expect(
                page.getByRole('button', { name: 'New proposal' }),
            ).toBeVisible();
            await page
                .getByRole('link', { name: 'Transactions' })
                .first()
                .click();
            await page
                .getByRole('button', {
                    exact: true,
                    name: `avatar ${aragonDemoName}`,
                })
                .click();
            await expect(
                page.getByRole('menuitem', { name: 'Add workspace' }),
            ).toBeVisible();
            await expect(
                page.getByRole('menuitem', { name: 'Import workspace' }),
            ).toHaveCount(0);
            await expect(
                page.getByRole('menuitem', { name: 'My workspace' }),
            ).toHaveCount(0);
            await expect(
                page.getByRole('menuitem', { name: /Cryptex/i }),
            ).toHaveCount(0);
            await page
                .getByRole('menuitem', { name: xmaquinaDemoName })
                .click();
            // Another workspace opens on its overview, on "All accounts".
            await expect(page).toHaveURL(/\/overview\?ws=xmaquina-demo$/);
            await expect(
                page.getByRole('heading', {
                    level: 1,
                    name: xmaquinaDemoName,
                }),
            ).toBeVisible();
            await expect(
                page.getByRole('link', { name: /Polygon Safe/ }).last(),
            ).toBeVisible();

            await seedEmptyWorkspace(page);
            await page.goto('/workspace');
            // The default workspace is the one a URL without `ws` opens.
            await expect(page).toHaveURL(/\/overview$/);
            await expect(
                page.getByRole('heading', {
                    level: 1,
                    name: 'My workspace',
                }),
            ).toBeVisible();
            await page.getByRole('button', { name: /My workspace/ }).click();
            await expect(
                page.getByRole('menuitem', { name: aragonDemoName }),
            ).toHaveCount(0);
            await expect(
                page.getByRole('menuitem', { name: xmaquinaDemoName }),
            ).toHaveCount(0);
        });

        test('creates the default workspace and sends a new visitor without a wallet to the landing page', async ({
            page,
        }) => {
            await page.goto('/workspace');

            await expect(page).toHaveURL(/\/$/);
            expect(await readStoredState(page)).toEqual({
                workspaces: ['My workspace'],
                onboarding: 'pending',
            });
        });

        test('opens a link to an unknown workspace in the default workspace, created for a new visitor', async ({
            page,
        }) => {
            await page.goto('/overview?ws=unknown-workspace');

            // The unknown `ws` is dropped, so the page opens in the default workspace. Creating it owes Getting
            // started, which only the `/workspace` entry route shows, so the shared page stays.
            await expect(page).toHaveURL(/\/overview$/);
            await expect(
                page.getByRole('heading', { level: 1, name: 'My workspace' }),
            ).toBeVisible();
            expect(await readStoredState(page)).toEqual({
                workspaces: ['My workspace'],
                onboarding: 'pending',
            });
        });

        test('shows the settings of an unknown workspace as not found, and owes Getting started from there', async ({
            page,
        }) => {
            await page.goto('/workspace/unknown-workspace/settings');

            // The empty state renders its title as a paragraph, not a heading.
            await expect(page.getByText('Workspace not found')).toBeVisible();
            expect(await readStoredState(page)).toEqual({
                workspaces: ['My workspace'],
                onboarding: 'pending',
            });

            // The entry route owes Getting started, which needs a wallet: without one it opens the landing page.
            await page
                .getByRole('link', { name: 'Go to my workspaces' })
                .click();

            await expect(page).toHaveURL(/\/$/);
        });

        test('opens the stored workspace from /workspace without a wallet', async ({
            page,
        }) => {
            await seedEmptyWorkspace(page);
            await page.goto('/workspace');

            await expect(page).toHaveURL(/\/overview$/);
            await expect(
                page.getByRole('heading', { level: 1, name: 'My workspace' }),
            ).toBeVisible();
        });

        test('asks to connect a wallet before adding an account to an empty workspace', async ({
            page,
        }) => {
            await seedEmptyWorkspace(page);
            await page.goto('/workspace');

            await expect(page).toHaveURL(/\/overview$/);
            await expect(
                page.getByRole('heading', { level: 1, name: 'My workspace' }),
            ).toBeVisible();

            const addExistingAccount = page.getByRole('button', {
                name: 'Add an existing account',
            });
            await expect(addExistingAccount).toBeVisible();
            await expect(
                page.getByRole('button', { name: 'Create account' }),
            ).toBeVisible();

            // The guard opens the AppKit modal directly. AppKit mounts its host element on load and marks it `open`
            // while the modal shows: the host alone covers the page, invisibly, once AppKit has loaded.
            await expect(page.locator('w3m-modal.open')).toHaveCount(0);
            await addExistingAccount.click();
            await expect(page.locator('w3m-modal.open')).toBeVisible();
            await expect(page.getByRole('dialog')).toHaveCount(0);
            await expect(page).toHaveURL(/\/overview$/);
        });

        test('asks for a wallet before creating an account from the empty workspace', async ({
            page,
        }) => {
            await seedEmptyWorkspace(page);
            await page.goto('/workspace');

            // Account creation is behind the wallet guard, as adding an existing account is.
            await expect(page.locator('w3m-modal.open')).toHaveCount(0);
            await page.getByRole('button', { name: 'Create account' }).click();
            await expect(page.locator('w3m-modal.open')).toBeVisible();
            await expect(page.getByRole('dialog')).toHaveCount(0);
        });
    });
});
