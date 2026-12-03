import type { MetaMask } from '@synthetixio/synpress/playwright';
import {
    approveOptionalMetaMaskNotifications,
    connectToDapp,
} from '../../utils/metamaskUtils';
import { BasePage } from '../page';

export class WalletConnectionPage extends BasePage {
    async connectWallet(metamask: MetaMask) {
        await this.openWalletModal();
        // On a DAO page the app switches AppKit to the DAO's network before opening the modal.
        await approveOptionalMetaMaskNotifications(metamask);
        await this.approveTermsOfCondition();
        await this.selectWallet('MetaMask');

        await connectToDapp(metamask);
    }

    // Connect opens the AppKit modal directly.
    private async openWalletModal() {
        await this.page.getByRole('button', { name: 'Connect' }).click();
        await this.page.locator('w3m-modal.open').waitFor({ state: 'visible' });
    }

    // Reown (Web3Modal) custom elements — no better public API available.
    private async approveTermsOfCondition() {
        await this.page.getByTestId('wui-checkbox').locator('span').click();
    }

    private async selectWallet(wallet: string) {
        await this.page
            .locator('wui-text')
            .filter({ hasText: wallet })
            .locator('slot')
            .click();
    }
}
