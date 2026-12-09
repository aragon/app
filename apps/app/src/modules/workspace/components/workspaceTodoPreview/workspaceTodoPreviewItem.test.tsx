import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import * as NextNavigation from 'next/navigation';
import { generateProposal } from '@/modules/governance/testUtils';
import { Network, PluginInterfaceType } from '@/shared/api/daoService';
import {
    generateDao,
    generateDaoPlugin,
    generateSafeInfo,
    generateSafeTransaction,
} from '@/shared/testUtils';
import { AddressBookWrapper } from '@/shared/testUtils/addressBookTestUtils';
import { plausibleAnalyticsUtils } from '@/shared/utils/plausibleAnalyticsUtils';
import { testLogger } from '@/test/utils';
import {
    type IWorkspaceAccount,
    WorkspaceAccountType,
} from '../../api/workspaceService';
import {
    type IWorkspaceTodoProposalItem,
    type IWorkspaceTodoTransactionItem,
    WorkspaceTodoType,
} from '../../hooks/useWorkspaceTodoData';
import { workspaceTransactionUtils } from '../../utils/workspaceTransactionUtils';
import { workspaceUtils } from '../../utils/workspaceUtils';
import {
    type IWorkspaceTodoPreviewItemProps,
    WorkspaceTodoPreviewItem,
} from './workspaceTodoPreviewItem';

