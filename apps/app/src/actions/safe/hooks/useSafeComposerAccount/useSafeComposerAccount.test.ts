import { renderHook } from '@testing-library/react';
import { proposalActionsImportExportUtils } from '@/modules/governance/utils/proposalActionsImportExportUtils';
import { Network } from '@/shared/api/daoService';
import { useSafeComposerAccount } from './useSafeComposerAccount';

jest.mock('@/shared/components/translationsProvider', () => ({
    useTranslations: () => ({ t: (key: string) => key }),
}));

describe('useSafeComposerAccount hook', () => {
    const safeAddress = '0x00000000000000000000000000000000000000f1';
    const network = Network.ETHEREUM_MAINNET;

    it('returns the Safe as the account, with no action defaults', () => {
        const { result } = renderHook(() =>
            useSafeComposerAccount({ network, safeAddress }),
        );

        expect(result.current.network).toEqual(network);
        expect(result.current.address).toEqual(safeAddress);
        expect(result.current.actionDefaults).toBeUndefined();
    });

    it('offers the Safe group and the transfer from the Safe before the owner actions', () => {
        const { result } = renderHook(() =>
            useSafeComposerAccount({ network, safeAddress }),
        );

        const { items, groups } = result.current.actions;

        expect(groups.map((group) => group.id)).toEqual([safeAddress]);
        expect(items.length).toBeGreaterThan(1);
        expect(items[0].defaultValue?.from).toEqual(safeAddress);
    });

    it('normalizes the decoded actions as sent from the Safe, with no DAO', () => {
        const spy = jest
            .spyOn(proposalActionsImportExportUtils, 'normalizeDecodedActions')
            .mockReturnValue([]);
        const decoded = [{ type: 'Unknown' }] as never[];

        const { result } = renderHook(() =>
            useSafeComposerAccount({ network, safeAddress }),
        );
        result.current.normalizeDecodedActions?.(decoded);

        expect(spy).toHaveBeenCalledWith(decoded, undefined, {
            network,
            address: safeAddress,
        });
        spy.mockRestore();
    });
});
