import { IconType } from '@aragon/gov-ui-kit';
import { act, renderHook } from '@testing-library/react';
import { Network } from '@/shared/api/daoService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { generateDialogContext } from '@/shared/testUtils';
import { FinanceDialogId } from '../../constants/financeDialogId';
import type { IDepositDialogParams } from '../../dialogs/depositDialog';
import { useDepositAction } from './useDepositAction';

describe('useDepositAction hook', () => {
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    const open = jest.fn();

    const params: IDepositDialogParams = {
        network: Network.ETHEREUM_SEPOLIA,
        address: '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419',
        name: 'Grants Safe',
        avatar: 'https://avatar.test/safe.png',
    };

    beforeEach(() => {
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));
    });

    afterEach(() => {
        useDialogContextSpy.mockReset();
        open.mockReset();
    });

    it('opens the Deposit dialog of the given account', () => {
        const { result } = renderHook(() => useDepositAction(params));

        expect(result.current.action).toEqual(
            expect.objectContaining({
                label: 'app.finance.useDepositAction.label',
                iconLeft: IconType.DEPOSIT,
            }),
        );
        act(() => result.current.action.onClick());

        expect(open).toHaveBeenCalledWith(FinanceDialogId.DEPOSIT, { params });
    });

    it('offers the action in the small empty state of the asset list', () => {
        const { result } = renderHook(() => useDepositAction(params));

        expect(result.current.emptyState).toEqual({
            heading: 'app.finance.useDepositAction.emptyState.heading',
            description: 'app.finance.useDepositAction.emptyState.description',
            objectIllustration: { object: 'WALLET' },
            isStacked: false,
            secondaryButton: result.current.action,
        });
    });

    it('lays the same empty state out stacked when asked to', () => {
        const { result } = renderHook(() =>
            useDepositAction(params, { isStacked: true }),
        );

        expect(result.current.emptyState).toEqual({
            heading: 'app.finance.useDepositAction.emptyState.heading',
            description: 'app.finance.useDepositAction.emptyState.description',
            objectIllustration: { object: 'WALLET' },
            isStacked: true,
            secondaryButton: result.current.action,
        });
    });

    it('returns nothing without an account to deposit to', () => {
        const { result } = renderHook(() => useDepositAction(undefined));

        expect(result.current).toBeUndefined();
    });
});
