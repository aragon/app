import { analyticsUtils } from '@/shared/utils/analyticsUtils';
import { plausibleAnalyticsUtils } from './plausibleAnalyticsUtils';

describe('plausibleAnalyticsUtils', () => {
    const trackEventSpy = jest.spyOn(analyticsUtils, 'trackEvent');

    beforeEach(() => {
        trackEventSpy.mockImplementation(() => undefined);
    });

    afterEach(() => {
        trackEventSpy.mockReset();
    });

    it('forwards the event name to the analytics pipeline with no props', () => {
        plausibleAnalyticsUtils.track('wizard_start');

        expect(trackEventSpy).toHaveBeenCalledWith(
            'wizard_start',
            undefined,
            undefined,
        );
    });

    it('stringifies numeric and boolean prop values', () => {
        plausibleAnalyticsUtils.track('transaction_start', {
            flow: 'create_proposal',
            chainId: 1,
            hasActions: true,
        });

        expect(trackEventSpy).toHaveBeenCalledWith(
            'transaction_start',
            { flow: 'create_proposal', chainId: '1', hasActions: 'true' },
            undefined,
        );
    });

    it('omits nullish props and sends no props when none remain', () => {
        plausibleAnalyticsUtils.track('action_added', {
            source: undefined,
            count: null,
        });

        expect(trackEventSpy).toHaveBeenCalledWith(
            'action_added',
            undefined,
            undefined,
        );
    });

    it('drops prop values that look like an address or a hash', () => {
        plausibleAnalyticsUtils.track('todo_click', {
            todoType: 'sign',
            account: '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5',
            dao: 'ethereum-mainnet-0xe8fd9fe445a037ee07fb98fdd4b146d939140de5',
            hash: `0x${'ab'.repeat(32)}`,
            short: '0x1234',
        });

        expect(trackEventSpy).toHaveBeenCalledWith(
            'todo_click',
            { todoType: 'sign', short: '0x1234' },
            undefined,
        );
    });

    it('forwards the private props untouched', () => {
        const privateProps = {
            targetNetwork: 'ethereum-mainnet',
            targetAddress: '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5',
            safeTxHash: `0x${'ab'.repeat(32)}`,
        };
        plausibleAnalyticsUtils.track(
            'safe_transaction_sign_start',
            { network: 'ethereum-mainnet' },
            privateProps,
        );

        expect(trackEventSpy).toHaveBeenCalledWith(
            'safe_transaction_sign_start',
            { network: 'ethereum-mainnet' },
            privateProps,
        );
    });

    describe('getPrivateProps', () => {
        const network = 'ethereum-mainnet';
        const address = '0x0000000000000000000000000000000000000001';
        const safeTxHash = `0x${'1'.repeat(64)}`;
        const transactionHash = `0x${'2'.repeat(64)}`;

        it('maps the account to the target network and address', () => {
            expect(
                plausibleAnalyticsUtils.getPrivateProps({ network, address }),
            ).toEqual({ targetNetwork: network, targetAddress: address });
        });

        it('adds the Safe and onchain transaction hashes when set', () => {
            expect(
                plausibleAnalyticsUtils.getPrivateProps({
                    network,
                    address,
                    safeTxHash,
                    transactionHash,
                }),
            ).toEqual({
                targetNetwork: network,
                targetAddress: address,
                safeTxHash,
                transactionHash,
            });
        });

        it('adds the target workspace when set', () => {
            expect(
                plausibleAnalyticsUtils.getPrivateProps({
                    network,
                    address,
                    workspaceId: 'ws-1',
                }),
            ).toEqual({
                targetNetwork: network,
                targetAddress: address,
                targetWorkspaceId: 'ws-1',
            });
        });

        it.each([
            { case: 'an unknown network', network: 'dao', address },
            { case: 'no network', network: undefined, address },
            { case: 'an ENS name', network, address: 'vitalik.eth' },
            { case: 'a short address', network, address: '0x123' },
            { case: 'no address', network, address: undefined },
        ])('leaves the target out for $case and keeps the rest', (target) => {
            expect(
                plausibleAnalyticsUtils.getPrivateProps({
                    ...target,
                    safeTxHash,
                    workspaceId: 'ws-1',
                }),
            ).toEqual({ safeTxHash, targetWorkspaceId: 'ws-1' });
        });

        it.each([
            { case: 'a short value', value: '0x1234' },
            { case: 'a value that is not hex', value: `0x${'z'.repeat(64)}` },
            { case: 'an address', value: address },
        ])('leaves out hashes for $case', ({ value }) => {
            expect(
                plausibleAnalyticsUtils.getPrivateProps({
                    network,
                    address,
                    safeTxHash: value,
                    transactionHash: value,
                }),
            ).toEqual({ targetNetwork: network, targetAddress: address });
        });
    });
});