describe('<WorkspaceTodoPreviewItem /> component', () => {
    const network = Network.ETHEREUM_SEPOLIA;
    const daoAddress = '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5';
    const pluginAddress = '0xA941b1C1D9aDC88C9241aA3ACA59E8B8f0386419';
    const safeAddress = '0x1c8Cae0e29e1a0dc65f0f0E4C74DCE9f9C9F4a2B';

    const daoAccountId = workspaceUtils.buildAccountId({
        network,
        address: daoAddress,
    });

    const dao = generateDao({
        network,
        address: daoAddress,
        name: 'Demo DAO',
        plugins: [
            generateDaoPlugin({
                address: pluginAddress,
                slug: 'gov',
                interfaceType: PluginInterfaceType.MULTISIG,
            }),
        ],
    });

    const safeAccount: IWorkspaceAccount = {
        id: workspaceUtils.buildAccountId({ network, address: safeAddress }),
        type: WorkspaceAccountType.SAFE,
        network,
        address: safeAddress,
    };

    const buildProposalTodo = (
        todo?: Partial<IWorkspaceTodoProposalItem>,
    ): IWorkspaceTodoProposalItem => ({
        type: WorkspaceTodoType.PROPOSAL,
        proposal: {
            ...generateProposal({
                network,
                daoAddress,
                pluginAddress,
                incrementalId: 3,
                title: 'Ecosystem incentives',
            }),
            // Five days and a bit, so the relative date rounds to five days for the whole test run.
            voteEndDate: Math.floor(Date.now() / 1000) + 5 * 24 * 3600 + 3600,
        },
        dao,
        ...todo,
    });

    const buildTransactionTodo = (
        todo?: Partial<IWorkspaceTodoTransactionItem>,
    ): IWorkspaceTodoTransactionItem => ({
        type: WorkspaceTodoType.TRANSACTION,
        account: safeAccount,
        safeInfo: generateSafeInfo({ threshold: 2 }),
        transaction: generateSafeTransaction({
            safeTxHash: `0x${'1'.repeat(64)}`,
            nonce: '12',
            confirmations: [
                { owner: '0xOwner', signature: '0x', submissionDate: '' },
            ] as never,
            confirmationsRequired: 3,
        }),
        hasNonceRival: false,
        ...todo,
    });

    const useSearchParamsSpy = jest.spyOn(NextNavigation, 'useSearchParams');

    beforeEach(() => {
        useSearchParamsSpy.mockReturnValue(
            new URLSearchParams(
                `ws=my-workspace&scope=${daoAccountId}`,
            ) as unknown as ReturnType<typeof NextNavigation.useSearchParams>,
        );
    });

    afterEach(() => {
        useSearchParamsSpy.mockReset();
    });

    const createTestComponent = (
        props?: Partial<IWorkspaceTodoPreviewItemProps>,
    ) => {
        const completeProps: IWorkspaceTodoPreviewItemProps = {
            todo: buildProposalTodo(),
            ...props,
        };

        return (
            <GukModulesProvider>
                <AddressBookWrapper names={{ [safeAddress]: 'Treasury' }}>
                    <WorkspaceTodoPreviewItem {...completeProps} />
                </AddressBookWrapper>
            </GukModulesProvider>
        );
    };

    describe('proposal', () => {
        it('titles the row with the proposal slug and title', () => {
            render(createTestComponent());

            expect(
                screen.getByText(
                    /workspaceTodoPreview\.proposal\.title \(slug=GOV-3,title=Ecosystem incentives\)/,
                ),
            ).toBeInTheDocument();
        });

        it('titles an untitled proposal with its slug alone', () => {
            const todo = buildProposalTodo();
            todo.proposal.title = '';
            render(createTestComponent({ todo }));

            expect(screen.getByText('GOV-3')).toBeInTheDocument();
        });

        it('tells when the vote window closes', () => {
            render(createTestComponent());

            expect(
                // The relative date rounds with the clock of the run, so only its shape is asserted.
                screen.getByText(
                    /workspaceTodoPreview\.proposal\.meta \(date=in \d+ days\)/,
                ),
            ).toBeInTheDocument();
        });

        it('only calls for a vote when the end of the vote window is unknown', () => {
            const todo = buildProposalTodo();
            todo.proposal.voteEndDate = Number.NaN;
            render(createTestComponent({ todo }));

            expect(
                screen.queryByText(/workspaceTodoPreview\.proposal\.meta/),
            ).not.toBeInTheDocument();
            // Once as what to do about the row, once as its button.
            expect(
                screen.getAllByText(/workspaceTodoPreview\.proposal\.action$/),
            ).toHaveLength(2);
        });

        it('links the vote button to the proposal page of its account', () => {
            render(createTestComponent());

            expect(
                screen.getByRole('link', {
                    name: /workspaceTodoPreview\.proposal\.action$/,
                }),
            ).toHaveAttribute(
                'href',
                `/account/${network}/${daoAddress}/proposals/GOV-3?ws=my-workspace&scope=${daoAccountId}`,
            );
        });
    });

    describe('Safe transaction', () => {
        it('titles the row with the nonce and counts the signatures against the Safe threshold', () => {
            render(createTestComponent({ todo: buildTransactionTodo() }));

            expect(
                screen.getByText(
                    /workspaceTodoPreview\.transaction\.title \(nonce=12\)/,
                ),
            ).toBeInTheDocument();
            expect(
                screen.getByText(
                    /workspaceTodoPreview\.transaction\.meta \(account=Treasury,count=1,required=2\)$/,
                ),
            ).toBeInTheDocument();
        });

        it('flags a nonce conflict', () => {
            render(
                createTestComponent({
                    todo: buildTransactionTodo({ hasNonceRival: true }),
                }),
            );

            expect(
                screen.getByText(
                    /workspaceTodoPreview\.transaction\.nonceRival$/,
                ),
            ).toBeInTheDocument();
        });

        it('links the sign button to the transaction among the ones of the scope', () => {
            const todo = buildTransactionTodo();
            render(createTestComponent({ todo }));

            expect(
                screen.getByRole('link', {
                    name: /workspaceTodoPreview\.transaction\.action$/,
                }),
            ).toHaveAttribute(
                'href',
                workspaceTransactionUtils.getSafeTransactionUrl(
                    todo.transaction.safeTxHash,
                    { ws: 'my-workspace', scope: daoAccountId },
                ),
            );
        });
    });

    describe('analytics', () => {
        const trackSpy = jest.spyOn(plausibleAnalyticsUtils, 'track');

        beforeEach(() => {
            trackSpy.mockClear().mockImplementation(() => undefined);
            testLogger.suppressErrors(); // suppress navigation not implemented error
        });

        afterEach(() => {
            trackSpy.mockReset();
        });

        it('tracks a to-do opened from the preview', async () => {
            render(createTestComponent());

            await userEvent.click(screen.getByRole('link'));

            expect(trackSpy).toHaveBeenCalledTimes(1);
            expect(trackSpy).toHaveBeenCalledWith(
                'todo_click',
                { todoType: 'proposal', source: 'preview' },
                { targetNetwork: dao.network, targetAddress: dao.address },
            );
        });
    });
});
