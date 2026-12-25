import { GukModulesProvider } from '@aragon/gov-ui-kit';
import type { UseQueryResult } from '@tanstack/react-query';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DateTime } from 'luxon';
import * as permissionCheckGuardApi from '@/modules/governance/hooks/usePermissionCheckGuard';
import { SafeDialogId } from '@/modules/safe/constants';
import type { ISafeLifecycleWallet } from '@/modules/safe/types';
import { safeTransactionLifecycleUtils } from '@/modules/safe/utils/safeTransactionLifecycleUtils';
import {
    generateSppPluginSettings,
    generateSppProposal,
    generateSppStage,
} from '@/plugins/sppPlugin/testUtils';
import { SppProposalType } from '@/plugins/sppPlugin/types';
import * as daoService from '@/shared/api/daoService';
import {
    type IDao,
    Network,
    PluginInterfaceType,
} from '@/shared/api/daoService';
import type {
    ISafeInfo,
    ISafeMultisigTransaction,
} from '@/shared/api/safeService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { type DaoRoute, DaoRouteContext } from '@/shared/hooks/useDaoRoute';
import {
    generateDao,
    generateDaoPlugin,
    generateDialogContext,
} from '@/shared/testUtils';
import type {
    ISafeMultisigSettledReport,
    IUseSafeMultisigBodyStateReturn,
} from '../../hooks/useSafeMultisigBodyState';
import * as safeBodyStateApi from '../../hooks/useSafeMultisigBodyState';
import {
    generateSafeBodyReport,
    generateSafeBodyState,
    generateSafeConfirmation,
    generateSafeInfo,
    generateSafeMultisigTransaction,
} from '../../testUtils';
import {
    type ISafeMultisigSubmitVoteProps,
    SafeMultisigSubmitVote,
} from './safeMultisigSubmitVote';

