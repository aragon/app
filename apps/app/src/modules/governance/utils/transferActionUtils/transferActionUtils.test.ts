import {
    encodeFunctionData,
    erc20Abi,
    maxUint256,
    parseUnits,
    zeroAddress,
} from 'viem';
import { expectTransferRule } from '../../testUtils';
import { transferActionUtils } from './transferActionUtils';

describe('transferActionUtils', () => {
    const recipient = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266';
    const tokenAddress = '0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238';
    const native = { address: zeroAddress, decimals: 18 };
    const erc20 = { address: tokenAddress, decimals: 6 };

    describe('buildTransfer', () => {
        it('sends the native currency to the recipient, as value with no calldata', () => {
            const call = transferActionUtils.buildTransfer({
                token: native,
                recipient,
                amount: '1.5',
            });

            expect(call).toEqual({
                to: recipient,
                value: parseUnits('1.5', 18).toString(),
                data: '0x',
            });
            expectTransferRule(call!, {
                receiver: recipient,
                amount: parseUnits('1.5', 18),
            });
        });

        it('sends an ERC-20 token by calling transfer(recipient, amount) on the token, with no value', () => {
            const call = transferActionUtils.buildTransfer({
                token: erc20,
                recipient,
                amount: '2.5',
            });

            expect(call).toEqual({
                to: tokenAddress,
                value: '0',
                data: encodeFunctionData({
                    abi: erc20Abi,
                    functionName: 'transfer',
                    args: [recipient, parseUnits('2.5', 6)],
                }),
            });
            expectTransferRule(call!, {
                receiver: recipient,
                amount: parseUnits('2.5', 6),
                token: tokenAddress,
            });
        });

        it.each([
            ['native', native, undefined],
            ['ERC-20', erc20, tokenAddress],
        ])('builds a zero %s transfer', (_, token, expectedToken) => {
            const call = transferActionUtils.buildTransfer({
                token,
                recipient,
                amount: '0',
            });

            expectTransferRule(call!, {
                receiver: recipient,
                amount: BigInt(0),
                token: expectedToken,
            });
        });

        it.each([
            ['native', native, undefined],
            ['ERC-20', erc20, tokenAddress],
        ])(
            'builds a %s transfer of the largest uint256 amount',
            (_, token, expectedToken) => {
                const amount = maxUint256.toString();
                const call = transferActionUtils.buildTransfer({
                    token: { ...token, decimals: 0 },
                    recipient,
                    amount,
                });

                expectTransferRule(call!, {
                    receiver: recipient,
                    amount: maxUint256,
                    token: expectedToken,
                });
            },
        );

        it.each([
            ['above uint256', (maxUint256 + BigInt(1)).toString()],
            ['negative', '-1'],
            ['malformed', '1abc'],
            ['not a number', 'abc'],
            ['empty', ''],
            ['more precise than the token', '0.5'],
        ])('builds nothing for an amount that is %s', (_, amount) => {
            expect(
                transferActionUtils.buildTransfer({
                    token: { ...erc20, decimals: 0 },
                    recipient,
                    amount,
                }),
            ).toBeUndefined();
            expect(
                transferActionUtils.buildTransfer({
                    token: { ...native, decimals: 0 },
                    recipient,
                    amount,
                }),
            ).toBeUndefined();
        });

        it('reads an amount in scientific notation, and an explicit zero', () => {
            expectTransferRule(
                transferActionUtils.buildTransfer({
                    token: native,
                    recipient,
                    amount: '5e-1',
                })!,
                {
                    receiver: recipient,
                    amount: parseUnits('0.5', 18),
                },
            );
            expectTransferRule(
                transferActionUtils.buildTransfer({
                    token: native,
                    recipient,
                    amount: '0',
                })!,
                {
                    receiver: recipient,
                    amount: BigInt(0),
                },
            );
        });

        // `parseUnits` would round these: the call would send another amount than the field shows.
        it.each([
            ['1.9999999', 6],
            ['0.0000004', 6],
            ['0.5', 0],
        ])(
            'builds nothing for %s at %d decimals, more precise than the token',
            (amount, decimals) => {
                expect(
                    transferActionUtils.buildTransfer({
                        token: { ...erc20, decimals },
                        recipient,
                        amount,
                    }),
                ).toBeUndefined();
            },
        );

        it.each([
            ['no token', { token: undefined, recipient, amount: '1' }],
            [
                'no recipient',
                { token: native, recipient: undefined, amount: '1' },
            ],
            [
                'a recipient that is not an address',
                { token: native, recipient: 'alice.eth', amount: '1' },
            ],
        ])('builds nothing with %s', (_, params) => {
            expect(transferActionUtils.buildTransfer(params)).toBeUndefined();
        });
    });

    // A transfer action of the form: what the user picked, nothing else.
    const transferAction = (extra: Record<string, unknown> = {}) => ({
        type: 'Transfer',
        to: zeroAddress,
        value: '0',
        data: '0x',
        asset: { token: { ...erc20, name: 'USDC' } },
        receiver: { address: recipient },
        amount: '3',
        ...extra,
    });

    describe('buildTransferCall', () => {
        it('builds the call from the picked token, recipient and amount, whatever the action holds in to, value and data', () => {
            const call = transferActionUtils.buildTransferCall(
                transferAction({
                    to: recipient,
                    value: '5',
                    data: '0xa9059cbb',
                }) as never,
            );

            expectTransferRule(call!, {
                receiver: recipient,
                amount: parseUnits('3', 6),
                token: tokenAddress,
            });
        });

        it('builds nothing while an imported ERC-20 transfer waits for the decimals of its token', () => {
            expect(
                transferActionUtils.buildTransferCall(
                    transferAction({ rawAmount: '3000000' }) as never,
                ),
            ).toBeUndefined();
        });

        it('builds a locked transfer only for its own token', () => {
            const locked = {
                type: 'TransferActionLocked',
                lockedToken: tokenAddress,
            };
            expectTransferRule(
                transferActionUtils.buildTransferCall(
                    transferAction(locked) as never,
                )!,
                {
                    receiver: recipient,
                    amount: parseUnits('3', 6),
                    token: tokenAddress,
                },
            );
            expect(
                transferActionUtils.buildTransferCall(
                    transferAction({
                        ...locked,
                        lockedToken:
                            '0x3333333333333333333333333333333333333333',
                    }) as never,
                ),
            ).toBeUndefined();
        });

        it('builds nothing for another token than its locked one, whatever its type', () => {
            expect(
                transferActionUtils.buildTransferCall(
                    transferAction({ lockedToken: zeroAddress }) as never,
                ),
            ).toBeUndefined();
        });
    });

    describe('buildTransferCall with a locked recipient', () => {
        const locked = {
            receiver: { address: recipient },
            lockedReceiver: recipient,
        };

        it('builds a transfer locked to one recipient only for that recipient', () => {
            expectTransferRule(
                transferActionUtils.buildTransferCall(
                    transferAction(locked) as never,
                )!,
                {
                    receiver: recipient,
                    amount: parseUnits('3', 6),
                    token: tokenAddress,
                },
            );
            expect(
                transferActionUtils.buildTransferCall(
                    transferAction({
                        ...locked,
                        receiver: {
                            address:
                                '0x3333333333333333333333333333333333333333',
                        },
                    }) as never,
                ),
            ).toBeUndefined();
        });
    });

    describe('withTransferCall', () => {
        it.each([
            ['native', { asset: { token: { ...native, name: 'Ether' } } }],
            ['ERC-20', {}],
            [
                'locked',
                { type: 'TransferActionLocked', lockedToken: tokenAddress },
            ],
        ])('shows a %s transfer with the call it commits to', (_, extra) => {
            const action = transferAction(extra);
            const shown = transferActionUtils.withTransferCall(action as never);

            expect(shown).toEqual(
                expect.objectContaining(
                    transferActionUtils.buildTransferCall(action as never)!,
                ),
            );
        });

        it('shows no old call when the transfer cannot be built, only the token it will call', () => {
            const shown = transferActionUtils.withTransferCall(
                transferAction({
                    to: recipient,
                    value: '7',
                    data: '0xa9059cbb',
                    receiver: { address: 'bob' },
                }) as never,
            );

            expect(shown).toEqual(
                expect.objectContaining({
                    to: tokenAddress,
                    value: '',
                    data: '',
                }),
            );
        });

        it('keeps no calldata (0x) for a transfer with no token picked yet, so it shows as a transfer', () => {
            const shown = transferActionUtils.withTransferCall(
                transferAction({ asset: undefined }) as never,
            );

            expect(shown).toEqual(
                expect.objectContaining({ to: '', value: '', data: '0x' }),
            );
        });

        it('keeps no calldata (0x) for a native transfer that cannot be built yet, so it shows as a native send', () => {
            const shown = transferActionUtils.withTransferCall(
                transferAction({
                    asset: { token: { ...native, name: 'Ether' } },
                    receiver: undefined,
                }) as never,
            );

            expect(shown).toEqual(
                expect.objectContaining({ to: '', value: '', data: '0x' }),
            );
        });
    });
});
