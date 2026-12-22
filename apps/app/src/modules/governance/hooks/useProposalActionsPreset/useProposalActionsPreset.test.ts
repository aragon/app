import { renderHook } from '@testing-library/react';
import * as NextNavigation from 'next/navigation';
import { zeroAddress } from 'viem';
import { ProposalActionType } from '../../api/governanceService';
import { proposalActionsPresetParam } from '../../constants/proposalActionsPreset';
import {
    type IUseProposalActionsPresetParams,
    useProposalActionsPreset,
} from './useProposalActionsPreset';

describe('useProposalActionsPreset hook', () => {
    const useSearchParamsSpy = jest.spyOn(NextNavigation, 'useSearchParams');

    const mockPreset = (preset: string) =>
        useSearchParamsSpy.mockReturnValue(
            new URLSearchParams({
                [proposalActionsPresetParam]: preset,
            }) as unknown as ReturnType<typeof NextNavigation.useSearchParams>,
        );

    const renderPreset = (params: IUseProposalActionsPresetParams) =>
        renderHook(() => useProposalActionsPreset(params));

    // The action the composer adds for its "Transfer" item, asset not picked, under a key that is the same on every
    // render.
    const transferAction = {
        type: ProposalActionType.TRANSFER,
        to: zeroAddress,
        data: '0x',
        value: '0',
        inputData: { function: 'transfer', contract: '', parameters: [] },
        meta: undefined,
        fieldId: 'transfer-0',
    };

    afterEach(() => {
        useSearchParamsSpy.mockReset();
    });

    it('builds the transfer of a DAO, sent by the DAO of the action', () => {
        mockPreset('transfer');
        const daoId = 'ethereum-mainnet-0x123';

        const { result } = renderPreset({ daoId });

        expect(result.current).toEqual([
            { ...transferAction, from: '', daoId },
        ]);
    });

    it('builds the transfer of a Safe, sent from the Safe', () => {
        mockPreset('transfer');
        const accountAddress = '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419';

        const { result } = renderPreset({ accountAddress });

        expect(result.current).toEqual([
            { ...transferAction, from: accountAddress, daoId: undefined },
        ]);
    });

    it.each(['unknown', 'toString'])(
        'builds no actions for the value "%s", which names no preset',
        (preset) => {
            mockPreset(preset);

            const { result } = renderPreset({ daoId: 'dao-id' });

            expect(result.current).toEqual([]);
        },
    );
});
