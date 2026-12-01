import type { Page as PlaywrightPage } from '@playwright/test';

export interface IBasePageParams {
    page: PlaywrightPage;
    path: string;
}

export class BasePage {
    protected page: PlaywrightPage;
    protected path: string;

    constructor(params: IBasePageParams) {
        this.page = params.page;
        this.path = params.path;
    }

    async navigate() {
        const response = await this.page.goto(this.path, {
            waitUntil: 'domcontentloaded',
        });
        const status = response?.status() ?? 0;

        if (status >= 500) {
            throw new Error(`${this.path} responded with ${status}`);
        }

        return this;
    }
}
