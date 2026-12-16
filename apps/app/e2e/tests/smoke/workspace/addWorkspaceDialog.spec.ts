import { expect, type Page, test } from '@playwright/test';

const workspace = {
    id: 'e2e-add-workspace',
    name: 'E2E Workspace',
    description: '',
    avatar: null,
    links: [],
    accounts: [],
    targets: [],
};

// The shape `exportWorkspace` writes: the workspace without its ID, under the export version.
const workspaceExport = {
    version: 3,
    workspace: {
        name: 'E2E Imported Workspace',
        description: '',
        avatar: null,
        links: [],
        accounts: [],
        targets: [],
        aliases: [],
    },
};

// Created and imported workspaces get a random UUID and open on their overview, on "All accounts".
const newWorkspaceUrl = /\/overview\?ws=[0-9a-f-]{36}$/;

const workspaceHeading = (page: Page, name: string) =>
    page.getByRole('heading', { level: 1, name });

const openAddWorkspaceDialog = async (page: Page) => {
    const addItem = page.getByRole('menuitem', {
        name: 'Add workspace',
        exact: true,
    });
    // The click is retried because the page may still be hydrating.
    await expect(async () => {
        await page
            .getByRole('button', { name: new RegExp(workspace.name) })
            .click();
        await expect(addItem).toBeVisible({ timeout: 2000 });
    }).toPass();
    await addItem.click();

    const dialog = page.getByRole('dialog', { name: 'Add workspace' });
    await expect(dialog).toBeVisible();

    return dialog;
};

const pickFile = async (page: Page, content: string) => {
    const fileChooserPromise = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Upload workspace JSON' }).click();
    const fileChooser = await fileChooserPromise;
    await fileChooser.setFiles({
        name: 'workspace.json',
        mimeType: 'application/json',
        buffer: Buffer.from(content),
    });
};

test.describe('Add workspace dialog', () => {
    test.use({ viewport: { width: 1440, height: 900 } });

    test.beforeEach(async ({ baseURL, context, page }) => {
        // The dialog ships behind the `workspaces` flag, which defaults off outside local.
        await context.addCookies([
            {
                name: 'aragon.featureFlags.overrides',
                value: encodeURIComponent(JSON.stringify({ workspaces: true })),
                url: baseURL!,
            },
        ]);
        // The workspace registry is a local-storage mock for now: seeded once, so later page loads keep what the
        // dialog adds.
        await page.addInitScript((value) => {
            if (localStorage.getItem('aragon-workspaces') == null) {
                localStorage.setItem(
                    'aragon-workspaces',
                    JSON.stringify({ [value.id]: value }),
                );
            }
        }, workspace);

        await page.goto(`/overview?ws=${workspace.id}`);
        await expect(workspaceHeading(page, workspace.name)).toBeVisible();
    });

    test('opens from the workspace menu and closes on cancel', async ({
        page,
    }) => {
        const dialog = await openAddWorkspaceDialog(page);

        await expect(
            dialog.getByRole('radio', { name: /Create empty workspace/ }),
        ).toBeChecked();
        await dialog.getByRole('button', { name: 'Cancel' }).click();

        await expect(dialog).toBeHidden();
        await expect(page).toHaveURL(`/overview?ws=${workspace.id}`);
    });

    test('creates an empty workspace and opens its overview', async ({
        page,
    }) => {
        const dialog = await openAddWorkspaceDialog(page);
        await dialog.getByRole('button', { name: 'Create workspace' }).click();

        await expect(dialog).toBeHidden();
        await expect(page).toHaveURL(newWorkspaceUrl);
        await expect(workspaceHeading(page, 'New workspace')).toBeVisible();
        await expect(
            page.getByRole('button', { name: /New workspace/ }),
        ).toBeVisible();
    });

    test('imports a workspace export and opens the imported workspace', async ({
        page,
    }) => {
        const dialog = await openAddWorkspaceDialog(page);
        await dialog
            .getByRole('radio', { name: /Import existing workspace/ })
            .click();
        await pickFile(page, JSON.stringify(workspaceExport));

        await expect(dialog).toBeHidden();
        await expect(page).toHaveURL(newWorkspaceUrl);
        await expect(
            workspaceHeading(page, workspaceExport.workspace.name),
        ).toBeVisible();
    });

    test('keeps the dialog open on a file that is not a workspace export, until the choice changes', async ({
        page,
    }) => {
        const dialog = await openAddWorkspaceDialog(page);
        await dialog
            .getByRole('radio', { name: /Import existing workspace/ })
            .click();
        await pickFile(page, '{');

        const error = dialog.getByText(
            'This file is not a valid workspace export.',
        );
        await expect(error).toBeVisible();
        await expect(page).toHaveURL(`/overview?ws=${workspace.id}`);

        await dialog
            .getByRole('radio', { name: /Create empty workspace/ })
            .click();
        await expect(error).toBeHidden();
        await expect(dialog).toBeVisible();
    });
});
