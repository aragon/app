import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import * as NextNavigation from 'next/navigation';
import { GovernanceDialogId } from '@/modules/governance/constants/governanceDialogId';
import * as usePermissionCheckGuardHook from '@/modules/governance/hooks/usePermissionCheckGuard';
import * as useUserVoteHook from '@/modules/governance/hooks/useUserVote';
import type { IDaoPlugin } from '@/shared/api/daoService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import * as useDaoChainHook from '@/shared/hooks/useDaoChain';
import * as useDaoPluginsHook from '@/shared/hooks/useDaoPlugins';
import {
    generateDaoPlugin,
    generateDialogContext,
    generateFilterComponentPlugin,
} from '@/shared/testUtils';
import { LockToVotePluginDialogId } from '../../constants/lockToVotePluginDialogId';
import type { ILockToVoteSubmitVoteFeedbackDialogParams } from '../../dialogs/lockToVoteSubmitVoteFeedbackDialog';
import * as useLockToVoteDataHook from '../../hooks/useLockToVoteData';
import { generateLockToVoteProposal } from '../../testUtils/generators/lockToVoteProposal';
import {
    type ILockToVoteSubmitVoteProps,
    LockToVoteSubmitVote,
} from './lockToVoteSubmitVote';

describe('<LockToVoteSubmitVote /> component', () => {
    const usePathnameSpy = jest.spyOn(NextNavigation, 'usePathname');
    const useSearchParamsSpy = jest.spyOn(NextNavigation, 'useSearchParams');
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    const useDaoPluginsSpy = jest.spyOn(useDaoPluginsHook, 'useDaoPlugins');
    const useDaoChainSpy = jest.spyOn(useDaoChainHook, 'useDaoChain');
    const useUserVoteSpy = jest.spyOn(useUserVoteHook, 'useUserVote');
    const usePermissionCheckGuardSpy = jest.spyOn(
        usePermissionCheckGuardHook,
        'usePermissionCheckGuard',
    );
    const useLockToVoteDataSpy = jest.spyOn(
        useLockToVoteDataHook,
        'useLockToVoteData',
    );

    const scope = 'ethereum-mainnet-0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419';
    const workspaceRoute = { kind: 'workspace', ws: 'abc', scope };

    const mockUrl = (pathname: string, query = '') => {
        usePathnameSpy.mockReturnValue(pathname);
        useSearchParamsSpy.mockReturnValue(
            new URLSearchParams(query) as unknown as ReturnType<
                typeof NextNavigation.useSearchParams
            >,
        );
    };

    const mockLockData = (
        data?: Partial<useLockToVoteDataHook.IUseLockToVoteDataResult>,
    ) =>
        useLockToVoteDataSpy.mockReturnValue({
            allowance: BigInt(100),
            balance: undefined,
            lockedAmount: BigInt(0),
            isLoading: false,
            lockTokens: jest.fn(),
            unlockTokens: jest.fn(),
            approveTokens: jest.fn(),
            refetchData: jest.fn(),
            ...data,
        });

    beforeEach(() => {
        mockUrl('/proposals', `ws=abc&scope=${scope}`);
        useDialogContextSpy.mockReturnValue(generateDialogContext());
        useDaoPluginsSpy.mockReturnValue([
            generateFilterComponentPlugin({
                meta: {
                    ...generateDaoPlugin(),
                    lockManagerAddress: '0xLock',
                } as IDaoPlugin,
            }),
        ]);
        useDaoChainSpy.mockReturnValue({
            buildEntityUrl: () => undefined,
        } as unknown as ReturnType<typeof useDaoChainHook.useDaoChain>);
        useUserVoteSpy.mockReturnValue(undefined);
        usePermissionCheckGuardSpy.mockReturnValue({
            check: jest.fn(),
            result: true,
        });
        mockLockData();
    });

    afterEach(() => {
        usePathnameSpy.mockReset();
        useSearchParamsSpy.mockReset();
        useDialogContextSpy.mockReset();
        useDaoPluginsSpy.mockReset();
        useDaoChainSpy.mockReset();
        useUserVoteSpy.mockReset();
        usePermissionCheckGuardSpy.mockReset();
        useLockToVoteDataSpy.mockReset();
    });

    const createTestComponent = (
        props?: Partial<ILockToVoteSubmitVoteProps>,
    ) => {
        const completeProps: ILockToVoteSubmitVoteProps = {
            daoId: 'test-dao-id',
            proposal: generateLockToVoteProposal(),
            ...props,
        };

        return (
            <GukModulesProvider>
                <LockToVoteSubmitVote {...completeProps} />
            </GukModulesProvider>
        );
    };

    const submitYesVote = async () => {
        await userEvent.click(
            screen.getByRole('button', {
                name: /lockToVoteSubmitVote.buttons.vote/,
            }),
        );
        await userEvent.click(screen.getByRole('radio', { name: /yes/i }));
        await userEvent.click(
            screen.getByRole('button', {
                name: /lockToVoteSubmitVote.buttons.submit/,
            }),
        );
    };

    const getFeedbackParams = (open: jest.Mock) =>
        open.mock.calls.find(
            ([id]) => id === LockToVotePluginDialogId.SUBMIT_VOTE_FEEDBACK,
        )![1].params as ILockToVoteSubmitVoteFeedbackDialogParams;

    it('opens the vote dialog on the current route when there is nothing to lock', async () => {
        const open = jest.fn();
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));

        render(createTestComponent());
        await submitYesVote();

        expect(open).toHaveBeenCalledWith(GovernanceDialogId.VOTE, {
            params: expect.anything(),
            route: workspaceRoute,
        });
    });

    it('opens the vote dialog from the feedback dialog on the route the vote was started on, after a navigation', async () => {
        const open = jest.fn();
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));
        mockLockData({ balance: BigInt(50) });

        const { rerender } = render(createTestComponent());
        await submitYesVote();

        const { onVoteClick } = getFeedbackParams(open);
        expect(open).not.toHaveBeenCalledWith(
            GovernanceDialogId.VOTE,
            expect.anything(),
        );

        // The URL changes while the feedback dialog is open.
        mockUrl(
            '/dao/ethereum-mainnet/0x1234567890123456789012345678901234567890',
        );
        rerender(createTestComponent());

        onVoteClick(BigInt(10));

        expect(open).toHaveBeenCalledWith(GovernanceDialogId.VOTE, {
            params: expect.anything(),
            route: workspaceRoute,
        });
    });

    it('keeps the route the vote was started on across a token approval', async () => {
        const open = jest.fn();
        const approveTokens = jest.fn();
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));
        mockLockData({ balance: BigInt(500), approveTokens });

        const { rerender } = render(createTestComponent());
        await submitYesVote();

        // Locking more than the allowance asks for an approval first.
        getFeedbackParams(open).onVoteClick(BigInt(200));
        expect(approveTokens).toHaveBeenCalledWith(
            BigInt(200),
            expect.any(Function),
        );

        mockUrl(
            '/dao/ethereum-mainnet/0x1234567890123456789012345678901234567890',
        );
        rerender(createTestComponent());

        const onApproved = approveTokens.mock.calls[0][1] as () => void;
        onApproved();

        expect(open).toHaveBeenCalledWith(GovernanceDialogId.VOTE, {
            params: expect.objectContaining({
                vote: expect.objectContaining({ lockAmount: BigInt(200) }),
            }),
            route: workspaceRoute,
        });
    });
});
