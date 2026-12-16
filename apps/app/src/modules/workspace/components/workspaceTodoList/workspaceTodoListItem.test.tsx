import { addressUtils, GukModulesProvider } from '@aragon/gov-ui-kit';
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
    type IWorkspaceTodoListItemProps,
    WorkspaceTodoListItem,
} from './workspaceTodoListItem';

describe('<WorkspaceTodoListItem /> component', () => {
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
        props?: Partial<IWorkspaceTodoListItemProps>,
    ) => {
        const completeProps: IWorkspaceTodoListItemProps = {
            todo: buildProposalTodo(),
            ...props,
        };

        return (
            <GukModulesProvider>
                <AddressBookWrapper names={{ [safeAddress]: 'Treasury Safe' }}>
                    <WorkspaceTodoListItem {...completeProps} />
                </AddressBookWrapper>
            </GukModulesProvider>
        );
    };

    describe('proposal', () => {
        it('titles the row with the proposal, identified by its slug', () => {
            render(createTestComponent());

            expect(
                screen.getByText('Ecosystem incentives'),
            ).toBeInTheDocument();
            expect(screen.getByText('GOV-3')).toBeInTheDocument();
        });

        it('does not repeat the slug titling an untitled proposal', () => {
            const todo = buildProposalTodo();
            todo.proposal.title = '';
            render(createTestComponent({ todo }));

            expect(screen.getAllByText('GOV-3')).toHaveLength(1);
        });

        it('tells how long the vote window stays open', () => {
            render(createTestComponent());

            // The duration rounds with the clock of the run, so only its shape is asserted.
            expect(screen.getByText(/^\d+ days left$/)).toBeInTheDocument();
        });

        it('tells no time left when the end of the vote window is unknown', () => {
            const todo = buildProposalTodo();
            todo.proposal.voteEndDate = Number.NaN;
            render(createTestComponent({ todo }));

            expect(
                screen.getByText('Ecosystem incentives'),
            ).toBeInTheDocument();
            expect(screen.queryByText(/left$/)).not.toBeInTheDocument();
        });

        it('calls for a vote and links to the proposal page of its account', () => {
            render(createTestComponent());

            expect(
                screen.getByText(/item\.proposal\.action$/),
            ).toBeInTheDocument();
            expect(screen.getByRole('link')).toHaveAttribute(
                'href',
                `/account/${network}/${daoAddress}/proposals/GOV-3?ws=my-workspace&scope=${daoAccountId}`,
            );
        });

        it('links to the proposals of the scope when its plugin does not resolve', () => {
            render(
                createTestComponent({
                    todo: buildProposalTodo({ dao: generateDao() }),
                }),
            );

            expect(screen.getByRole('link')).toHaveAttribute(
                'href',
                `/proposals?ws=my-workspace&scope=${daoAccountId}`,
            );
        });
    });

    describe('Safe transaction', () => {
        it('titles the row as the transactions page does, with the account and its nonce', () => {
            render(createTestComponent({ todo: buildTransactionTodo() }));

            expect(screen.getByText('Treasury Safe')).toBeInTheDocument();
            expect(screen.getByText('TS-12')).toBeInTheDocument();
        });

        it('titles an unnamed account with its address as a popover trigger', () => {
            render(
                <GukModulesProvider>
                    <WorkspaceTodoListItem todo={buildTransactionTodo()} />
                </GukModulesProvider>,
            );

            const title = screen.getByText(
                addressUtils.truncateAddress(safeAddress),
            );
            expect(title.closest('[data-address-trigger]')).not.toBeNull();
        });

        it('counts the signatures against the threshold read from the Safe', () => {
            render(createTestComponent({ todo: buildTransactionTodo() }));

            expect(
                screen.getByText(
                    /item\.transaction\.signatures \(count=1,required=2\)$/,
                ),
            ).toBeInTheDocument();
        });

        it('falls back to the queue threshold when the Safe could not be read', () => {
            render(
                createTestComponent({
                    todo: buildTransactionTodo({ safeInfo: null }),
                }),
            );

            expect(
                screen.getByText(/\(count=1,required=3\)$/),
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
                    /item\.transaction\.signaturesNonceRival \(count=1,required=2\)$/,
                ),
            ).toBeInTheDocument();
        });

        it('calls for a signature and links to the transaction among the ones of the scope', () => {
            const todo = buildTransactionTodo();
            render(createTestComponent({ todo }));

            expect(
                screen.getByText(/item\.transaction\.action$/),
            ).toBeInTheDocument();
            expect(screen.getByRole('link')).toHaveAttribute(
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

        it('tracks a to-do opened from the list', async () => {
            render(createTestComponent());

            await userEvent.click(screen.getByRole('link'));

            expect(trackSpy).toHaveBeenCalledTimes(1);
            expect(trackSpy).toHaveBeenCalledWith(
                'todo_click',
                { todoType: 'proposal', source: 'list' },
                { targetNetwork: dao.network, targetAddress: dao.address },
            );
        });
    });
});
