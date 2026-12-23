import { addressUtils, IconType } from '@aragon/gov-ui-kit';
import { parseUnits, zeroAddress } from 'viem';
import { Network } from '@/shared/api/daoService';
import { generateDao } from '@/shared/testUtils';
import { mockTranslations } from '@/test/utils';
import { ProposalActionType } from '../../api/governanceService';
import { smartContractService } from '../../api/smartContractService';
import {
    expectTransferRule,
    generateAllowedAction,
    generateProposalAction,
    generateSmartContractAbi,
} from '../../testUtils';
import { daoActionComposerUtils } from '../../utils/daoActionComposerUtils';
import { proposalActionPreparationUtils } from '../../utils/proposalActionPreparationUtils';
import type {
    IActionComposerAccount,
    IActionComposerAccountActions,
    IActionComposerAccountTransfer,
} from './actionComposerAccount.api';
import type { IActionComposerInputItem } from './actionComposerInput';
import { actionComposerUtils } from './actionComposerUtils';
import { ActionItemId } from './actionComposerUtils.api';

describe('actionComposerUtils', () => {
    const { tMock } = mockTranslations;

    // The account of a DAO, with other items and groups next to its own.
    const createDaoAccount = ({
        items = [],
        groups = [],
    }: Partial<IActionComposerAccountActions> = {}): IActionComposerAccount => {
        const account = daoActionComposerUtils.getAccount({
            daoId: 'dao-id',
            dao: generateDao({ address: '0xDAO' }),
            t: tMock,
        });
        const { actions } = account;

        return {
            ...account,
            actions: {
                ...actions,
                items: [...actions.items, ...items],
                groups: [...actions.groups, ...groups],
            },
        };
    };

    // An account outside any DAO, with the given items only.
    const createAccount = (
        items: IActionComposerInputItem[] = [],
        transfer?: IActionComposerAccountTransfer,
    ): IActionComposerAccount => ({
        network: Network.ETHEREUM_SEPOLIA,
        transfer,
        actions: { items, groups: [], components: {} },
    });

    describe('getActionGroups', () => {
        const truncateAddressSpy = jest.spyOn(addressUtils, 'truncateAddress');

        beforeEach(() => {
            truncateAddressSpy.mockImplementation(
                (address) => `truncated-${String(address)}`,
            );
        });

        afterEach(() => {
            truncateAddressSpy.mockReset();
        });

        it('returns only native groups if no abis', () => {
            const nativeGroups = [
                { id: '0xN1', name: 'Native1', address: '0xN1' },
                { id: '0xN2', name: 'Native2', address: '0xN2' },
            ];
            const result = actionComposerUtils.getActionGroups({
                account: createDaoAccount({ groups: nativeGroups }),
                abis: [],
            });
            // Should include 0xDAO group and all nativeGroups
            expect(result.map((g) => g.id)).toEqual(['0xDAO', '0xN1', '0xN2']);
        });

        it('returns only custom groups if no nativeGroups including DAO native group', () => {
            const abis = [
                generateSmartContractAbi({ address: '0xC1', name: 'Custom1' }),
                generateSmartContractAbi({ address: '0xC2', name: 'Custom2' }),
            ];
            const result = actionComposerUtils.getActionGroups({
                account: createDaoAccount(),
                abis,
            });
            // Should include custom abis as groups, plus DAO group
            expect(result.map((g) => g.id)).toEqual(['0xC1', '0xC2', '0xDAO']);
        });

        it('filters out custom groups that match native group ids or dao address', () => {
            const nativeGroups = [
                { id: '0xN1', name: 'Native1', address: '0xN1' },
                { id: '0xN2', name: 'Native2', address: '0xN2' },
            ];
            const abisWithOverlap = [
                generateSmartContractAbi({
                    address: '0xN1',
                    name: 'CustomOverlap',
                }),
                generateSmartContractAbi({ address: '0xC3', name: 'Custom3' }),
                generateSmartContractAbi({
                    address: '0xDAO',
                    name: 'CustomDao',
                }),
            ];
            const result = actionComposerUtils.getActionGroups({
                account: createDaoAccount({ groups: nativeGroups }),
                abis: abisWithOverlap,
            });
            // Should filter out 0xN1 and 0xDAO from custom, keep 0xC3
            expect(result.map((g) => g.id)).toEqual([
                '0xC3',
                '0xDAO',
                '0xN1',
                '0xN2',
            ]);
        });
    });

    describe('getActionItems', () => {
        it('returns default and native items if no abis', () => {
            const nativeItems = [
                {
                    id: 'native-1',
                    name: 'Native Item 1',
                    icon: IconType.SETTINGS,
                    groupId: '0xN1',
                },
                {
                    id: 'native-2',
                    name: 'Native Item 2',
                    icon: IconType.PLUS,
                    groupId: '0xN2',
                },
            ];
            const result = actionComposerUtils.getActionItems({
                t: mockTranslations.tMock,
                account: createDaoAccount({ items: nativeItems }),
                abis: [],
            });
            expect(result.map((item) => item.id)).toEqual([
                // non-grouped, default items first
                ActionItemId.ADD_CONTRACT,
                ActionItemId.TRANSFER_TO_ADDRESS,
                ProposalActionType.TRANSFER,
                // DAO group with default Metadata Update action
                ProposalActionType.METADATA_UPDATE,
                // other native items
                'native-1',
                'native-2',
            ]);
        });

        it('offers no transfer for an account without one', () => {
            const result = actionComposerUtils.getActionItems({
                t: mockTranslations.tMock,
                account: createAccount(),
                abis: [],
            });

            expect(result.map((item) => item.id)).toEqual([
                ActionItemId.ADD_CONTRACT,
            ]);
        });

        it('offers the transfer of the account, sent from it', () => {
            const accountAddress = '0x3333333333333333333333333333333333333333';
            const result = actionComposerUtils.getActionItems({
                t: mockTranslations.tMock,
                account: createAccount([], { from: accountAddress }),
                abis: [],
            });

            expect(result.map((item) => item.id)).toEqual([
                ActionItemId.ADD_CONTRACT,
                ActionItemId.TRANSFER_TO_ADDRESS,
                ProposalActionType.TRANSFER,
            ]);
            expect(result[2].defaultValue).toEqual(
                expect.objectContaining({
                    type: ProposalActionType.TRANSFER,
                    from: accountAddress,
                }),
            );
        });

        it('leaves the sender of a DAO transfer empty, as the DAO of the action sends it', () => {
            const result = actionComposerUtils.getActionItems({
                t: mockTranslations.tMock,
                account: createDaoAccount(),
                abis: [],
            });

            const transfer = result.find(
                (item) => item.id === ProposalActionType.TRANSFER,
            );
            expect(transfer?.defaultValue?.from).toEqual('');
        });

        it('returns default and custom items if no native items', () => {
            const abis = [
                generateSmartContractAbi({ address: '0xC1', name: 'Custom1' }),
                generateSmartContractAbi({
                    address: '0xC2',
                    name: 'Custom2',
                    functions: [{ name: 'customAction1', parameters: [] }],
                }),
            ];
            const result = actionComposerUtils.getActionItems({
                t: mockTranslations.tMock,
                account: createDaoAccount(),
                abis,
            });
            expect(result.map((item) => item.id)).toEqual([
                // non-grouped, default items first
                ActionItemId.ADD_CONTRACT,
                ActionItemId.TRANSFER_TO_ADDRESS,
                ProposalActionType.TRANSFER,
                // imported contract functions with default RAW_CALLDATA action
                '0xC1-RAW_CALLDATA',
                '0xC2-customAction1-0',
                '0xC2-RAW_CALLDATA',
                // DAO group with default Metadata Update action
                ProposalActionType.METADATA_UPDATE,
            ]);
        });

        it('maintains correct order: non-grouped, custom, native', () => {
            const abis = [
                generateSmartContractAbi({
                    address: '0xCustom1',
                    name: 'Custom1',
                    functions: [{ name: 'customFunction', parameters: [] }],
                }),
            ];
            const nativeItems = [
                {
                    id: 'native-1',
                    name: 'Native Item 1',
                    icon: IconType.SETTINGS,
                    groupId: '0xNative1',
                },
            ];

            const result = actionComposerUtils.getActionItems({
                t: mockTranslations.tMock,
                account: createDaoAccount({ items: nativeItems }),
                abis,
            });

            const itemIds = result.map((item) => item.id);
            // Non-grouped items should come first
            expect(itemIds[0]).toBe(ActionItemId.ADD_CONTRACT);
            expect(itemIds[1]).toBe(ActionItemId.TRANSFER_TO_ADDRESS);
            expect(itemIds[2]).toBe(ProposalActionType.TRANSFER);
            // Custom items should come next
            expect(itemIds[3]).toBe('0xCustom1-customFunction-0');
            expect(itemIds[4]).toBe('0xCustom1-RAW_CALLDATA');
            // Native items should come last
            expect(itemIds[5]).toBe(ProposalActionType.METADATA_UPDATE);
            expect(itemIds[6]).toBe('native-1');
        });

        it('merges custom and native items with groupId overlap', () => {
            const abisWithOverlap = [
                generateSmartContractAbi({
                    address: '0xN1',
                    name: 'Overlap',
                    functions: [
                        { name: 'custom-1', parameters: [] },
                        { name: 'native-1', parameters: [] },
                        { name: 'native-2', parameters: [] },
                    ],
                }),
            ];
            const nativeItemsWithOverlap = [
                {
                    id: 'native-1',
                    name: 'Native Item 1',
                    icon: IconType.SETTINGS,
                    groupId: '0xN1',
                    defaultValue: {
                        inputData: {
                            function: 'native-1',
                            contract: 'Test',
                            parameters: [],
                        },
                    },
                },
                {
                    id: 'native-2',
                    name: 'Native Item 2',
                    icon: IconType.HOME,
                    groupId: '0xN1',
                    defaultValue: {
                        inputData: {
                            function: 'native-2',
                            contract: 'Test',
                            parameters: [],
                        },
                    },
                },
            ] as unknown as IActionComposerInputItem[];

            const result = actionComposerUtils.getActionItems({
                t: mockTranslations.tMock,
                account: createDaoAccount({ items: nativeItemsWithOverlap }),
                abis: abisWithOverlap,
            });

            const n1GroupItems = result.filter(
                (item) => item.groupId === '0xN1',
            );
            expect(n1GroupItems.length).toBe(4); // 1 new custom + 2 native + 1 RAW_CALLDATA

            const [custom1, native1, native2, rawCallData] = n1GroupItems;
            expect(custom1.id).toBe('0xN1-custom-1-0');
            expect(custom1.icon).toBe(IconType.SLASH); // custom items get default SLASH icon
            expect(native1.id).toBe('native-1');
            expect(native1.icon).toBe(IconType.SETTINGS); // native items preserve their icons
            expect(native2.id).toBe('native-2');
            expect(native2.icon).toBe(IconType.HOME);
            expect(rawCallData.id).toBe('0xN1-RAW_CALLDATA');
            expect(rawCallData.icon).toBe(IconType.BLOCKCHAIN_SMARTCONTRACT);
        });

        it('offers a transfer to an address typed in the search, only for an address, sent as the plain transfer', () => {
            const accountAddress = '0x3333333333333333333333333333333333333333';
            const result = actionComposerUtils.getActionItems({
                t: mockTranslations.tMock,
                account: createAccount([], { from: accountAddress }),
                abis: [],
            });

            const transferTo = result.find(
                (item) => item.id === ActionItemId.TRANSFER_TO_ADDRESS,
            );
            const transfer = result.find(
                (item) => item.id === ProposalActionType.TRANSFER,
            );
            expect(transferTo?.defaultValue).toEqual(transfer?.defaultValue);
            expect(transferTo?.isVisible?.(` ${accountAddress} `)).toBe(true);
            expect(transferTo?.isVisible?.('0x3333')).toBe(false);
            // A typo in a checksummed address: one character changed, its mixed case kept.
            expect(
                transferTo?.isVisible?.(
                    '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96046',
                ),
            ).toBe(false);
            expect(
                transferTo?.isVisible?.(
                    '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
                ),
            ).toBe(true);
            expect(transferTo?.isVisible?.('transfer')).toBe(false);
        });

        it('can filter action items by type', () => {
            const abis = [
                generateSmartContractAbi({ address: '0xC1', name: 'Custom1' }),
            ];
            const excludeActionTypes = [
                ActionItemId.RAW_CALLDATA,
                ProposalActionType.TRANSFER,
            ];

            const result = actionComposerUtils.getActionItems({
                t: mockTranslations.tMock,
                account: createDaoAccount(),
                abis,
                excludeActionTypes,
            });

            expect(
                result.find(
                    (item) =>
                        item.defaultValue?.type === ProposalActionType.TRANSFER,
                ),
            ).toBeUndefined();
            expect(
                result.find(
                    (item) => item.id === ActionItemId.TRANSFER_TO_ADDRESS,
                ),
            ).toBeUndefined();
            expect(
                result.find(
                    (item) =>
                        item.defaultValue?.type === ActionItemId.RAW_CALLDATA,
                ),
            ).toBeUndefined();
        });
    });

    describe('getAllowedActionItems', () => {
        const getStateMutability = (stateMutability?: string) => {
            const [item] = actionComposerUtils.getAllowedActionItems({
                t: mockTranslations.tMock,
                account: createDaoAccount(),
                allowedActions: [
                    generateAllowedAction({
                        selector: '0xd0e30db0',
                        target: '0x4200000000000000000000000000000000000006',
                        decoded: {
                            contractName: 'WETH9',
                            functionName: 'deposit',
                            inputs: [],
                            stateMutability,
                        },
                    }),
                ],
            });

            return item.defaultValue?.inputData?.stateMutability;
        };

        // What the user fills in a transfer item: the token (picked or locked), the recipient and the amount.
        const commitTransferItem = async (
            selector: string | null,
            filled: { asset: unknown; receiver?: string; amount: string },
        ) => {
            const [item] = actionComposerUtils.getAllowedActionItems({
                t: mockTranslations.tMock,
                account: createDaoAccount(),
                allowedActions: [
                    generateAllowedAction({ selector, target: allowedTarget }),
                ],
            });
            const { receiver, ...rest } = filled;
            const [call] = await proposalActionPreparationUtils.prepareActions({
                actions: [
                    {
                        ...item.defaultValue,
                        ...rest,
                        ...(receiver != null && {
                            receiver: { address: receiver },
                        }),
                    } as never,
                ],
            });
            return { item, call };
        };

        const allowedTarget = '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238';
        const recipient = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266';

        it('makes an allowed call with no selector a native transfer to its target', async () => {
            const { item, call } = await commitTransferItem(null, {
                asset: { token: { address: zeroAddress, decimals: 18 } },
                amount: '1',
            });

            expect(item.defaultValue).toEqual(
                expect.objectContaining({
                    lockedToken: zeroAddress,
                    receiver: { address: allowedTarget },
                    lockedReceiver: allowedTarget,
                }),
            );
            // In its target's group, with no selector: a native send calls nothing.
            expect(item.groupId).toEqual(allowedTarget);
            expect(item.info).toBeUndefined();
            expectTransferRule(call, {
                receiver: allowedTarget,
                amount: parseUnits('1', 18),
            });
        });

        it('commits nothing when an allowed native transfer holds an ERC-20 token', async () => {
            await expect(
                commitTransferItem(null, {
                    asset: { token: { address: recipient, decimals: 6 } },
                    amount: '1',
                }),
            ).rejects.toThrow();
        });

        it('makes an allowed ERC-20 transfer a transfer of its target token, locked', async () => {
            const { item, call } = await commitTransferItem('0xa9059cbb', {
                asset: { token: { address: allowedTarget, decimals: 6 } },
                receiver: recipient,
                amount: '2',
            });

            expect(item.defaultValue).toEqual(
                expect.objectContaining({
                    type: actionComposerUtils.transferActionLocked,
                    lockedToken: allowedTarget,
                }),
            );
            expect(item.groupId).toEqual(allowedTarget);
            expect(item.info).toEqual('0xa9059cbb');
            expectTransferRule(call, {
                receiver: recipient,
                amount: parseUnits('2', 6),
                token: allowedTarget,
            });
        });

        it('gives each allowed action matching the same native item its own ID', () => {
            const nativeItem: IActionComposerInputItem = {
                id: 'native-item',
                name: 'Native item',
                icon: IconType.SETTINGS,
                groupId: allowedTarget,
                info: '0x12345678',
                defaultValue: generateProposalAction({
                    inputData: {
                        function: 'nativeFunction',
                        contract: 'NativeContract',
                        parameters: [],
                    },
                }),
            };
            const items = actionComposerUtils.getAllowedActionItems({
                t: mockTranslations.tMock,
                account: createDaoAccount({ items: [nativeItem] }),
                allowedActions: [
                    generateAllowedAction({
                        id: 'allowed-1',
                        selector: '0x12345678',
                        target: allowedTarget,
                    }),
                    generateAllowedAction({
                        id: 'allowed-2',
                        selector: '0x12345678',
                        target: allowedTarget,
                    }),
                ],
            });

            expect(items.map((item) => item.name)).toEqual([
                'Native item',
                'Native item',
            ]);
            expect(new Set(items.map((item) => item.id)).size).toEqual(2);
        });

        it('sends the allowed transfers from the account', () => {
            const from = '0x3333333333333333333333333333333333333333';
            const items = actionComposerUtils.getAllowedActionItems({
                t: tMock,
                account: createAccount([], { from }),
                allowedActions: [
                    generateAllowedAction({ selector: null }),
                    generateAllowedAction({ selector: '0xa9059cbb' }),
                ],
            });

            expect(items.map((item) => item.defaultValue?.from)).toEqual([
                from,
                from,
            ]);
        });

        it('offers no allowed transfer for an account without a transfer, but its other allowed actions', () => {
            const items = actionComposerUtils.getAllowedActionItems({
                t: tMock,
                account: createAccount(),
                allowedActions: [
                    generateAllowedAction({ selector: null }),
                    generateAllowedAction({ selector: '0xa9059cbb' }),
                    generateAllowedAction({ selector: '0x12345678' }),
                ],
            });

            expect(items.map((item) => item.info)).toEqual(['0x12345678']);
        });

        it('hides the excluded action types, a locked transfer being a transfer', () => {
            const items = actionComposerUtils.getAllowedActionItems({
                t: tMock,
                account: createAccount(
                    [
                        {
                            id: 'excluded',
                            name: 'Excluded',
                            icon: IconType.SETTINGS,
                            groupId: allowedTarget,
                            info: '0x11111111',
                            defaultValue: generateProposalAction({
                                type: 'ExcludedAction',
                                inputData: {
                                    function: 'excluded',
                                    contract: 'Contract',
                                    parameters: [],
                                },
                            }),
                        },
                    ],
                    {},
                ),
                excludeActionTypes: [
                    ProposalActionType.TRANSFER,
                    'ExcludedAction',
                ],
                allowedActions: [
                    generateAllowedAction({ selector: null }),
                    generateAllowedAction({ selector: '0xa9059cbb' }),
                    generateAllowedAction({
                        target: allowedTarget,
                        selector: '0x11111111',
                    }),
                    generateAllowedAction({ selector: '0x12345678' }),
                ],
            });

            expect(items.map((item) => item.info)).toEqual(['0x12345678']);
        });

        it('forwards payable so the value field is shown', () => {
            expect(getStateMutability('payable')).toEqual('payable');
        });

        it('forwards nonpayable', () => {
            expect(getStateMutability('nonpayable')).toEqual('nonpayable');
        });

        it('leaves it undefined when the backend does not return it', () => {
            expect(getStateMutability()).toBeUndefined();
        });
    });

    describe('showsOnlyAuthorizedActions', () => {
        const transfers = [
            generateAllowedAction({ selector: null }),
            generateAllowedAction({ selector: '0xa9059cbb' }),
        ];
        const call = generateAllowedAction({ selector: '0x12345678' });

        it.each([
            { name: 'nothing restricts the actions', expected: false },
            {
                name: 'nothing is authorized',
                allowedActions: [],
                expected: true,
            },
            {
                name: 'only transfers are authorized and the account has none',
                allowedActions: transfers,
                expected: false,
            },
            {
                name: 'one of the authorized actions can be offered',
                allowedActions: [...transfers, call],
                expected: true,
            },
            {
                name: 'the account sends the authorized transfers',
                allowedActions: transfers,
                transfer: {},
                expected: true,
            },
            {
                name: 'the only authorized actions are excluded',
                allowedActions: transfers,
                transfer: {},
                excludeActionTypes: [ProposalActionType.TRANSFER],
                expected: false,
            },
        ])(
            'returns $expected when $name',
            ({ allowedActions, transfer, excludeActionTypes, expected }) => {
                expect(
                    actionComposerUtils.showsOnlyAuthorizedActions({
                        t: tMock,
                        account: createAccount([], transfer),
                        allowedActions,
                        excludeActionTypes,
                    }),
                ).toBe(expected);
            },
        );
    });

    describe('decodeActions', () => {
        const rawAction = { to: '0xTo', value: '1', data: '0x1234' };
        const decodeSpy = jest.spyOn(
            smartContractService,
            'decodeTransactionsLight',
        );

        beforeEach(() => {
            decodeSpy.mockResolvedValue([
                generateProposalAction({ to: '0xTo', type: 'Decoded' }),
            ]);
        });

        afterEach(() => {
            decodeSpy.mockReset();
        });

        it('decodes the actions as sent by the account and shapes them for it', async () => {
            const actions = await actionComposerUtils.decodeActions(
                {
                    ...createAccount(),
                    address: '0xAccount',
                    actionDefaults: { daoId: 'dao-id' },
                    normalizeDecodedActions: (decoded) =>
                        decoded.map((action) => ({
                            ...action,
                            type: 'Normalized',
                        })),
                },
                [rawAction],
            );

            expect(decodeSpy).toHaveBeenCalledWith({
                urlParams: { network: Network.ETHEREUM_SEPOLIA },
                queryParams: { from: '0xAccount' },
                body: [rawAction],
            });
            expect(actions).toEqual([
                expect.objectContaining({
                    to: '0xTo',
                    type: 'Normalized',
                    daoId: 'dao-id',
                }),
            ]);
        });

        it('leaves the actions to the decoded view, with no sender, for an account known by its network only', async () => {
            const [action] = await actionComposerUtils.decodeActions(
                createAccount(),
                [rawAction],
            );

            expect(decodeSpy).toHaveBeenCalledWith(
                expect.objectContaining({ queryParams: undefined }),
            );
            expect(action.type).toEqual('Unknown');
            expect(action.daoId).toBeUndefined();
        });
    });
});
