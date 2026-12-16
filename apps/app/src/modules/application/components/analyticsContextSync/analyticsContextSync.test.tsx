import { render } from '@testing-library/react';
import * as NextNavigation from 'next/navigation';
import { StrictMode } from 'react';
import * as useWalletAccountHook from '@/modules/application/hooks/useWalletAccount';
import * as useWalletConnectedHook from '@/modules/application/hooks/useWalletConnected';
import { analyticsUtils } from '@/shared/utils/analyticsUtils';
import { AnalyticsContextSync } from './analyticsContextSync';

describe('<AnalyticsContextSync /> component', () => {
    const usePathnameSpy = jest.spyOn(NextNavigation, 'usePathname');
    const useWalletAccountSpy = jest.spyOn(
        useWalletAccountHook,
        'useWalletAccount',
    );
    const useWalletConnectedSpy = jest.spyOn(
        useWalletConnectedHook,
        'useWalletConnected',
    );
    const setContextSpy = jest.spyOn(analyticsUtils, 'setContext');
    const trackStoreEventSpy = jest.spyOn(analyticsUtils, 'trackStoreEvent');

    const address = '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5';
    const otherAddress = '0x1111111111111111111111111111111111111111';

    const mockWallet = (
        isConnected: boolean,
        chainId?: number,
        walletAddress = address,
    ) => {
        useWalletConnectedSpy.mockReturnValue(isConnected);
        useWalletAccountSpy.mockReturnValue({
            address: walletAddress,
            chainId,
        } as unknown as ReturnType<
            typeof useWalletAccountHook.useWalletAccount
        >);
    };

    const countEvents = (event: string) =>
        trackStoreEventSpy.mock.calls.filter(([name]) => name === event).length;

    beforeEach(() => {
        usePathnameSpy.mockReturnValue('/dashboard');
        mockWallet(true, 1);
        setContextSpy.mockImplementation(() => undefined);
        trackStoreEventSpy.mockImplementation(() => undefined);
    });

    afterEach(() => {
        usePathnameSpy.mockReset();
        useWalletAccountSpy.mockReset();
        useWalletConnectedSpy.mockReset();
        setContextSpy.mockReset();
        trackStoreEventSpy.mockReset();
    });

    it('sets the connected wallet in lower case with its chain', () => {
        render(<AnalyticsContextSync />);

        expect(setContextSpy).toHaveBeenCalledWith({
            walletAddress: address.toLowerCase(),
            walletChainId: 1,
        });
    });

    it('clears the wallet and sends no wallet_connect when it is not connected', () => {
        mockWallet(false, 1);

        render(<AnalyticsContextSync />);

        expect(setContextSpy).toHaveBeenCalledWith({
            walletAddress: undefined,
            walletChainId: undefined,
        });
        expect(countEvents('wallet_connect')).toBe(0);
    });

    it('records a page view once per pathname, after the wallet is set', () => {
        const { rerender } = render(<AnalyticsContextSync />);

        expect(countEvents('page_view')).toBe(1);
        expect(setContextSpy.mock.invocationCallOrder[0]).toBeLessThan(
            trackStoreEventSpy.mock.invocationCallOrder.at(-1) ?? 0,
        );

        mockWallet(true, 10);
        rerender(<AnalyticsContextSync />);
        expect(countEvents('page_view')).toBe(1);

        usePathnameSpy.mockReturnValue('/settings');
        rerender(<AnalyticsContextSync />);
        expect(countEvents('page_view')).toBe(2);
    });

    it('sends wallet_connect after the context holds the wallet, once per address', () => {
        const { rerender } = render(<AnalyticsContextSync />);

        expect(countEvents('wallet_connect')).toBe(1);
        expect(setContextSpy.mock.invocationCallOrder[0]).toBeLessThan(
            trackStoreEventSpy.mock.invocationCallOrder[0],
        );

        // Another chain is not another wallet.
        mockWallet(true, 10);
        rerender(<AnalyticsContextSync />);
        expect(countEvents('wallet_connect')).toBe(1);

        mockWallet(true, 10, otherAddress);
        rerender(<AnalyticsContextSync />);
        expect(countEvents('wallet_connect')).toBe(2);
    });

    it('sends wallet_connect when a wallet connects after load, not on disconnect', () => {
        mockWallet(false);
        const { rerender } = render(<AnalyticsContextSync />);

        mockWallet(true, 1);
        rerender(<AnalyticsContextSync />);
        expect(countEvents('wallet_connect')).toBe(1);

        mockWallet(false, 1);
        rerender(<AnalyticsContextSync />);
        expect(countEvents('wallet_connect')).toBe(1);

        mockWallet(true, 1);
        rerender(<AnalyticsContextSync />);
        expect(countEvents('wallet_connect')).toBe(2);
    });

    it('checks for a resume when the tab becomes visible, until unmounted', () => {
        const trackResumeSpy = jest
            .spyOn(analyticsUtils, 'trackResume')
            .mockImplementation(() => undefined);
        const visibilitySpy = jest.spyOn(document, 'visibilityState', 'get');
        const { unmount } = render(<AnalyticsContextSync />);

        visibilitySpy.mockReturnValue('hidden');
        document.dispatchEvent(new Event('visibilitychange'));
        expect(trackResumeSpy).not.toHaveBeenCalled();

        visibilitySpy.mockReturnValue('visible');
        document.dispatchEvent(new Event('visibilitychange'));
        expect(trackResumeSpy).toHaveBeenCalledTimes(1);

        unmount();
        document.dispatchEvent(new Event('visibilitychange'));
        expect(trackResumeSpy).toHaveBeenCalledTimes(1);

        trackResumeSpy.mockRestore();
        visibilitySpy.mockRestore();
    });

    it('sends wallet_connect and page_view once under StrictMode', () => {
        render(
            <StrictMode>
                <AnalyticsContextSync />
            </StrictMode>,
        );

        expect(countEvents('wallet_connect')).toBe(1);
        expect(countEvents('page_view')).toBe(1);
    });
});