describe('<SafeMultisigSubmitVote /> component', () => {
    const owner = '0x0000000000000000000000000000000000000011';
    const otherOwner = '0x0000000000000000000000000000000000000012';
    const safeAddress = '0x0000000000000000000000000000000000000001';
    const usePermissionCheckGuardSpy = jest.spyOn(
        permissionCheckGuardApi,
        'usePermissionCheckGuard',
    );
    const useSafeBodyStateSpy = jest.spyOn(
        safeBodyStateApi,
        'useSafeMultisigBodyState',
    );
    const dialogOpen = jest.fn();
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    const useDaoSpy = jest.spyOn(daoService, 'useDao');

    interface IBodyFacts {
        /**
         * Safe of the body, by default a 1-of-1 Safe of the connected owner.
         */
        safe?: Partial<ISafeInfo>;
        /**
         * Queued report of the body, none by default.
         */
        transaction?: Partial<ISafeMultisigTransaction>;
        /**
         * Whether another transaction shares the nonce of the report.
         */
        hasNonceCompetition?: boolean;
        /**
         * Whether nothing queued holds the current nonce of the Safe.
         */
        isCurrentNonceFree?: boolean;
        /**
         * Connected wallet, by default the owner. Null when there is none.
         */
        wallet?: ISafeLifecycleWallet | null;
    }

    // The real rules answer what the wallet can do, so that a case states facts and not their outcome.
    const createBodyState = (
        facts: IBodyFacts = {},
        state?: Partial<IUseSafeMultisigBodyStateReturn>,
    ) => {
        const {
            transaction,
            hasNonceCompetition,
            isCurrentNonceFree = true,
        } = facts;
        const safe = generateSafeInfo({
            address: safeAddress,
            threshold: 1,
            owners: [owner],
            ...facts.safe,
        });
        const wallet =
            facts.wallet === undefined
                ? { address: owner, isContractWallet: false }
                : (facts.wallet ?? undefined);

        return generateSafeBodyState({
            safeInfo: safe,
            minApprovals: safe.threshold,
            membersCount: safe.owners.length,
            pendingReport:
                transaction &&
                generateSafeBodyReport({
                    transaction,
                    safe,
                    wallet,
                    hasNonceCompetition,
                }),
            draftActions: safeTransactionLifecycleUtils.getDraftActions({
                safe,
                isCurrentNonceFree,
                wallet,
            }),
            ...state,
        });
    };

    const mockBodyState = (...params: Parameters<typeof createBodyState>) =>
        useSafeBodyStateSpy.mockReturnValue(createBodyState(...params));

    const baseState = createBodyState();
    const proposal = generateSppProposal({
        id: 'proposal-id',
        network: Network.ETHEREUM_SEPOLIA,
        pluginAddress: '0x0000000000000000000000000000000000000021',
        proposalIndex: '0',
    });
    const stage = generateSppStage({ stageIndex: 1 });
    const executedHash = `0x${'4'.repeat(64)}` as `0x${string}`;
    const executionTransactionHash = `0x${'5'.repeat(64)}`;
    const addressHref = `https://sepolia.etherscan.io/address/${safeAddress}`;
    const executionHref = `https://sepolia.etherscan.io/tx/${executionTransactionHash}`;
    const explorerLinkName =
        'app.plugins.safeMultisig.safeMultisigSubmitVote.viewOnExplorer (explorer=Etherscan)';

    const createSettledReport = (): ISafeMultisigSettledReport => ({
        transaction: generateSafeMultisigTransaction({
            confirmations: [generateSafeConfirmation({ owner })],
            confirmationsRequired: 1,
            isExecuted: true,
            safeTxHash: executedHash,
            transactionHash: executionTransactionHash,
        }),
        report: {
            proposalId: BigInt(1),
            stageId: 1,
            resultType: SppProposalType.APPROVAL,
            tryAdvance: false,
        },
    });

    const selectVoteMode = async (
        route:
            | 'approveAndExecute'
            | 'approveOnly'
            | 'vetoAndExecute'
            | 'vetoOnly',
    ) => {
        await userEvent.click(
            screen.getByRole('button', {
                name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.moreVotingOptions',
            }),
        );
        await userEvent.click(
            screen.getByRole('menuitemradio', {
                name: `app.plugins.safeMultisig.safeMultisigSubmitVote.${route}`,
            }),
        );
    };

    const clickPrimaryAction = async (
        route:
            | 'approve'
            | 'veto'
            | 'approveAndExecute'
            | 'approveOnly'
            | 'vetoAndExecute'
            | 'vetoOnly'
            | 'executeSafeTransaction',
    ) => {
        await userEvent.click(
            screen.getByRole('button', {
                name: `app.plugins.safeMultisig.safeMultisigSubmitVote.${route}`,
            }),
        );
    };

    // A menu choice only sets the primary button's mode; execution follows the primary click.
    const clickVoteAction = async (
        route:
            | 'approveAndExecute'
            | 'approveOnly'
            | 'vetoAndExecute'
            | 'vetoOnly' = 'approveAndExecute',
    ) => {
        await selectVoteMode(route);
        await clickPrimaryAction(route);
    };

    const createTestComponent = (
        props?: Partial<ISafeMultisigSubmitVoteProps>,
        queryClient = new QueryClient(),
        route: DaoRoute = { kind: 'dao' },
    ) => {
        const completeProps: ISafeMultisigSubmitVoteProps = {
            daoId: 'dao-id',
            proposal,
            externalAddress: safeAddress,
            stage,
            isVeto: false,
            ...props,
        };

        return (
            <QueryClientProvider client={queryClient}>
                <GukModulesProvider queryClient={queryClient}>
                    <DaoRouteContext.Provider value={route}>
                        <SafeMultisigSubmitVote {...completeProps} />
                    </DaoRouteContext.Provider>
                </GukModulesProvider>
            </QueryClientProvider>
        );
    };

    const renderCard = (
        props?: Partial<ISafeMultisigSubmitVoteProps>,
        queryClient?: QueryClient,
        route?: DaoRoute,
    ) => render(createTestComponent(props, queryClient, route));

    beforeEach(() => {
        usePermissionCheckGuardSpy.mockReturnValue({
            check: ({ onSuccess } = {}) => onSuccess?.(),
            result: true,
        });
        useSafeBodyStateSpy.mockReturnValue(baseState);
        useDaoSpy.mockReturnValue({
            data: undefined,
        } as UseQueryResult<IDao, Error>);
        useDialogContextSpy.mockReturnValue(
            generateDialogContext({ open: dialogOpen }),
        );
        dialogOpen.mockReset();
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('uses an inline alert for an advanceable stage and makes the Safe action secondary', () => {
        mockBodyState({ safe: { threshold: 2 }, transaction: { nonce: '0' } });

        const advanceableStage = generateSppStage({
            stageIndex: 0,
            voteDuration: 60,
            minAdvance: 0,
            maxAdvance: 60 * 60 * 24,
            approvalThreshold: 0,
        });
        renderCard({
            stage: advanceableStage,
            proposal: generateSppProposal({
                network: Network.ETHEREUM_SEPOLIA,
                hasActions: true,
                stageIndex: 0,
                startDate: DateTime.now().toSeconds() - 3600,
                settings: generateSppPluginSettings({
                    stages: [
                        advanceableStage,
                        generateSppStage({ stageIndex: 1 }),
                    ],
                }),
            }),
        });

        expect(
            screen.getByText(
                'app.plugins.safeMultisig.safeMultisigSubmitVote.stillCounts',
            ),
        ).toBeInTheDocument();
        expect(
            screen.getByRole('button', {
                name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.approve',
            }),
        ).toHaveClass('bg-accent-default-inverse');
    });

    it('suppresses the advanceable helper at threshold and keeps the execution note', () => {
        const advanceableStage = generateSppStage({
            stageIndex: 0,
            voteDuration: 60,
            minAdvance: 0,
            maxAdvance: 60 * 60 * 24,
            approvalThreshold: 0,
        });
        mockBodyState({
            transaction: {
                confirmations: [generateSafeConfirmation({ owner })],
            },
        });

        renderCard({
            stage: advanceableStage,
            proposal: generateSppProposal({
                network: Network.ETHEREUM_SEPOLIA,
                hasActions: true,
                stageIndex: 0,
                startDate: DateTime.now().toSeconds() - 3600,
                settings: generateSppPluginSettings({
                    stages: [
                        advanceableStage,
                        generateSppStage({ stageIndex: 1 }),
                    ],
                }),
            }),
        });

        expect(
            screen.queryByText(
                'app.plugins.safeMultisig.safeMultisigSubmitVote.stillCounts',
            ),
        ).not.toBeInTheDocument();
        expect(
            screen.getByText(
                'app.plugins.safeMultisig.safeMultisigSubmitVote.awaitingExecution',
            ),
        ).toBeInTheDocument();
    });

    it('removes the action and expired-stage prose when the body cannot affect the outcome', () => {
        mockBodyState({}, { canStillAffectOutcome: false });

        renderCard();

        expect(
            screen.queryByRole('button', {
                name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.approve',
            }),
        ).not.toBeInTheDocument();
    });

    it('routes an ineligible wallet through the standard vote guard', async () => {
        const check = jest.fn();
        usePermissionCheckGuardSpy.mockReturnValue({
            check,
            result: false,
        });
        renderCard();

        await clickVoteAction();

        expect(check).toHaveBeenCalled();
        expect(dialogOpen).not.toHaveBeenCalled();
    });

    it('changes mode without executing until the primary action is clicked', async () => {
        mockBodyState({
            safe: { owners: [owner, otherOwner] },
            transaction: {
                confirmations: [
                    generateSafeConfirmation({ owner: otherOwner }),
                ],
            },
        });

        renderCard();
        expect(
            screen.getByRole('button', {
                name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.approveAndExecute',
            }),
        ).toBeEnabled();

        await userEvent.click(
            screen.getByRole('button', {
                name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.moreVotingOptions',
            }),
        );
        expect(
            screen.getByRole('menuitemradio', {
                name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.approveAndExecute',
            }),
        ).toHaveAttribute('aria-checked', 'true');
        expect(
            screen.getByRole('menuitemradio', {
                name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.approveOnly',
            }),
        ).toHaveAttribute('aria-checked', 'false');

        await userEvent.click(
            screen.getByRole('menuitemradio', {
                name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.approveOnly',
            }),
        );
        expect(dialogOpen).not.toHaveBeenCalled();
        expect(
            screen.getByRole('button', {
                name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.approveOnly',
            }),
        ).toBeEnabled();
        expect(
            screen.queryByRole('button', {
                name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.approveAndExecute',
            }),
        ).not.toBeInTheDocument();

        await userEvent.click(
            screen.getByRole('button', {
                name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.moreVotingOptions',
            }),
        );
        expect(
            screen.getByRole('menuitemradio', {
                name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.approveOnly',
            }),
        ).toHaveAttribute('aria-checked', 'true');
        await userEvent.click(
            screen.getByRole('menuitemradio', {
                name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.approveAndExecute',
            }),
        );
        expect(dialogOpen).not.toHaveBeenCalled();

        await userEvent.click(
            screen.getByRole('button', {
                name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.approveAndExecute',
            }),
        );
        expect(dialogOpen).toHaveBeenCalledWith(
            SafeDialogId.PROPOSAL_TRANSACTION,
            expect.objectContaining({
                params: expect.objectContaining({ bundleExecution: true }),
            }),
        );
    });

    it('uses bundled approval as the direct default action', async () => {
        mockBodyState({ transaction: {} });

        renderCard();
        await userEvent.click(
            screen.getByRole('button', {
                name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.approveAndExecute',
            }),
        );

        expect(dialogOpen).toHaveBeenCalledWith(
            SafeDialogId.PROPOSAL_TRANSACTION,
            expect.objectContaining({
                params: expect.objectContaining({ bundleExecution: true }),
            }),
        );
    });

    it('routes the sign-only primary click through the vote guard', async () => {
        const check = jest.fn();
        usePermissionCheckGuardSpy.mockReturnValue({
            check,
            result: false,
        });
        mockBodyState({ transaction: {} });

        renderCard();
        await selectVoteMode('approveOnly');

        expect(check).not.toHaveBeenCalled();
        expect(dialogOpen).not.toHaveBeenCalled();

        await clickPrimaryAction('approveOnly');

        expect(check).toHaveBeenCalled();
        expect(dialogOpen).not.toHaveBeenCalled();
    });

    it('keeps an unsigned owner able to sign when quorum is queued', async () => {
        mockBodyState({
            safe: { owners: [owner, otherOwner], nonce: '4' },
            transaction: {
                confirmations: [
                    generateSafeConfirmation({ owner: otherOwner }),
                ],
                nonce: '6',
            },
        });

        renderCard();
        const action = screen.getByRole('button', {
            name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.approve',
        });
        expect(action).toBeEnabled();
        expect(
            screen.queryByRole('button', {
                name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.moreVotingOptions',
            }),
        ).not.toBeInTheDocument();
        await userEvent.click(action);

        expect(dialogOpen).toHaveBeenCalledWith(
            SafeDialogId.PROPOSAL_TRANSACTION,
            expect.objectContaining({
                params: expect.objectContaining({ bundleExecution: false }),
            }),
        );
    });

    it('keeps a signed owner on execute-only after quorum', async () => {
        mockBodyState({
            transaction: {
                confirmations: [generateSafeConfirmation({ owner })],
            },
        });

        renderCard();
        const action = screen.getByRole('button', {
            name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.executeSafeTransaction',
        });
        expect(action).toBeEnabled();
        expect(
            screen.queryByRole('button', {
                name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.moreVotingOptions',
            }),
        ).not.toBeInTheDocument();
        await userEvent.click(action);

        expect(dialogOpen).toHaveBeenCalledWith(
            SafeDialogId.PROPOSAL_TRANSACTION,
            expect.objectContaining({
                params: expect.objectContaining({ bundleExecution: true }),
            }),
        );
    });

    it('offers the same bundled and sign-only choices for veto', async () => {
        mockBodyState({ transaction: {} });

        renderCard({ isVeto: true });
        const bundledAction = screen.getByRole('button', {
            name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.vetoAndExecute',
        });
        expect(bundledAction).toBeEnabled();
        await userEvent.click(bundledAction);
        expect(dialogOpen).toHaveBeenCalledWith(
            SafeDialogId.PROPOSAL_TRANSACTION,
            expect.objectContaining({
                params: expect.objectContaining({
                    bundleExecution: true,
                    isVeto: true,
                }),
            }),
        );

        dialogOpen.mockClear();
        await selectVoteMode('vetoOnly');
        expect(dialogOpen).not.toHaveBeenCalled();
        expect(
            screen.getByRole('button', {
                name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.vetoOnly',
            }),
        ).toBeEnabled();

        await clickPrimaryAction('vetoOnly');

        expect(dialogOpen).toHaveBeenCalledWith(
            SafeDialogId.PROPOSAL_TRANSACTION,
            expect.objectContaining({
                params: expect.objectContaining({
                    bundleExecution: false,
                    isVeto: true,
                }),
            }),
        );
    });

    it('opens the Safe dialog with bundled execution for approve-and-execute', async () => {
        mockBodyState({ transaction: {} });

        renderCard();
        await clickVoteAction('approveAndExecute');

        expect(dialogOpen).toHaveBeenCalledTimes(1);
        expect(dialogOpen).toHaveBeenCalledWith(
            SafeDialogId.PROPOSAL_TRANSACTION,
            expect.objectContaining({
                params: expect.objectContaining({ bundleExecution: true }),
            }),
        );
    });

    it('opens the Safe dialog without bundled execution for approve-only', async () => {
        mockBodyState({ transaction: {} });

        renderCard();
        await clickVoteAction('approveOnly');

        expect(dialogOpen).toHaveBeenCalledTimes(1);
        expect(dialogOpen).toHaveBeenCalledWith(
            SafeDialogId.PROPOSAL_TRANSACTION,
            expect.objectContaining({
                params: expect.objectContaining({ bundleExecution: false }),
            }),
        );
    });

    it('links a queued report to the Safe on the block explorer', () => {
        mockBodyState({ transaction: { nonce: '4' } });

        renderCard();

        expect(
            screen.getByRole('link', { name: explorerLinkName }),
        ).toHaveAttribute('href', addressHref);
    });

    it('shows no explorer link while nothing is queued and the queue is read', () => {
        renderCard();

        expect(
            screen.queryByRole('link', { name: explorerLinkName }),
        ).not.toBeInTheDocument();
    });

    it('shows the explorer link for stale reads but hides the vote action', () => {
        useSafeBodyStateSpy.mockReturnValue({ ...baseState, isStale: true });

        renderCard();

        expect(
            screen.getByText(
                'app.plugins.safeMultisig.safeMultisigSubmitVote.unreachable',
            ),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                'app.plugins.safeMultisig.safeMultisigSubmitVote.unreachableDescription',
            ),
        ).toBeInTheDocument();
        expect(
            screen.getByRole('button', {
                name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.retry',
            }),
        ).toBeEnabled();
        expect(
            screen.queryByRole('button', {
                name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.approve',
            }),
        ).not.toBeInTheDocument();
        expect(
            screen.getByRole('link', { name: explorerLinkName }),
        ).toHaveAttribute('href', addressHref);
    });

    it('uses the no-data read description and keeps settled cards suppressed during errors', () => {
        useSafeBodyStateSpy.mockReturnValue({
            ...baseState,
            safeInfo: undefined,
            isError: true,
            settledResultType: SppProposalType.APPROVAL,
            settledReport: createSettledReport(),
        });

        renderCard();

        expect(
            screen.getByText(
                'app.plugins.safeMultisig.safeMultisigSubmitVote.unreachable',
            ),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                'app.plugins.safeMultisig.safeMultisigSubmitVote.noDataDescription',
            ),
        ).toBeInTheDocument();
        expect(
            screen.queryByRole('link', {
                name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.approvedAndExecuted',
            }),
        ).not.toBeInTheDocument();
    });

    it('offers neither retry nor an action, only the explorer, while reads are rate limited', () => {
        mockBodyState(
            { transaction: { nonce: '4' } },
            { isError: true, isRateLimited: true, isStale: true },
        );

        renderCard();

        expect(
            screen.getByText(
                'app.plugins.safeMultisig.safeMultisigSubmitVote.rateLimited',
            ),
        ).toBeInTheDocument();
        expect(screen.getAllByRole('alert')).toHaveLength(1);
        expect(
            screen.queryByRole('button', {
                name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.retry',
            }),
        ).not.toBeInTheDocument();
        expect(
            screen.queryByRole('button', {
                name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.approve',
            }),
        ).not.toBeInTheDocument();
        expect(
            screen.getByRole('link', { name: explorerLinkName }),
        ).toHaveAttribute('href', addressHref);
    });

    it('disables the action while Safe reads are loading', () => {
        useSafeBodyStateSpy.mockReturnValue({ ...baseState, isLoading: true });

        renderCard();

        expect(
            screen.getByRole('button', {
                name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.approveAndExecute',
            }),
        ).toBeDisabled();
    });

    it('splits the nonce competition warning into a headline and description', () => {
        mockBodyState({
            safe: { threshold: 2 },
            transaction: {
                confirmations: [generateSafeConfirmation({ owner })],
            },
            hasNonceCompetition: true,
        });

        renderCard();

        expect(
            screen.getByText(
                'app.plugins.safeMultisig.safeMultisigSubmitVote.nonceShared',
            ),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                'app.plugins.safeMultisig.safeMultisigSubmitVote.nonceSharedDescription',
            ),
        ).toBeInTheDocument();
    });

    it('splits the queued-behind-nonce warning and suppresses the threshold note', () => {
        mockBodyState({
            safe: { nonce: '4' },
            transaction: {
                confirmations: [generateSafeConfirmation({ owner })],
                nonce: '6',
            },
        });

        renderCard();

        expect(
            screen.getByRole('button', {
                name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.executeSafeTransaction',
            }),
        ).toBeDisabled();
        expect(
            screen.getByText(
                'app.plugins.safeMultisig.safeMultisigSubmitVote.nonceQueued (currentNonce=4)',
            ),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                'app.plugins.safeMultisig.safeMultisigSubmitVote.nonceQueuedDescription (transactionNonce=6)',
            ),
        ).toBeInTheDocument();
        expect(
            screen.queryByText(
                'app.plugins.safeMultisig.safeMultisigSubmitVote.awaitingExecution',
            ),
        ).not.toBeInTheDocument();
    });

    it('names and links the proposal occupying the current nonce, in its own DAO', () => {
        const blockerDao = generateDao({
            id: 'other-dao',
            address: '0x0000000000000000000000000000000000000099',
            network: Network.ETHEREUM_SEPOLIA,
            plugins: [
                generateDaoPlugin({
                    address: '0x0000000000000000000000000000000000000077',
                    interfaceType: PluginInterfaceType.MULTISIG,
                    slug: 'tlt',
                }),
            ],
        });
        useDaoSpy.mockReturnValue({
            data: blockerDao,
        } as UseQueryResult<IDao, Error>);
        mockBodyState(
            { safe: { threshold: 2, nonce: '7' }, transaction: { nonce: '8' } },
            {
                nonceBlockerReport: {
                    daoId: 'other-dao',
                    bodyId: '0x0000000000000000000000000000000000000077',
                    proposalId: 1,
                    stageId: 0,
                    resultType: 1,
                },
            },
        );

        renderCard();

        expect(
            screen.getByText(
                'app.plugins.safeMultisig.safeMultisigSubmitVote.nonceQueuedDescriptionBlocker (transactionNonce=8)',
                {
                    // The sentence continues into the linked proposal slug.
                    exact: false,
                },
            ),
        ).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'TLT-1' })).toHaveAttribute(
            'href',
            '/dao/ethereum-sepolia/0x0000000000000000000000000000000000000099/proposals/TLT-1',
        );
    });

    it('links the proposal occupying the current nonce to its workspace account page inside a workspace', () => {
        const blockerDaoAddress = '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419';
        const blockerDao = generateDao({
            id: 'other-dao',
            address: blockerDaoAddress.toLowerCase(),
            network: Network.ETHEREUM_SEPOLIA,
            plugins: [
                generateDaoPlugin({
                    address: '0x0000000000000000000000000000000000000077',
                    interfaceType: PluginInterfaceType.MULTISIG,
                    slug: 'tlt',
                }),
            ],
        });
        useDaoSpy.mockReturnValue({
            data: blockerDao,
        } as UseQueryResult<IDao, Error>);
        mockBodyState(
            { safe: { threshold: 2, nonce: '7' }, transaction: { nonce: '8' } },
            {
                nonceBlockerReport: {
                    daoId: 'other-dao',
                    bodyId: '0x0000000000000000000000000000000000000077',
                    proposalId: 1,
                    stageId: 0,
                    resultType: 1,
                },
            },
        );

        renderCard(undefined, undefined, {
            kind: 'workspace',
            ws: 'abc',
            scope: 'scope-id',
        });

        expect(screen.getByRole('link', { name: 'TLT-1' })).toHaveAttribute(
            'href',
            `/account/ethereum-sepolia/${blockerDaoAddress}/proposals/TLT-1?ws=abc&scope=scope-id`,
        );
    });

    it('keeps the plain queued warning when the blocking transaction does not resolve to a proposal', () => {
        useDaoSpy.mockReturnValue({
            data: undefined,
        } as UseQueryResult<IDao, Error>);
        mockBodyState(
            { safe: { threshold: 2, nonce: '7' }, transaction: { nonce: '8' } },
            {
                nonceBlockerReport: {
                    daoId: 'unknown-dao',
                    bodyId: '0x0000000000000000000000000000000000000088',
                    proposalId: 3,
                    stageId: 0,
                    resultType: 1,
                },
            },
        );

        renderCard();

        expect(
            screen.getByText(
                'app.plugins.safeMultisig.safeMultisigSubmitVote.nonceQueuedDescription (transactionNonce=8)',
            ),
        ).toBeInTheDocument();
        expect(
            screen.queryByRole('link', { name: 'TLT-3' }),
        ).not.toBeInTheDocument();
    });

    it('shows a queued warning before threshold without disabling sign-only', () => {
        mockBodyState({
            safe: { threshold: 2, nonce: '7' },
            transaction: { nonce: '8' },
        });

        renderCard();

        expect(
            screen.getByText(
                'app.plugins.safeMultisig.safeMultisigSubmitVote.nonceQueued (currentNonce=7)',
            ),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                'app.plugins.safeMultisig.safeMultisigSubmitVote.nonceQueuedDescription (transactionNonce=8)',
            ),
        ).toBeInTheDocument();
        expect(
            screen.getByRole('button', {
                name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.approve',
            }),
        ).toBeEnabled();
        expect(
            screen.queryByRole('button', {
                name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.executeSafeTransaction',
            }),
        ).not.toBeInTheDocument();
    });

    it('renders a signed waiting-owner state as a linked secondary checkmark', () => {
        mockBodyState({
            safe: { threshold: 2 },
            transaction: {
                confirmations: [generateSafeConfirmation({ owner })],
            },
        });

        renderCard();

        const completedAction = screen.getByRole('link', {
            name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.approved',
        });
        const explorerLink = screen.getByRole('link', {
            name: explorerLinkName,
        });

        expect(completedAction).toHaveAttribute('href', addressHref);
        expect(explorerLink).toHaveAttribute('href', addressHref);
        expect(explorerLink).toHaveAttribute('target', '_blank');
    });

    it('disables a signed waiting action on a network with no block explorer', () => {
        mockBodyState({
            safe: { threshold: 2 },
            transaction: {
                confirmations: [generateSafeConfirmation({ owner })],
            },
        });

        // The test wagmi configuration holds no ZKsync chain, so no explorer resolves.
        renderCard({
            proposal: { ...proposal, network: Network.ZKSYNC_MAINNET },
        });

        expect(
            screen.getByRole('button', {
                name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.approved',
            }),
        ).toBeDisabled();
    });

    it('renders a recovered settled result as a linked completed action', () => {
        mockBodyState(
            {
                transaction: {
                    confirmations: [generateSafeConfirmation({ owner })],
                    nonce: '6',
                },
            },
            {
                canStillAffectOutcome: false,
                isStageCurrent: false,
                settledResultType: SppProposalType.APPROVAL,
                settledReport: createSettledReport(),
            },
        );

        renderCard();

        const action = screen.getByRole('link', {
            name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.approvedAndExecuted',
        });
        expect(action).toHaveAttribute('href', executionHref);
        expect(action).toBeEnabled();
        expect(
            screen.queryByRole('link', { name: explorerLinkName }),
        ).not.toBeInTheDocument();
        expect(
            screen.queryByText(
                'app.plugins.safeMultisig.safeMultisigSubmitVote.nonceQueued (currentNonce=0)',
            ),
        ).not.toBeInTheDocument();
        expect(
            screen.queryByRole('button', {
                name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.approve',
            }),
        ).not.toBeInTheDocument();
    });

    it('splits the superseded warning and keeps the re-queue action', () => {
        mockBodyState({ safe: { nonce: '1' }, transaction: { nonce: '0' } });

        renderCard();

        expect(
            screen.getByText(
                'app.plugins.safeMultisig.safeMultisigSubmitVote.replaced',
            ),
        ).toBeInTheDocument();
        expect(
            screen.getByText(
                'app.plugins.safeMultisig.safeMultisigSubmitVote.replacedDescription',
            ),
        ).toBeInTheDocument();
        expect(
            screen.getByRole('button', {
                name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.approveAndRequeue',
            }),
        ).toBeEnabled();
    });

    it('links a settled result without an execution hash to the Safe on the block explorer', () => {
        const settledReport = createSettledReport();
        useSafeBodyStateSpy.mockReturnValue({
            ...baseState,
            canStillAffectOutcome: false,
            settledResultType: SppProposalType.APPROVAL,
            settledReport: {
                ...settledReport,
                transaction: {
                    ...settledReport.transaction,
                    transactionHash: undefined,
                },
            },
        });

        renderCard();

        expect(
            screen.getByRole('link', {
                name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.approvedAndExecuted',
            }),
        ).toHaveAttribute('href', addressHref);
    });

    it('proposes the report again for an owner who approved the replaced one', async () => {
        mockBodyState({
            safe: { nonce: '1', threshold: 2 },
            transaction: {
                nonce: '0',
                confirmations: [generateSafeConfirmation({ owner })],
            },
        });

        renderCard();
        await userEvent.click(
            screen.getByRole('button', {
                name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.approveAndRequeue',
            }),
        );

        expect(dialogOpen).toHaveBeenCalledWith(
            SafeDialogId.PROPOSAL_TRANSACTION,
            expect.objectContaining({
                params: expect.objectContaining({
                    bundleExecution: false,
                    pendingTransaction: undefined,
                }),
            }),
        );
    });

    it.each([
        { label: 'no connected wallet', wallet: null },
        {
            label: 'a wallet that is not an owner',
            wallet: { address: otherOwner, isContractWallet: false },
        },
    ])('offers the same choices to $label', ({ wallet }) => {
        mockBodyState({ transaction: {}, wallet });

        renderCard();

        expect(
            screen.getByRole('button', {
                name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.approveAndExecute',
            }),
        ).toBeEnabled();
    });

    it('proposes a new report without executing while the current nonce is taken', () => {
        mockBodyState({ isCurrentNonceFree: false });

        renderCard();

        expect(
            screen.getByRole('button', {
                name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.approve',
            }),
        ).toBeEnabled();
        expect(
            screen.queryByRole('button', {
                name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.moreVotingOptions',
            }),
        ).not.toBeInTheDocument();
    });

    it.each([
        {
            label: 'propose a report',
            transaction: undefined,
            action: 'approve',
        },
        {
            label: 'execute with only its on-chain approval',
            transaction: {
                confirmations: [
                    generateSafeConfirmation({
                        owner,
                        signature: `0x${'0'.repeat(128)}01`,
                    }),
                ],
            },
            action: 'executeSafeTransaction',
        },
    ])(
        'explains why a contract wallet cannot $label',
        ({ transaction, action }) => {
            mockBodyState({
                transaction,
                wallet: { address: owner, isContractWallet: true },
            });

            renderCard();

            expect(
                screen.getByRole('button', {
                    name: `app.plugins.safeMultisig.safeMultisigSubmitVote.${action}`,
                }),
            ).toBeDisabled();
            expect(
                screen.getByText(
                    'app.plugins.safeMultisig.safeMultisigSubmitVote.contractWalletUnsupported',
                ),
            ).toBeInTheDocument();
        },
    );

    it('lets a contract wallet approve a queued report it cannot execute', () => {
        mockBodyState({
            transaction: {},
            wallet: { address: owner, isContractWallet: true },
        });

        renderCard();

        expect(
            screen.getByRole('button', {
                name: 'app.plugins.safeMultisig.safeMultisigSubmitVote.approve',
            }),
        ).toBeEnabled();
        expect(
            screen.queryByText(
                'app.plugins.safeMultisig.safeMultisigSubmitVote.contractWalletUnsupported',
            ),
        ).not.toBeInTheDocument();
    });
});
