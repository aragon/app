import {
    AddressResolutionProvider,
    addressEntryKey,
    addressUtils,
    GukModulesProvider,
} from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import translations from '@/assets/locales/en.json';
import { Network } from '@/shared/api/daoService';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { generateDao } from '@/shared/testUtils';
import {
    type IWorkspaceAccountValuation,
    WorkspaceAccountInfoStatus,
    WorkspaceAccountInfoType,
    WorkspaceAccountValuationStatus,
} from '../../api/workspaceQueryService';
import { WorkspaceAccountType } from '../../api/workspaceService';
import {
    type IWorkspaceSelectAccountDialogItemProps,
    WorkspaceSelectAccountDialogItem,
} from './workspaceSelectAccountDialogItem';

describe('<WorkspaceSelectAccountDialogItem /> component', () => {
    const address = '0x1F01e6fe406295c9fe42189A2ef999636a04132a';
    const account = {
        id: `${Network.ETHEREUM_SEPOLIA}-${address}`,
        type: WorkspaceAccountType.SAFE,
        address,
        network: Network.ETHEREUM_SEPOLIA,
    };

    const createTestComponent = (
        props?: Partial<IWorkspaceSelectAccountDialogItemProps>,
    ) => {
        const completeProps: IWorkspaceSelectAccountDialogItemProps = {
            account,
            ...props,
        };

        return (
            <GukModulesProvider>
                <WorkspaceSelectAccountDialogItem {...completeProps} />
            </GukModulesProvider>
        );
    };

    it('badges the avatar with the logo of the network of the account', () => {
        render(createTestComponent());

        const { name, logo } = networkDefinitions[Network.ETHEREUM_SEPOLIA];
        expect(screen.getByRole('img', { name })).toHaveAttribute('src', logo);
    });

    it('displays the type of the account when not in multi-select mode', () => {
        render(createTestComponent());

        expect(
            screen.getByText(/workspaceSelectAccountDialogItem.type.safe/),
        ).toBeInTheDocument();
        expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    });

    it('tags an Aragon account "OSx"', () => {
        render(
            createTestComponent({
                account: { ...account, type: WorkspaceAccountType.DAO },
            }),
        );

        expect(
            screen.getByText(/workspaceSelectAccountDialogItem.type.dao/),
        ).toBeInTheDocument();
        expect(
            translations.app.workspace.workspaceSelectAccountDialogItem.type
                .dao,
        ).toBe('OSx');
    });

    it('displays the name the accounts API resolved', () => {
        render(
            createTestComponent({
                accountInfo: {
                    network: Network.ETHEREUM_SEPOLIA,
                    address,
                    type: WorkspaceAccountInfoType.SAFE,
                    status: WorkspaceAccountInfoStatus.AVAILABLE,
                    indexed: true,
                    name: 'Treasury',
                },
            }),
        );

        expect(screen.getByText('Treasury')).toBeInTheDocument();
    });

    describe('value', () => {
        // A Safe on a mainnet is the only account that is valued.
        const mainnetSafe = {
            ...account,
            id: `${Network.ETHEREUM_MAINNET}-${address}`,
            network: Network.ETHEREUM_MAINNET,
        };
        const valuation: IWorkspaceAccountValuation = {
            network: Network.ETHEREUM_MAINNET,
            address,
            status: WorkspaceAccountValuationStatus.AVAILABLE,
            tvl: { usd: '1234.50', asOf: '2026-12-11T10:00:00.000Z' },
        };

        it('displays the value of a Safe in multi-select mode', () => {
            render(
                createTestComponent({
                    account: mainnetSafe,
                    isMultiSelect: true,
                    valuation,
                }),
            );

            expect(
                screen.getByText(/workspaceSelectAccountDialogItem.tvl/),
            ).toBeInTheDocument();
        });

        it('displays a placeholder while the value of a Safe is being read', () => {
            render(
                createTestComponent({
                    account: mainnetSafe,
                    isMultiSelect: true,
                    isValuationPending: true,
                }),
            );

            expect(screen.getByRole('status')).toBeInTheDocument();
        });

        it.each([
            ['unavailable', WorkspaceAccountValuationStatus.UNAVAILABLE],
            ['unsupported', WorkspaceAccountValuationStatus.UNSUPPORTED],
        ])('displays nothing for a value that is %s', (_label, status) => {
            render(
                createTestComponent({
                    account: mainnetSafe,
                    isMultiSelect: true,
                    valuation: { ...valuation, status, tvl: undefined },
                }),
            );

            expect(
                screen.queryByText(/workspaceSelectAccountDialogItem.tvl/),
            ).not.toBeInTheDocument();
            expect(screen.queryByRole('status')).not.toBeInTheDocument();
        });

        it('does not wait for the value of a Safe on a testnet', () => {
            render(
                createTestComponent({
                    isMultiSelect: true,
                    isValuationPending: true,
                }),
            );

            expect(screen.queryByRole('status')).not.toBeInTheDocument();
        });

        it('does not wait for the value of a DAO', () => {
            render(
                createTestComponent({
                    account: {
                        ...mainnetSafe,
                        type: WorkspaceAccountType.DAO,
                    },
                    isMultiSelect: true,
                    isValuationPending: true,
                }),
            );

            expect(screen.queryByRole('status')).not.toBeInTheDocument();
        });
    });

    describe('multi-select mode', () => {
        it('displays a checkbox reflecting the selection and the note', () => {
            render(
                createTestComponent({
                    isMultiSelect: true,
                    isActive: true,
                    note: 'Member',
                }),
            );

            expect(screen.getByRole('checkbox')).toBeChecked();
            expect(screen.getByText('Member')).toBeInTheDocument();
            expect(
                screen.queryByText(/workspaceSelectAccountDialogItem.type/),
            ).not.toBeInTheDocument();
        });

        it('labels the checkbox with the account', () => {
            render(createTestComponent({ isMultiSelect: true }));

            expect(screen.getByRole('checkbox')).toHaveAccessibleName(
                new RegExp(addressUtils.truncateAddress(address)),
            );
        });

        describe('with an address book naming the address', () => {
            const chainName = networkDefinitions[Network.ETHEREUM_SEPOLIA].name;
            const renderWithBook = (
                props?: Partial<IWorkspaceSelectAccountDialogItemProps>,
            ) =>
                render(
                    <AddressResolutionProvider
                        entries={
                            new Map([
                                [
                                    addressEntryKey(
                                        address,
                                        networkDefinitions[
                                            Network.ETHEREUM_SEPOLIA
                                        ].id,
                                    ),
                                    [
                                        {
                                            label: 'Ops Safe',
                                            source: 'workspace' as const,
                                        },
                                    ],
                                ],
                            ])
                        }
                    >
                        {createTestComponent({ isMultiSelect: true, ...props })}
                    </AddressResolutionProvider>,
                );

            it("shows your name over the DAO's own, once, with the plain short address", () => {
                renderWithBook({
                    accountInfo: {
                        network: Network.ETHEREUM_SEPOLIA,
                        address,
                        type: WorkspaceAccountInfoType.SAFE,
                        status: WorkspaceAccountInfoStatus.AVAILABLE,
                        indexed: true,
                        name: 'Treasury',
                    },
                });

                expect(screen.getAllByText('Ops Safe')).toHaveLength(1);
                expect(screen.queryByText('Treasury')).not.toBeInTheDocument();
                expect(screen.getByRole('checkbox')).toHaveAccessibleName(
                    `Ops Safe, ${chainName}, ${addressUtils.truncateAddress(address)}`,
                );
            });

            it('labels the checkbox by the address alone when the name needs a warning', () => {
                render(
                    <AddressResolutionProvider
                        entries={
                            new Map([
                                [
                                    addressEntryKey(address, 0),
                                    [
                                        {
                                            label: 'Vault 0x123456',
                                            source: 'workspace' as const,
                                        },
                                    ],
                                ],
                            ])
                        }
                    >
                        {createTestComponent({ isMultiSelect: true })}
                    </AddressResolutionProvider>,
                );

                expect(screen.getByRole('checkbox')).toHaveAccessibleName(
                    `${addressUtils.truncateAddress(address)}, ${chainName}`,
                );
            });

            it('names an unnamed account by the address book, once', () => {
                renderWithBook();

                expect(screen.getAllByText('Ops Safe')).toHaveLength(1);
                expect(screen.getByRole('checkbox')).toHaveAccessibleName(
                    `Ops Safe, ${chainName}, ${addressUtils.truncateAddress(address)}`,
                );
            });
        });

        it('toggles the selection from the checkbox', async () => {
            const onClick = jest.fn();
            render(createTestComponent({ isMultiSelect: true, onClick }));

            await userEvent.click(screen.getByRole('checkbox'));

            expect(onClick).toHaveBeenCalledTimes(1);
        });

        it('disables the checkbox of a disabled account', () => {
            render(
                createTestComponent({ isMultiSelect: true, isDisabled: true }),
            );

            expect(screen.getByRole('checkbox')).toBeDisabled();
        });
    });

    it('does not select an account already in the workspace', async () => {
        const onClick = jest.fn();
        render(
            createTestComponent({
                isMultiSelect: true,
                isInWorkspace: true,
                onClick,
            }),
        );

        expect(screen.getByRole('checkbox')).toBeDisabled();
        await userEvent.click(screen.getByText('Ethereum Sepolia'));

        expect(onClick).not.toHaveBeenCalled();
    });

    it('shows the full address in a tooltip on its truncated form', async () => {
        render(createTestComponent());

        await userEvent.hover(
            screen.getAllByText(addressUtils.truncateAddress(address))[0],
        );

        expect(await screen.findByRole('tooltip')).toHaveTextContent(address);
    });

    it('names a DAO without a name by its address, like any other account', () => {
        render(createTestComponent({ dao: generateDao({ name: '' }) }));

        const truncated = addressUtils.truncateAddress(address);
        expect(screen.getAllByText(truncated)).toHaveLength(1);
        expect(screen.getByText('Ethereum Sepolia')).toBeInTheDocument();
    });
});
