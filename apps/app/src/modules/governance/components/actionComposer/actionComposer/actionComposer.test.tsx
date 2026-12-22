import { GukModulesProvider, IconType } from '@aragon/gov-ui-kit';
import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { generateTokenPluginSettings } from '@/plugins/tokenPlugin/testUtils';
import { TokenProposalActionType } from '@/plugins/tokenPlugin/types';
import * as daoService from '@/shared/api/daoService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { DialogProvider } from '@/shared/components/dialogProvider';
import {
    generateDao,
    generateDaoPlugin,
    generateDialogContext,
    generateReactQueryResultLoading,
    generateReactQueryResultSuccess,
} from '@/shared/testUtils';
import { ProposalActionType } from '../../../api/governanceService';
import { smartContractService } from '../../../api/smartContractService';
import { GovernanceDialogId } from '../../../constants/governanceDialogId';
import type { IWalletConnectActionDialogParams } from '../../../dialogs/walletConnectActionDialog';
import {
    generateAllowedAction,
    generateProposalAction,
} from '../../../testUtils';
import { ImportedContractAbisProvider } from '../../importedContractAbisProvider';
import type { IActionComposerProps } from './actionComposer';
import { ActionComposer } from './actionComposer';

describe('ActionComposer', () => {
    const useDaoSpy = jest.spyOn(daoService, 'useDao');
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    // jsdom has no layout, so no scrolling: the menu scrolls its active item into view through this call.
    const scrollIntoView = jest.fn();

    beforeEach(() => {
        Element.prototype.scrollIntoView = scrollIntoView;
        useDaoSpy.mockReturnValue(
            generateReactQueryResultSuccess({ data: generateDao() }),
        );
        useDialogContextSpy.mockReturnValue(generateDialogContext());
    });

    afterEach(() => {
        scrollIntoView.mockReset();
        useDaoSpy.mockReset();
        useDialogContextSpy.mockReset();
    });

    const createTestComponent = (props?: Partial<IActionComposerProps>) => {
        const completeProps: IActionComposerProps = {
            daoId: 'dao-1',
            onAddAction: jest.fn(),
            ...props,
        };

        return (
            <GukModulesProvider>
                <DialogProvider>
                    <ImportedContractAbisProvider>
                        <ActionComposer {...completeProps} />
                    </ImportedContractAbisProvider>
                </DialogProvider>
            </GukModulesProvider>
        );
    };

    const connectEntry = 'app.governance.actionComposer.customItem.CONNECT_APP';
    const uploadEntry =
        'app.governance.actionComposer.customItem.UPLOAD_ACTIONS';
    const invalidFile =
        'app.governance.createProposalForm.actionsImportExport.errors.invalidJSON';

    // The search opens from "Add action"; its entries are the options of the list.
    const openSearch = async () => {
        await userEvent.click(
            screen.getByRole('button', {
                name: 'app.governance.actionComposer.addAction',
            }),
        );
        return screen.getByRole('combobox');
    };

    const queryEntry = (name: string) =>
        screen.queryByRole('option', { name: new RegExp(name) });

    const pickEntry = async (name: string) => {
        await openSearch();
        await userEvent.click(
            screen.getByRole('option', { name: new RegExp(name) }),
        );
    };

    const dropOnZone = (files: File[], types = ['Files']) => {
        const zone = screen.getByTestId('action-composer-zone');
        const dataTransfer = {
            files: { item: (index: number) => files[index] ?? null },
            types,
        };
        fireEvent.dragOver(zone, { dataTransfer });
        fireEvent.drop(zone, { dataTransfer });
    };

    it('offers WalletConnect in the search by default', async () => {
        render(createTestComponent());
        await openSearch();
        expect(queryEntry(connectEntry)).toBeInTheDocument();
    });

    // WalletConnect requests become actions of the list being built, which shows their addresses in full: they never
    // go to the wallet on their own.
    it('adds the actions of WalletConnect requests to the actions being built', async () => {
        const open = jest.fn();
        useDialogContextSpy.mockReturnValue(generateDialogContext({ open }));
        const onAddAction = jest.fn();
        const action = generateProposalAction();
        render(createTestComponent({ onAddAction }));

        await pickEntry(connectEntry);
        const [dialogId, { params }] = open.mock.calls[0] as [
            string,
            { params: IWalletConnectActionDialogParams },
        ];
        params.onAddActionsClick([action]);

        expect(dialogId).toEqual(GovernanceDialogId.WALLET_CONNECT_ACTION);
        expect(onAddAction).toHaveBeenCalledWith([
            expect.objectContaining({
                daoId: 'dao-1',
                to: action.to,
                data: action.data,
            }),
        ]);
    });

    it('does not offer WalletConnect when hideWalletConnect is true', async () => {
        render(createTestComponent({ hideWalletConnect: true }));
        await openSearch();
        expect(queryEntry(connectEntry)).not.toBeInTheDocument();
    });

    describe('actions added through WalletConnect', () => {
        const receiver = '0x2222222222222222222222222222222222222222';
        const token = '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238';
        const rawAmount = '2500000';

        // An ERC-20 transfer as the backend decodes a dApp request: typed as a transfer, with the raw amount.
        const decodedTransfer = generateProposalAction({
            type: ProposalActionType.TRANSFER,
            from: '0x0000000000000000000000000000000000000001',
            to: token,
            value: '0',
            data: '0xa9059cbb',
            inputData: {
                function: 'transfer',
                contract: 'USDC',
                parameters: [
                    { name: '_to', type: 'address', value: receiver },
                    { name: '_value', type: 'uint256', value: rawAmount },
                ],
            },
        });

        const addThroughWalletConnect = async (
            props: Partial<IActionComposerProps>,
        ) => {
            const openMock = jest.fn();
            useDialogContextSpy.mockReturnValue(
                generateDialogContext({ open: openMock }),
            );
            const onAddAction = jest.fn();
            render(createTestComponent({ ...props, onAddAction }));

            await pickEntry(connectEntry);
            const { params } = openMock.mock.calls[0][1] as {
                params: IWalletConnectActionDialogParams;
            };
            act(() => params.onAddActionsClick([decodedTransfer]));

            return onAddAction;
        };

        it('shapes a transfer for the transfer view outside DAO context, sent from the account', async () => {
            useDaoSpy.mockReturnValue(
                generateReactQueryResultLoading() as ReturnType<
                    typeof daoService.useDao
                >,
            );
            const accountAddress = '0x0000000000000000000000000000000000000003';

            const onAddAction = await addThroughWalletConnect({
                daoId: undefined,
                network: daoService.Network.ETHEREUM_SEPOLIA,
                accountAddress,
            });

            expect(onAddAction).toHaveBeenCalledWith([
                expect.objectContaining({
                    type: ProposalActionType.TRANSFER,
                    from: accountAddress,
                    receiver: { address: receiver },
                    rawAmount,
                    data: decodedTransfer.data,
                    daoId: undefined,
                }),
            ]);
        });

        it('shapes a transfer for the transfer view in DAO context, its raw amount kept to format once decimals are known', async () => {
            const onAddAction = await addThroughWalletConnect({
                daoId: 'dao-1',
            });

            expect(onAddAction).toHaveBeenCalledWith([
                expect.objectContaining({
                    type: ProposalActionType.TRANSFER,
                    receiver: { address: receiver },
                    rawAmount,
                    data: decodedTransfer.data,
                    daoId: 'dao-1',
                }),
            ]);
        });
    });

    describe('DAO mint actions', () => {
        const tokenAddress = '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238';
        const receiver = '0x2222222222222222222222222222222222222222';
        const tokenPlugin = generateDaoPlugin({
            interfaceType: daoService.PluginInterfaceType.TOKEN_VOTING,
            settings: generateTokenPluginSettings({
                token: {
                    ...generateTokenPluginSettings().token,
                    address: tokenAddress,
                    decimals: 6,
                },
            }),
        });

        // A mint of the DAO's governance token as the backend decodes it, with the raw amount.
        const decodedMint = generateProposalAction({
            type: TokenProposalActionType.MINT,
            to: tokenAddress,
            value: '0',
            data: '0x40c10f19',
            inputData: {
                function: 'mint',
                contract: 'GovernanceERC20',
                parameters: [
                    { name: 'to', type: 'address', value: receiver },
                    { name: 'amount', type: 'uint256', value: '2500000' },
                ],
            },
        });

        // The mint view reads the token from the plugin set as `meta` as soon as it renders.
        const expectedMint = expect.objectContaining({
            type: TokenProposalActionType.MINT,
            receiver: { address: receiver },
            amount: '2.5',
            daoId: 'dao-1',
            meta: tokenPlugin,
        });

        beforeEach(() => {
            useDaoSpy.mockReturnValue(
                generateReactQueryResultSuccess({
                    data: generateDao({ plugins: [tokenPlugin] }),
                }),
            );
        });

        it('keeps the token-voting plugin as meta of a mint added through WalletConnect', async () => {
            const openMock = jest.fn();
            useDialogContextSpy.mockReturnValue(
                generateDialogContext({ open: openMock }),
            );
            const onAddAction = jest.fn();
            render(createTestComponent({ onAddAction }));

            await pickEntry(connectEntry);
            const { params } = openMock.mock.calls[0][1] as {
                params: IWalletConnectActionDialogParams;
            };
            act(() => params.onAddActionsClick([decodedMint]));

            expect(onAddAction).toHaveBeenCalledWith([expectedMint]);
        });

        it('keeps the token-voting plugin as meta of a mint imported from a file', async () => {
            const decodeSpy = jest
                .spyOn(smartContractService, 'decodeTransactionsLight')
                .mockResolvedValue([decodedMint]);
            const onAddAction = jest.fn();
            const { container } = render(createTestComponent({ onAddAction }));

            const exported = [
                { to: tokenAddress, value: '0', data: decodedMint.data },
            ];
            const file = new File([JSON.stringify(exported)], 'actions.json', {
                type: 'application/json',
            });
            const input =
                container.querySelector<HTMLInputElement>(
                    'input[type="file"]',
                )!;
            await userEvent.upload(input, file);

            await waitFor(() =>
                expect(onAddAction).toHaveBeenCalledWith([expectedMint]),
            );
            decodeSpy.mockRestore();
        });
    });

    it('offers WalletConnect outside DAO context, connected as the given account on the given network', async () => {
        const openMock = jest.fn();
        useDialogContextSpy.mockReturnValue(
            generateDialogContext({ open: openMock }),
        );
        useDaoSpy.mockReturnValue(
            generateReactQueryResultLoading() as ReturnType<
                typeof daoService.useDao
            >,
        );
        const accountAddress = '0x0000000000000000000000000000000000000001';
        const network = daoService.Network.ETHEREUM_SEPOLIA;
        render(
            createTestComponent({
                daoId: undefined,
                network,
                accountAddress,
            }),
        );

        await pickEntry(connectEntry);

        expect(openMock).toHaveBeenCalledWith(
            GovernanceDialogId.WALLET_CONNECT_ACTION,
            {
                params: expect.objectContaining({
                    address: accountAddress,
                    network,
                }),
                stack: true,
            },
        );
    });

    it('does not offer WalletConnect outside DAO context without an account to connect as', async () => {
        useDaoSpy.mockReturnValue(
            generateReactQueryResultLoading() as ReturnType<
                typeof daoService.useDao
            >,
        );
        render(
            createTestComponent({
                daoId: undefined,
                network: daoService.Network.ETHEREUM_SEPOLIA,
            }),
        );

        await openSearch();
        expect(queryEntry(connectEntry)).not.toBeInTheDocument();
    });

    it('does not render the authorized-actions switch when no allowlist restricts the actions', () => {
        render(createTestComponent());

        expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    });

    it('turns the authorized-actions switch on when an allowlist is given', () => {
        render(createTestComponent({ allowedActions: [] }));

        expect(screen.getByRole('switch')).toBeChecked();
    });

    // The switch also gates the upload and WalletConnect entries, so defaulting it on where the
    // caller cannot afford that takes both away.
    it('honours an overridden initial switch state and keeps the import entries reachable', async () => {
        render(
            createTestComponent({
                allowedActions: [],
                initialOnlyShowAuthorizedActions: false,
            }),
        );

        expect(screen.getByRole('switch')).not.toBeChecked();
        await openSearch();
        expect(queryEntry(uploadEntry)).toBeInTheDocument();
        expect(queryEntry(connectEntry)).toBeInTheDocument();
    });

    it('hides the upload and WalletConnect entries and turns dropping off while the switch is on', async () => {
        const onAddAction = jest.fn();
        render(createTestComponent({ allowedActions: [], onAddAction }));

        dropOnZone([]);
        expect(screen.queryByText(invalidFile)).not.toBeInTheDocument();
        expect(
            screen.getByText('app.governance.actionComposer.zone.help'),
        ).toBeInTheDocument();

        await openSearch();
        expect(queryEntry(uploadEntry)).not.toBeInTheDocument();
        expect(queryEntry(connectEntry)).not.toBeInTheDocument();
    });

    // Each authorized transfer is its own item, locked to its own recipient: picking one must add that one, not the
    // first transfer of the list.
    it('adds the authorized transfer picked, with its own recipient', async () => {
        const onAddAction = jest.fn();
        const firstRecipient = '0x1111111111111111111111111111111111111111';
        const secondRecipient = '0x2222222222222222222222222222222222222222';
        const allowedActions = [
            generateAllowedAction({
                id: 'allowed-1',
                selector: null,
                target: firstRecipient,
            }),
            generateAllowedAction({
                id: 'allowed-2',
                selector: null,
                target: secondRecipient,
            }),
        ];
        render(createTestComponent({ allowedActions, onAddAction }));

        await openSearch();
        const transfers = screen.getAllByRole('option', {
            name: /nativeItem.Transfer/,
        });
        await userEvent.click(transfers[1]);

        expect(onAddAction).toHaveBeenCalledWith([
            expect.objectContaining({ lockedReceiver: secondRecipient }),
        ]);
    });

    // GovKit reads an action's value as a string: a bigint crashes the action list on a native send.
    it('keeps the value of an imported native send a decimal string', async () => {
        const nativeSend = generateProposalAction({
            to: '0x2222222222222222222222222222222222222222',
            data: '0x',
            value: '1000000000000000000',
        });
        const decodeSpy = jest
            .spyOn(smartContractService, 'decodeTransactionsLight')
            .mockResolvedValue([nativeSend]);
        const onAddAction = jest.fn();
        const { container } = render(createTestComponent({ onAddAction }));

        const exported = [
            { to: nativeSend.to, value: nativeSend.value, data: '0x' },
        ];
        const file = new File([JSON.stringify(exported)], 'actions.json', {
            type: 'application/json',
        });
        const input =
            container.querySelector<HTMLInputElement>('input[type="file"]')!;
        await userEvent.upload(input, file);

        await waitFor(() => expect(onAddAction).toHaveBeenCalled());
        // Restored before the assertion, so a failure does not leak the spy into the next tests.
        decodeSpy.mockRestore();
        expect(onAddAction).toHaveBeenCalledWith([
            expect.objectContaining({ value: '1000000000000000000' }),
        ]);
    });

    it('turns a hex value of an imported action into a decimal string', async () => {
        const call = generateProposalAction({
            to: '0x2222222222222222222222222222222222222222',
            value: '0x10',
        });
        const decodeSpy = jest
            .spyOn(smartContractService, 'decodeTransactionsLight')
            .mockResolvedValue([call]);
        const onAddAction = jest.fn();
        const { container } = render(createTestComponent({ onAddAction }));

        const exported = [{ to: call.to, value: call.value, data: call.data }];
        const file = new File([JSON.stringify(exported)], 'actions.json', {
            type: 'application/json',
        });
        const input =
            container.querySelector<HTMLInputElement>('input[type="file"]')!;
        await userEvent.upload(input, file);

        await waitFor(() => expect(onAddAction).toHaveBeenCalled());
        decodeSpy.mockRestore();
        expect(onAddAction).toHaveBeenCalledWith([
            expect.objectContaining({ value: '16' }),
        ]);
    });

    it('offers the actions of the account and adds the one selected', async () => {
        useDaoSpy.mockReturnValue(
            generateReactQueryResultLoading() as ReturnType<
                typeof daoService.useDao
            >,
        );
        const onAddAction = jest.fn();
        const accountAddress = '0x00000000000000000000000000000000000000a1';
        const defaultValue = generateProposalAction({
            type: 'AccountAction',
            to: accountAddress,
        });
        const accountActions = {
            groups: [
                {
                    id: accountAddress,
                    name: 'Account group',
                    address: accountAddress,
                },
            ],
            items: [
                {
                    id: 'account-action',
                    name: 'Account action',
                    icon: IconType.SETTINGS,
                    groupId: accountAddress,
                    defaultValue,
                },
            ],
        };
        render(
            createTestComponent({
                daoId: undefined,
                network: daoService.Network.ETHEREUM_SEPOLIA,
                accountAddress,
                accountActions,
                onAddAction,
            }),
        );

        await userEvent.type(await openSearch(), 'Account');

        expect(screen.getByText('Account group')).toBeInTheDocument();
        await userEvent.click(
            screen.getByRole('option', { name: /Account action/ }),
        );
        expect(onAddAction).toHaveBeenCalledWith([
            { ...defaultValue, daoId: undefined, meta: undefined },
        ]);
    });

    it('allows spaces while typing in the action search input', async () => {
        const user = userEvent.setup();
        render(createTestComponent());

        const input = await openSearch();
        await user.type(input, 'Set metadata');

        expect(input).toHaveValue('Set metadata');
    });

    describe('add action zone', () => {
        it('is a large zone with a solid border and the help line while there are no actions', () => {
            render(createTestComponent());

            const zone = screen.getByTestId('action-composer-zone');
            expect(zone).toHaveClass('min-h-[216px]', 'border-solid');
            expect(zone).not.toHaveClass('border-dashed');
            expect(
                screen.getByText('app.governance.actionComposer.zone.help'),
            ).toHaveClass('md:hidden');
            expect(
                screen.getByText(
                    'app.governance.actionComposer.zone.helpWithDrop',
                ),
            ).toHaveClass('hidden', 'md:inline');
        });

        it('is a slim row with a solid border and no help line under the actions, with the More menu below it', () => {
            render(
                createTestComponent({
                    hasActions: true,
                    onDownloadActions: jest.fn(),
                    onRemoveAllActions: jest.fn(),
                }),
            );

            const zone = screen.getByTestId('action-composer-zone');
            expect(zone).toHaveClass('min-h-control-lg', 'border-solid');
            expect(zone).not.toHaveClass('border-dashed');
            expect(
                screen.queryByText(/actionComposer.zone.help/),
            ).not.toBeInTheDocument();
            const more = screen.getByRole('button', {
                name: 'app.governance.actionComposer.moreActions',
            });
            expect(zone).not.toContainElement(more);
            expect(
                zone.compareDocumentPosition(more) &
                    Node.DOCUMENT_POSITION_FOLLOWING,
            ).toBeTruthy();
            expect(more.closest('.justify-end')).not.toBeNull();
        });

        it('asks for the file while one is dragged over it', () => {
            render(createTestComponent());
            const zone = screen.getByTestId('action-composer-zone');

            fireEvent.dragOver(zone, { dataTransfer: { types: ['Files'] } });

            expect(
                screen.getByText('app.governance.actionComposer.zone.dropping'),
            ).toBeInTheDocument();
            expect(zone).toHaveClass('border-dashed');
            expect(zone).not.toHaveClass('border-solid');
        });

        it.each([
            ['large zone', false],
            ['slim row', true],
        ])(
            'makes the %s dashed with the accent background while a file is over it',
            (_size, hasActions) => {
                render(createTestComponent({ hasActions }));
                const zone = screen.getByTestId('action-composer-zone');

                fireEvent.dragOver(zone, {
                    dataTransfer: { types: ['Files'] },
                });

                expect(zone).toHaveClass(
                    'border-dashed',
                    'bg-accent-hover-inverse',
                );
            },
        );

        it.each([
            ['large zone', false],
            ['slim row', true],
        ])(
            'turns the %s dashed while a file is dragged anywhere over the page, solid again once it leaves',
            (_size, hasActions) => {
                render(createTestComponent({ hasActions }));
                const zone = screen.getByTestId('action-composer-zone');
                const file = { dataTransfer: { types: ['Files'] } };

                fireEvent.dragEnter(document.body, file);
                expect(zone).toHaveClass('border-dashed');

                // Entering a child of the page, then leaving the body, keeps the file over the page.
                const child = document.body.appendChild(
                    document.createElement('div'),
                );
                fireEvent.dragEnter(child, file);
                fireEvent.dragLeave(document.body, file);
                expect(zone).toHaveClass('border-dashed');

                fireEvent.dragLeave(child, file);
                expect(zone).toHaveClass('border-solid');
                child.remove();
            },
        );

        it.each([
            ['large zone', false],
            ['slim row', true],
        ])(
            'turns the %s back to solid after a drop anywhere on the page',
            (_size, hasActions) => {
                render(createTestComponent({ hasActions }));
                const zone = screen.getByTestId('action-composer-zone');
                const file = { dataTransfer: { types: ['Files'] } };

                fireEvent.dragEnter(document.body, file);
                fireEvent.drop(document.body, file);

                expect(zone).toHaveClass('border-solid');
            },
        );

        it.each([
            ['large zone', false],
            ['slim row', true],
        ])(
            'keeps the %s solid while text, not a file, is dragged',
            (_size, hasActions) => {
                render(createTestComponent({ hasActions }));

                fireEvent.dragEnter(document.body, {
                    dataTransfer: { types: ['text/plain'] },
                });

                expect(screen.getByTestId('action-composer-zone')).toHaveClass(
                    'border-solid',
                );
            },
        );

        it('adds the actions of the first dropped file, through the upload path', async () => {
            const action = generateProposalAction({
                to: '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238',
            });
            const decodeSpy = jest
                .spyOn(smartContractService, 'decodeTransactionsLight')
                .mockResolvedValue([action]);
            const onAddAction = jest.fn();
            render(createTestComponent({ onAddAction }));

            const exported = [{ to: action.to, value: '0', data: action.data }];
            const file = new File([JSON.stringify(exported)], 'actions.json', {
                type: 'application/json',
            });
            const other = new File(['[]'], 'other.json', {
                type: 'application/json',
            });
            dropOnZone([file, other]);

            await waitFor(() =>
                expect(onAddAction).toHaveBeenCalledWith([
                    expect.objectContaining({ to: action.to, daoId: 'dao-1' }),
                ]),
            );
            expect(decodeSpy).toHaveBeenCalledTimes(1);
            decodeSpy.mockRestore();
        });

        it.each([
            ['a file that is not JSON', [new File(['hello'], 'notes.txt')]],
            ['text instead of a file', []],
        ])(
            'says "not a valid actions file" below the zone for %s',
            async (_, files) => {
                const onAddAction = jest.fn();
                render(createTestComponent({ onAddAction }));

                dropOnZone(files);

                // Under the zone, like a form field's error, not inside it.
                const message = await screen.findByText(invalidFile);
                expect(
                    screen.getByTestId('action-composer-zone'),
                ).not.toContainElement(message);
                expect(onAddAction).not.toHaveBeenCalled();
            },
        );

        it('opens the file picker from the upload entry of the search', async () => {
            const { container } = render(createTestComponent());
            const input =
                container.querySelector<HTMLInputElement>(
                    'input[type="file"]',
                )!;
            const clickSpy = jest.spyOn(input, 'click');

            await pickEntry(uploadEntry);

            expect(clickSpy).toHaveBeenCalled();
        });
    });

    describe('file drops', () => {
        const fileTransfer = { types: ['Files'], files: { item: () => null } };

        it('keeps a file dropped next to the zone from replacing the page', () => {
            render(createTestComponent());

            expect(
                fireEvent.dragOver(document.body, {
                    dataTransfer: fileTransfer,
                }),
            ).toBe(false);
            expect(
                fireEvent.drop(document.body, { dataTransfer: fileTransfer }),
            ).toBe(false);
            expect(screen.queryByText(invalidFile)).not.toBeInTheDocument();
        });

        it('leaves other drops, such as text into a field, to the page', () => {
            render(createTestComponent());

            expect(
                fireEvent.drop(document.body, {
                    dataTransfer: { types: ['text/plain'] },
                }),
            ).toBe(true);
        });

        it('leaves drops to the page with the plain button', () => {
            render(createTestComponent({ layout: 'button' }));

            expect(
                fireEvent.drop(document.body, { dataTransfer: fileTransfer }),
            ).toBe(true);
        });

        it('reads one file at a time: no drop and no upload entry while one is loading', async () => {
            const decodeSpy = jest
                .spyOn(smartContractService, 'decodeTransactionsLight')
                .mockReturnValue(new Promise(() => undefined));
            render(createTestComponent());

            const exported = [
                {
                    to: '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238',
                    value: '0',
                    data: '0x',
                },
            ];
            const file = () =>
                new File([JSON.stringify(exported)], 'actions.json', {
                    type: 'application/json',
                });
            dropOnZone([file()]);
            await screen.findByText(
                'app.governance.createProposalForm.actionsImportExport.uploadLoading',
            );
            dropOnZone([file()]);

            await openSearch();
            expect(queryEntry(uploadEntry)).not.toBeInTheDocument();
            expect(decodeSpy).toHaveBeenCalledTimes(1);
            decodeSpy.mockRestore();
        });
    });

    describe('search', () => {
        it.each([
            ['the large zone', false],
            ['the slim row', true],
        ])(
            'opens in place of %s, reserving the room of its whole menu',
            async (_, hasActions) => {
                render(createTestComponent({ hasActions }));

                await openSearch();

                // The input, the menu's top padding, then its list and key footer (268px + 48px).
                expect(
                    screen.getByTestId('action-composer-search').style
                        .minHeight,
                ).toBe(
                    'calc(var(--guk-space-height-control-lg) + var(--guk-space-y-inset-tight--fixed-4) + 316px)',
                );
                expect(
                    screen
                        .getByTestId('action-composer-zone')
                        .closest('.hidden'),
                ).not.toBeNull();
            },
        );

        describe('scroll on open', () => {
            const originalMatchMedia = window.matchMedia;
            const originalInnerHeight = window.innerHeight;
            const originalScrollBy = window.scrollBy;
            const scrollBy = jest.fn();
            let searchRect = { top: 0, bottom: 0, height: 0 };
            // The box of the scrolling element around the search, when a test gives it one.
            let containerRect: { top: number; bottom: number } | undefined;
            let rectSpy: jest.SpyInstance;

            // jsdom has no layout: the search gets the given box, in a window 800px high.
            beforeEach(() => {
                window.scrollBy = scrollBy;
                Object.defineProperty(window, 'innerHeight', {
                    configurable: true,
                    value: 800,
                });
                rectSpy = jest
                    .spyOn(Element.prototype, 'getBoundingClientRect')
                    .mockImplementation(function (this: Element) {
                        const isSearch =
                            this.getAttribute('data-testid') ===
                            'action-composer-search';
                        if (isSearch) {
                            return searchRect as DOMRect;
                        }
                        return (
                            this === document.body ? containerRect : {}
                        ) as DOMRect;
                    });
            });

            afterEach(() => {
                window.matchMedia = originalMatchMedia;
                Object.defineProperty(window, 'innerHeight', {
                    configurable: true,
                    value: originalInnerHeight,
                });
                window.scrollBy = originalScrollBy;
                scrollBy.mockReset();
                rectSpy.mockRestore();
                containerRect = undefined;
            });

            const setReducedMotion = (matches: boolean) => {
                window.matchMedia = jest.fn(
                    () => ({ matches }) as MediaQueryList,
                );
            };

            it('scrolls down smoothly until 80% of the search shows, keeping the last action above it', async () => {
                setReducedMotion(false);
                searchRect = { top: 600, bottom: 1100, height: 500 };
                render(createTestComponent({ hasActions: true }));

                await openSearch();

                // The bottom fifth of the search (100px) stays under the fold: 1100 - 100 - 800.
                await waitFor(() =>
                    expect(scrollBy).toHaveBeenCalledWith({
                        top: 200,
                        behavior: 'smooth',
                    }),
                );
            });

            it('does not scroll when most of the search already shows', async () => {
                searchRect = { top: 100, bottom: 600, height: 500 };
                const requestFrame = jest
                    .spyOn(window, 'requestAnimationFrame')
                    .mockImplementation(() => 1);
                render(createTestComponent());

                await openSearch();
                const [frame] = requestFrame.mock.calls.at(-1) ?? [];
                frame?.(0);

                expect(frame).toBeDefined();
                expect(scrollBy).not.toHaveBeenCalled();
                requestFrame.mockRestore();
            });

            it('never scrolls the top of the search out of view', async () => {
                searchRect = { top: 50, bottom: 1550, height: 1500 };
                render(createTestComponent());

                await openSearch();

                await waitFor(() =>
                    expect(scrollBy).toHaveBeenCalledWith(
                        expect.objectContaining({ top: 50 }),
                    ),
                );
            });

            it('jumps without a smooth scroll for reduced motion', async () => {
                setReducedMotion(true);
                searchRect = { top: 600, bottom: 1100, height: 500 };
                render(createTestComponent());

                await openSearch();

                await waitFor(() =>
                    expect(scrollBy).toHaveBeenCalledWith({
                        top: 200,
                        behavior: 'auto',
                    }),
                );
            });

            it('scrolls again after an action is added, which pushes it down', async () => {
                const user = userEvent.setup();
                searchRect = { top: 600, bottom: 1100, height: 500 };
                render(createTestComponent());

                await openSearch();
                await user.keyboard('MetadataUpdate{Enter}');

                await waitFor(() => expect(scrollBy).toHaveBeenCalledTimes(2));
            });

            it('scrolls one frame later, after the menu has scrolled its active item into view', async () => {
                searchRect = { top: 600, bottom: 1100, height: 500 };
                const requestFrame = jest
                    .spyOn(window, 'requestAnimationFrame')
                    .mockImplementation(() => 1);
                const cancelFrame = jest.spyOn(window, 'cancelAnimationFrame');
                const { unmount } = render(createTestComponent());

                await openSearch();
                expect(scrollBy).not.toHaveBeenCalled();
                const [frame] = requestFrame.mock.calls.at(-1) ?? [];
                frame?.(0);
                expect(scrollBy).toHaveBeenCalledTimes(1);

                unmount();
                expect(cancelFrame).toHaveBeenCalledWith(1);
                requestFrame.mockRestore();
                cancelFrame.mockRestore();
            });

            it('scrolls the element it sits in, such as a dialog, within the box of that element', async () => {
                searchRect = { top: 600, bottom: 1100, height: 500 };
                containerRect = { top: 100, bottom: 700 };
                const body = document.body;
                const containerScrollBy = jest.fn();
                body.scrollBy = containerScrollBy;
                const scrollHeight = jest
                    .spyOn(body, 'scrollHeight', 'get')
                    .mockReturnValue(2000);
                const clientHeight = jest
                    .spyOn(body, 'clientHeight', 'get')
                    .mockReturnValue(600);
                const originalGetComputedStyle = window.getComputedStyle;
                const styleSpy = jest
                    .spyOn(window, 'getComputedStyle')
                    .mockImplementation((element) =>
                        element === body
                            ? ({ overflowY: 'auto' } as CSSStyleDeclaration)
                            : originalGetComputedStyle(element),
                    );
                render(createTestComponent());

                await openSearch();

                // 1100 - 100 - 700: measured from the bottom of the dialog, not of the window.
                await waitFor(() =>
                    expect(containerScrollBy).toHaveBeenCalledWith(
                        expect.objectContaining({ top: 300 }),
                    ),
                );
                expect(scrollBy).not.toHaveBeenCalled();

                styleSpy.mockRestore();
                scrollHeight.mockRestore();
                clientHeight.mockRestore();
                Reflect.deleteProperty(body, 'scrollBy');
            });

            it('does not scroll for the plain button', async () => {
                searchRect = { top: 600, bottom: 1100, height: 500 };
                render(createTestComponent({ layout: 'button' }));

                await openSearch();

                expect(scrollBy).not.toHaveBeenCalled();
            });
        });

        it('gives the focus back to "Add action" on Esc', async () => {
            const user = userEvent.setup();
            render(createTestComponent());

            await openSearch();
            await user.keyboard('{Escape}');

            expect(
                screen.getByRole('button', {
                    name: 'app.governance.actionComposer.addAction',
                }),
            ).toHaveFocus();
        });

        it('gives the focus back to "Add action" after an entry that opens something else', async () => {
            const user = userEvent.setup();
            render(createTestComponent());

            const input = await openSearch();
            await user.type(input, 'UPLOAD_ACTIONS{Enter}');

            expect(
                screen.getByRole('button', {
                    name: 'app.governance.actionComposer.addAction',
                }),
            ).toHaveFocus();
        });

        it('announces the added action and clears an earlier file error', async () => {
            const user = userEvent.setup();
            render(createTestComponent());

            dropOnZone([]);
            expect(await screen.findByText(invalidFile)).toBeInTheDocument();
            const input = screen.getByRole('combobox');
            act(() => input.focus());
            await user.type(input, 'MetadataUpdate{Enter}');

            const announcement = screen.getByText(/actionComposer.actionAdded/);
            expect(announcement.closest('[aria-live="polite"]')).not.toBeNull();
            expect(announcement).toHaveTextContent(/MetadataUpdate/);
            expect(screen.queryByText(invalidFile)).not.toBeInTheDocument();
        });

        it('makes the first item active as it opens, and the first match after a search', async () => {
            const user = userEvent.setup();
            render(createTestComponent());

            const input = await openSearch();
            // "Add contract address" comes first.
            expect(
                screen.getByRole('option', { name: /ADD_CONTRACT/ }),
            ).toHaveAttribute('aria-selected', 'true');

            await user.type(input, 'MetadataUpdate');
            const active = screen
                .getAllByRole('option')
                .find(
                    (option) => option.getAttribute('aria-selected') === 'true',
                );
            expect(active).toHaveTextContent(
                'app.governance.actionComposer.nativeItem.MetadataUpdate',
            );
        });

        it('adds the action on Enter, keeping the search open and clearing it', async () => {
            const user = userEvent.setup();
            const onAddAction = jest.fn();
            render(createTestComponent({ onAddAction }));

            const input = await openSearch();
            await user.type(input, 'MetadataUpdate{Enter}');

            expect(onAddAction).toHaveBeenCalledTimes(1);
            expect(input).toHaveValue('');
            expect(screen.getByRole('listbox')).toBeInTheDocument();
        });

        it('offers a transfer to a pasted address, which starts with that recipient, still editable', async () => {
            const user = userEvent.setup();
            const onAddAction = jest.fn();
            render(createTestComponent({ onAddAction }));
            const transferTo =
                'app.governance.actionComposer.customItem.TRANSFER_TO_ADDRESS';

            const input = await openSearch();
            expect(queryEntry(transferTo)).not.toBeInTheDocument();
            await user.click(input);
            await user.paste('0xd8da6bf26964af9d7eed9e03e53415d37aa96045');
            await user.click(
                screen.getByRole('option', { name: new RegExp(transferTo) }),
            );

            expect(onAddAction).toHaveBeenCalledWith([
                expect.objectContaining({
                    type: ProposalActionType.TRANSFER,
                    receiver: {
                        address: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
                    },
                }),
            ]);
            expect(onAddAction.mock.calls[0][0][0]).not.toHaveProperty(
                'lockedReceiver',
            );
            expect(
                screen.getByText(/actionComposer.actionAdded/),
            ).toHaveTextContent(/nativeItem.Transfer/);
        });

        it('offers no transfer to an address for a search that is not an address', async () => {
            const user = userEvent.setup();
            render(createTestComponent());

            const input = await openSearch();
            await user.type(input, '0xd8da6bf2');
            expect(
                queryEntry(
                    'app.governance.actionComposer.customItem.TRANSFER_TO_ADDRESS',
                ),
            ).not.toBeInTheDocument();
        });

        it('closes on an entry that opens something else', async () => {
            render(createTestComponent());

            await pickEntry(connectEntry);

            expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
        });
    });

    describe('as a plain button', () => {
        it('shows the button with no zone, and offers no upload', async () => {
            render(createTestComponent({ layout: 'button' }));

            expect(
                screen.queryByTestId('action-composer-zone'),
            ).not.toBeInTheDocument();
            await openSearch();
            expect(queryEntry(uploadEntry)).not.toBeInTheDocument();
        });
    });
});
