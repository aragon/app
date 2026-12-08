import { renderHook } from '@testing-library/react';
import { Network } from '@/shared/api/daoService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { generateDialogContext } from '@/shared/testUtils';
import {
    type IWorkspaceAccount,
    WorkspaceAccountType,
} from '../../api/workspaceService';
import { WorkspaceDialogId } from '../../constants/workspaceDialogId';
import type { IWorkspaceAliasDialogParams } from '../../dialogs/workspaceAliasDialog';
import { useWorkspaceNameSafes } from './useWorkspaceNameSafes';

describe('useWorkspaceNameSafes hook', () => {
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    const open = jest.fn();
    const close = jest.fn();

    const buildAccount = (
        address: string,
        type: WorkspaceAccountType,
        network = Network.ETHEREUM_MAINNET,
    ): IWorkspaceAccount => ({
        id: `${network}-${address}`,
        type,
        address,
        network,
    });
    const dao = buildAccount(
        '0x1111111111111111111111111111111111111111',
        WorkspaceAccountType.DAO,
    );
    const firstSafe = buildAccount(
        '0x2222222222222222222222222222222222222222',
        WorkspaceAccountType.SAFE,
        Network.BASE_MAINNET,
    );
    const secondSafe = buildAccount(
        '0x3333333333333333333333333333333333333333',
        WorkspaceAccountType.SAFE,
    );

    beforeEach(() => {
        useDialogContextSpy.mockReturnValue(
            generateDialogContext({ open, close }),
        );
    });

    afterEach(() => {
        useDialogContextSpy.mockReset();
        open.mockReset();
        close.mockReset();
    });

    const lastParams = () =>
        open.mock.lastCall?.[1].params as IWorkspaceAliasDialogParams;

    it('names the Safes one after another, bound to their network and counted, skips DAOs, then calls onDone', () => {
        const onDone = jest.fn();
        const { result } = renderHook(() => useWorkspaceNameSafes());

        result.current('ws', [dao, firstSafe, secondSafe], onDone);

        expect(open).toHaveBeenCalledTimes(1);
        expect(open).toHaveBeenCalledWith(WorkspaceDialogId.ALIAS, {
            params: {
                workspaceId: 'ws',
                address: firstSafe.address,
                network: Network.BASE_MAINNET,
                position: { index: 1, count: 2 },
                onClose: expect.any(Function),
            },
            onClose: expect.any(Function),
        });

        lastParams().onClose?.();
        expect(close).toHaveBeenCalledWith(WorkspaceDialogId.ALIAS);
        expect(lastParams()).toMatchObject({
            address: secondSafe.address,
            position: { index: 2, count: 2 },
        });
        expect(onDone).not.toHaveBeenCalled();

        lastParams().onClose?.();
        expect(open).toHaveBeenCalledTimes(2);
        expect(onDone).toHaveBeenCalledTimes(1);
    });

    it('calls onDone at once when no Safe was added', () => {
        const onDone = jest.fn();
        const { result } = renderHook(() => useWorkspaceNameSafes());

        result.current('ws', [dao], onDone);

        expect(open).not.toHaveBeenCalled();
        expect(onDone).toHaveBeenCalledTimes(1);
    });
});
