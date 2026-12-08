import {
    AddressResolutionProvider,
    addressEntryKey,
    addressUtils,
    Dialog,
    GukModulesProvider,
} from '@aragon/gov-ui-kit';
import { QueryClient } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import * as Wagmi from 'wagmi';
import * as wagmiActions from 'wagmi/actions';
import { smartContractService } from '@/modules/governance/api/smartContractService';
import { Network } from '@/shared/api/daoService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { generateDialogContext, ReactQueryWrapper } from '@/shared/testUtils';
import {
    type IWorkspace,
    type IWorkspaceAlias,
    WorkspaceAccountType,
    workspaceService,
} from '../../api/workspaceService';
import {
    type IWorkspaceAliasDialogParams,
    type IWorkspaceAliasDialogProps,
    WorkspaceAliasDialog,
} from './workspaceAliasDialog';

jest.mock('wagmi/actions', () => ({
    ...jest.requireActual<typeof import('wagmi/actions')>('wagmi/actions'),
    getBytecode: jest.fn(),
}));

describe('<WorkspaceAliasDialog /> component', () => {
    const closeSpy = jest.fn();
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    const getBytecodeMock = jest.mocked(wagmiActions.getBytecode);

    const treasury = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';
    const other = '0x1111111111111111111111111111111111111111';

    let workspace: IWorkspace;

    beforeEach(async () => {
        useDialogContextSpy.mockReturnValue(
            generateDialogContext({ close: closeSpy }),
        );
        workspace = await workspaceService.createWorkspace({
            body: {
                name: 'Demo',
                description: '',
                avatar: null,
                links: [],
                accounts: [],
                targets: [],
            },
        });
    });

    afterEach(() => {
        useDialogContextSpy.mockReset();
        getBytecodeMock.mockReset();
        closeSpy.mockClear();
        localStorage.clear();
    });

    const saveAlias = (
        address: string,
        name: string,
        network: Network | null = null,
    ) =>
        workspaceService.upsertWorkspaceAlias({
            urlParams: { id: workspace.id },
            body: { address, name, network },
        });

    const createTestComponent = (
        params?: Partial<IWorkspaceAliasDialogParams>,
    ) => {
        const completeProps: IWorkspaceAliasDialogProps = {
            location: {
                id: 'WORKSPACE_ALIAS',
                params: { workspaceId: workspace.id, ...params },
            },
        };

        // One client for both providers: the kit provider otherwise serves its own, shared by every test.
        const queryClient = new QueryClient();

        return (
            <ReactQueryWrapper client={queryClient}>
                <GukModulesProvider queryClient={queryClient}>
                    <Dialog.Root open={true}>
                        <WorkspaceAliasDialog {...completeProps} />
                    </Dialog.Root>
                </GukModulesProvider>
            </ReactQueryWrapper>
        );
    };

    const getAddressInput = () =>
        screen.findByRole('textbox', { name: /workspaceAliasDialog.address/ });
    // A fixed address shows read-only, in full, with no field to type in.
    const findFixedAddress = async () => {
        const fixed = await screen.findByText(
            addressUtils.getChecksum(treasury),
        );
        expect(
            screen.queryByRole('textbox', {
                name: /workspaceAliasDialog.address/,
            }),
        ).not.toBeInTheDocument();

        return fixed;
    };
    const getNameInput = () =>
        screen.getByRole('textbox', { name: /workspaceAliasDialog.name/ });
    const getSaveButton = () =>
        screen.getByRole('button', {
            name: /workspaceAliasDialog.action.save/,
        });

    const readAliases = async () =>
        (
            await workspaceService.getWorkspace({
                urlParams: { id: workspace.id },
            })
        )?.aliases;

    it('saves a name for all networks by default and closes', async () => {
        render(createTestComponent());

        await userEvent.type(await getAddressInput(), treasury);
        await userEvent.type(getNameInput(), 'Treasury');
        await userEvent.click(getSaveButton());

        await waitFor(() => expect(closeSpy).toHaveBeenCalled());
        expect(await readAliases()).toEqual([
            expect.objectContaining({
                address: treasury,
                name: 'Treasury',
                network: null,
            }),
        ]);
    });

    it('takes an ENS name for a new address and saves the address it resolves to', async () => {
        const useEnsAddressSpy = jest
            .spyOn(Wagmi, 'useEnsAddress')
            .mockReturnValue({
                data: treasury,
                isFetching: false,
                isLoading: false,
            } as unknown as ReturnType<typeof Wagmi.useEnsAddress>);
        render(createTestComponent());

        await userEvent.type(await getAddressInput(), 'treasury.eth');
        await userEvent.type(getNameInput(), 'Treasury');
        await waitFor(() => expect(getSaveButton()).toBeEnabled());
        // The address that is saved shows in full before Save, whatever the field shows.
        expect(
            screen.getByText(addressUtils.getChecksum(treasury)),
        ).toBeInTheDocument();
        await userEvent.click(getSaveButton());

        await waitFor(() => expect(closeSpy).toHaveBeenCalled());
        expect(await readAliases()).toEqual([
            expect.objectContaining({
                address: addressUtils.getChecksum(treasury),
                name: 'Treasury',
            }),
        ]);
        useEnsAddressSpy.mockRestore();
    });

    it('says when an ENS name has no address, and saves nothing', async () => {
        const useEnsAddressSpy = jest
            .spyOn(Wagmi, 'useEnsAddress')
            .mockReturnValue({
                data: null,
                isFetching: false,
                isLoading: false,
            } as unknown as ReturnType<typeof Wagmi.useEnsAddress>);
        render(createTestComponent());

        await userEvent.type(await getAddressInput(), 'nobody.eth');

        expect(
            await screen.findByText(/workspaceAliasDialog.error.ensNotFound/),
        ).toBeInTheDocument();
        expect(getSaveButton()).toBeDisabled();
        useEnsAddressSpy.mockRestore();
    });

    it('tidies the spaces of a name instead of refusing it, and saves it tidied', async () => {
        render(createTestComponent());

        await userEvent.type(await getAddressInput(), treasury);
        await userEvent.type(getNameInput(), ' Main  Treasury ');

        expect(
            screen.queryByText(/addressBook.nameError/),
        ).not.toBeInTheDocument();
        await userEvent.click(getSaveButton());

        await waitFor(() => expect(closeSpy).toHaveBeenCalled());
        expect(await readAliases()).toEqual([
            expect.objectContaining({ name: 'Main Treasury' }),
        ]);
    });

    const storedAlias: IWorkspaceAlias = {
        address: treasury,
        name: 'Treasury',
        network: null,
        updatedAt: 1,
    };

    it.each<[string, Partial<IWorkspaceAliasDialogParams>, 'address' | 'name']>(
        [
            ['the popover pencil', { address: treasury, chainId: 1 }, 'name'],
            ['the settings page, to add', {}, 'address'],
            // The name is prefilled with the saved one, and still focused.
            ['the settings page, to edit', { alias: storedAlias }, 'name'],
            [
                'the add-Safe flow',
                {
                    address: treasury,
                    network: Network.BASE_MAINNET,
                    onClose: jest.fn(),
                },
                'name',
            ],
        ],
    )(
        'focuses the address when it starts empty, else the name, when opened from %s',
        async (_, params, field) => {
            getBytecodeMock.mockResolvedValue(undefined);
            render(createTestComponent(params));

            const input =
                field === 'address'
                    ? await getAddressInput()
                    : await screen.findByRole('textbox', {
                          name: /workspaceAliasDialog.name/,
                      });
            expect(input).toHaveFocus();
        },
    );

    it('hands Cancel to the caller when it goes on from the dialog', async () => {
        getBytecodeMock.mockResolvedValue(undefined);
        const onClose = jest.fn();
        render(createTestComponent({ address: treasury, onClose }));

        await findFixedAddress();
        await userEvent.click(
            screen.getByRole('button', {
                name: /workspaceAliasDialog.action.cancel/,
            }),
        );

        expect(onClose).toHaveBeenCalledTimes(1);
        expect(closeSpy).not.toHaveBeenCalled();
    });

    it('names a Safe being added on its network only, counted, and hands Save to the caller', async () => {
        const onClose = jest.fn();
        render(
            createTestComponent({
                address: treasury,
                network: Network.BASE_MAINNET,
                position: { index: 1, count: 3 },
                onClose,
            }),
        );

        await findFixedAddress();
        expect(
            screen.getByText(/workspaceAliasDialog.position/),
        ).toHaveTextContent(/index=1.*count=3/);
        expect(
            screen.getByText(/workspaceAliasDialog.onNetwork/),
        ).toBeInTheDocument();
        expect(
            screen.queryByRole('button', {
                name: /workspaceAliasDialog.network/,
            }),
        ).not.toBeInTheDocument();
        await userEvent.type(getNameInput(), 'Ops Safe');
        await userEvent.click(getSaveButton());

        await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
        expect(closeSpy).not.toHaveBeenCalled();
        expect(await readAliases()).toEqual([
            expect.objectContaining({
                name: 'Ops Safe',
                network: Network.BASE_MAINNET,
            }),
        ]);
    });

    it('adds a Safe its own name next to your name for all networks, never moving that one', async () => {
        await saveAlias(treasury, 'Everywhere');
        const onClose = jest.fn();
        render(
            createTestComponent({
                address: treasury,
                network: Network.BASE_MAINNET,
                onClose,
            }),
        );

        await findFixedAddress();
        expect(
            screen.getByText(/workspaceAliasDialog.title.add/),
        ).toBeInTheDocument();
        expect(getNameInput()).toHaveValue('');
        await userEvent.type(getNameInput(), 'Ops Safe');
        await userEvent.click(getSaveButton());

        await waitFor(() => expect(onClose).toHaveBeenCalled());
        expect(await readAliases()).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ name: 'Everywhere', network: null }),
                expect.objectContaining({
                    name: 'Ops Safe',
                    network: Network.BASE_MAINNET,
                }),
            ]),
        );
    });

    it('keeps the stored avatar, description and links of a name it edits, and asks for neither of the last two', async () => {
        const avatar = 'ipfs://QmX4q3fu1QkSfdVFUAmSUWziCmnXtitp2TVKLbrFVBcPvv';
        const links = [{ name: 'Site', url: 'https://site.org' }];
        await workspaceService.upsertWorkspaceAlias({
            urlParams: { id: workspace.id },
            body: {
                address: treasury,
                name: 'Treasury',
                network: null,
                avatar,
                description: 'Main fund',
                links,
            },
        });
        const [stored] = (await readAliases()) ?? [];
        render(createTestComponent({ alias: stored }));

        await findFixedAddress();
        // Only the name: the address of a saved name is fixed, read-only.
        expect(screen.getAllByRole('textbox')).toHaveLength(1);
        expect(
            screen.queryByRole('button', { name: /resourcesInput.add/ }),
        ).not.toBeInTheDocument();
        await userEvent.type(getNameInput(), ' fund');
        await userEvent.click(getSaveButton());

        await waitFor(() => expect(closeSpy).toHaveBeenCalled());
        expect(await readAliases()).toEqual([
            expect.objectContaining({
                name: 'Treasury fund',
                avatar,
                description: 'Main fund',
                links,
            }),
        ]);
    });

    it.each([
        { label: 'Ops', expected: 'Ops' },
        { label: 'Lido  DAO', expected: 'Lido DAO' },
    ])(
        'starts a new name from the first name the address has that is not yours, tidied: "$label"',
        async ({ label, expected }) => {
            getBytecodeMock.mockResolvedValue(undefined);
            render(
                <AddressResolutionProvider
                    entries={
                        new Map([
                            [
                                addressEntryKey(treasury, 0),
                                [
                                    {
                                        label,
                                        source: 'other-workspace' as const,
                                        sourceLabel: 'Team',
                                    },
                                ],
                            ],
                        ])
                    }
                >
                    {createTestComponent({ address: treasury })}
                </AddressResolutionProvider>,
            );

            await waitFor(() => expect(getNameInput()).toHaveValue(expected));
        },
    );

    it('starts a new name from the verified contract name when nothing else names the address', async () => {
        getBytecodeMock.mockResolvedValue('0x6080');
        const getAbiSpy = jest
            .spyOn(smartContractService, 'getAbi')
            .mockResolvedValue({
                name: 'PluginSetupProcessor',
            } as Awaited<ReturnType<typeof smartContractService.getAbi>>);
        render(
            createTestComponent({
                address: treasury,
                chainId: networkDefinitions[Network.BASE_MAINNET].id,
            }),
        );

        await waitFor(() =>
            expect(getNameInput()).toHaveValue('PluginSetupProcessor'),
        );
        expect(getAbiSpy).toHaveBeenCalledWith({
            urlParams: { network: Network.BASE_MAINNET, address: treasury },
        });
        getAbiSpy.mockRestore();
    });

    it('never asks for the contract name of an address another name already names', async () => {
        getBytecodeMock.mockResolvedValue('0x6080');
        const getAbiSpy = jest.spyOn(smartContractService, 'getAbi');
        render(
            <AddressResolutionProvider
                entries={
                    new Map([
                        [
                            addressEntryKey(treasury, 0),
                            [{ label: 'Lido DAO', source: 'dao' as const }],
                        ],
                    ])
                }
            >
                {createTestComponent({
                    address: treasury,
                    chainId: networkDefinitions[Network.BASE_MAINNET].id,
                })}
            </AddressResolutionProvider>,
        );

        await waitFor(() => expect(getNameInput()).toHaveValue('Lido DAO'));
        expect(getAbiSpy).not.toHaveBeenCalled();
        getAbiSpy.mockRestore();
    });

    it('shows the errors of the name and the address, and disables Save', async () => {
        render(createTestComponent());

        await userEvent.type(await getAddressInput(), '0x123');
        await userEvent.type(getNameInput(), 'Vault 0x123456');

        expect(
            await screen.findByText(/workspaceAliasDialog.error.address/),
        ).toBeInTheDocument();
        expect(
            screen.getByText(/addressBook.nameError.looks-like-address/),
        ).toBeInTheDocument();
        expect(getSaveButton()).toBeDisabled();
    });

    it('says that saving replaces the name of the same address and network, and replaces it', async () => {
        await saveAlias(treasury, 'Treasury');
        render(createTestComponent());

        await userEvent.type(await getAddressInput(), treasury);
        await userEvent.type(getNameInput(), 'Vault');

        expect(
            await screen.findByText(/workspaceAliasDialog.note.replaces/),
        ).toBeInTheDocument();
        await userEvent.click(getSaveButton());

        await waitFor(() => expect(closeSpy).toHaveBeenCalled());
        expect(await readAliases()).toEqual([
            expect.objectContaining({ name: 'Vault', network: null }),
        ]);
    });

    it('keeps the description and links of the name it replaces', async () => {
        const links = [{ name: 'Site', url: 'https://site.org' }];
        await workspaceService.upsertWorkspaceAlias({
            urlParams: { id: workspace.id },
            body: {
                address: treasury,
                name: 'Treasury',
                network: null,
                description: 'Main fund',
                links,
            },
        });
        render(createTestComponent());

        await userEvent.type(await getAddressInput(), treasury);
        await userEvent.type(getNameInput(), 'Vault');
        await screen.findByText(/workspaceAliasDialog.note.replaces/);
        await userEvent.click(getSaveButton());

        await waitFor(() => expect(closeSpy).toHaveBeenCalled());
        expect(await readAliases()).toEqual([
            expect.objectContaining({
                name: 'Vault',
                description: 'Main fund',
                links,
            }),
        ]);
    });

    it('says the address has a name for another network, and adds the new one next to it', async () => {
        await saveAlias(treasury, 'Polygon Treasury', Network.POLYGON_MAINNET);
        render(createTestComponent());

        await userEvent.type(await getAddressInput(), treasury);
        await userEvent.type(getNameInput(), 'Treasury');

        expect(
            await screen.findByText(/workspaceAliasDialog.note.otherScope/),
        ).toBeInTheDocument();
        await userEvent.click(getSaveButton());

        await waitFor(() => expect(closeSpy).toHaveBeenCalled());
        expect(await readAliases()).toHaveLength(2);
    });

    it('warns, and keeps Save on, for a name used on another address', async () => {
        await saveAlias(other, 'Treasury');
        render(createTestComponent());

        await userEvent.type(await getAddressInput(), treasury);
        await userEvent.type(getNameInput(), ' treasury ');

        expect(
            await screen.findByText(/workspaceAliasDialog.warning.sameName/),
        ).toBeInTheDocument();
        expect(getSaveButton()).toBeEnabled();
    });

    it('warns with both full addresses for an address that starts and ends like a named one', async () => {
        const lookAlike = '0xd8dA000000000000000000000000000000006045';
        await saveAlias(treasury, 'Treasury');
        render(createTestComponent());

        await userEvent.type(await getAddressInput(), lookAlike);

        expect(
            await screen.findByText(
                /workspaceAliasDialog\.warning\.lookAlike\b/,
            ),
        ).toBeInTheDocument();
        expect(
            screen.getByText(/workspaceAliasDialog\.warning\.lookAlikeSaved/),
        ).toBeInTheDocument();
        expect(
            screen.getByText(/workspaceAliasDialog\.warning\.lookAlikeEntered/),
        ).toBeInTheDocument();
        expect(screen.getByText(treasury)).toBeInTheDocument();
        // The entered address in full: under the field, and in the warning.
        expect(
            screen.getAllByText(addressUtils.getChecksum(lookAlike)),
        ).toHaveLength(2);
        expect(getSaveButton()).toBeEnabled();
    });

    it("warns when the address is like one of the workspace's accounts, and when the account's name is taken", async () => {
        const lookAlike = '0xd8dA000000000000000000000000000000006045';
        await workspaceService.addWorkspaceAccount({
            urlParams: { id: workspace.id },
            body: {
                account: {
                    id: `${Network.ETHEREUM_MAINNET}-${treasury}`,
                    type: WorkspaceAccountType.SAFE,
                    address: treasury,
                    network: Network.ETHEREUM_MAINNET,
                },
                details: { name: 'Main Safe' },
            },
        });
        render(createTestComponent());

        await userEvent.type(await getAddressInput(), lookAlike);
        await userEvent.type(getNameInput(), 'Main Safe');

        expect(
            await screen.findByText(
                /workspaceAliasDialog\.warning\.lookAlike\b/,
            ),
        ).toBeInTheDocument();
        // The name of an account is an alias, so it is a name already taken.
        expect(
            screen.getByText(/workspaceAliasDialog.warning.sameName/),
        ).toBeInTheDocument();
    });

    it('edits a saved name with its address fixed, and shows why a stored name is not valid', async () => {
        const alias: IWorkspaceAlias = {
            address: treasury,
            name: 'Official Treasury',
            network: null,
            updatedAt: 0,
        };
        render(createTestComponent({ alias }));

        expect(await findFixedAddress()).toBeInTheDocument();
        expect(
            await screen.findByText(/addressBook.nameError.confusing-word/),
        ).toBeInTheDocument();
    });

    it('moves an edited name to the network picked, with no copy left behind', async () => {
        const [alias] = (await saveAlias(treasury, 'Treasury')).aliases ?? [];
        render(createTestComponent({ alias }));

        await userEvent.click(
            await screen.findByText('app.workspace.addressBook.allNetworks'),
        );
        await userEvent.click(
            screen.getByRole('menuitem', {
                name: networkDefinitions[Network.POLYGON_MAINNET].name,
            }),
        );
        await userEvent.click(getSaveButton());

        await waitFor(() => expect(closeSpy).toHaveBeenCalled());
        expect(await readAliases()).toEqual([
            expect.objectContaining({
                name: 'Treasury',
                network: Network.POLYGON_MAINNET,
            }),
        ]);
    });

    it('keeps the form and says so when the save fails', async () => {
        jest.spyOn(
            workspaceService,
            'upsertWorkspaceAlias',
        ).mockRejectedValueOnce(new Error('storage full'));
        render(createTestComponent());

        await userEvent.type(await getAddressInput(), treasury);
        await userEvent.type(getNameInput(), 'Treasury');
        await userEvent.click(getSaveButton());

        expect(
            await screen.findByText(/workspaceAliasDialog.error.save/),
        ).toBeInTheDocument();
        expect(getNameInput()).toHaveValue('Treasury');
        expect(closeSpy).not.toHaveBeenCalled();
    });

    it('asks which workspace to save to when none is given, and saves the name there', async () => {
        const other = await workspaceService.createWorkspace({
            body: {
                name: 'Other',
                description: '',
                avatar: null,
                links: [],
                accounts: [],
                targets: [],
            },
        });
        getBytecodeMock.mockResolvedValue(undefined);
        render(
            createTestComponent({ workspaceId: undefined, address: treasury }),
        );

        expect(
            await screen.findByText(/workspaceAliasDialog.workspace/),
        ).toBeInTheDocument();
        expect(getSaveButton()).toBeDisabled();

        await userEvent.click(
            await screen.findByRole('radio', { name: 'Other' }),
        );
        await userEvent.type(getNameInput(), 'Treasury');
        await userEvent.click(getSaveButton());

        await waitFor(() => expect(closeSpy).toHaveBeenCalled());
        const saved = await workspaceService.getWorkspace({
            urlParams: { id: other.id },
        });
        expect(saved?.aliases).toEqual([
            expect.objectContaining({ address: treasury, name: 'Treasury' }),
        ]);
        // Nothing went to the other workspace.
        expect((await readAliases()) ?? []).toEqual([]);
    });

    it('starts a rename off a workspace route in the workspace your name comes from, still letting you pick', async () => {
        await workspaceService.createWorkspace({
            body: {
                name: 'Other',
                description: '',
                avatar: null,
                links: [],
                accounts: [],
                targets: [],
            },
        });
        await saveAlias(treasury, 'Treasury');
        render(
            createTestComponent({ workspaceId: undefined, address: treasury }),
        );

        await findFixedAddress();
        expect(getNameInput()).toHaveValue('Treasury');
        expect(screen.getByRole('radio', { name: 'Demo' })).toBeChecked();
        expect(screen.getByRole('radio', { name: 'Other' })).not.toBeChecked();
    });

    it('saves into the only workspace without asking which one', async () => {
        getBytecodeMock.mockResolvedValue(undefined);
        render(
            createTestComponent({ workspaceId: undefined, address: treasury }),
        );

        await findFixedAddress();
        expect(
            screen.queryByText(/workspaceAliasDialog.workspace/),
        ).not.toBeInTheDocument();
        await userEvent.type(getNameInput(), 'Treasury');
        await userEvent.click(getSaveButton());

        await waitFor(() => expect(closeSpy).toHaveBeenCalled());
        expect(await readAliases()).toEqual([
            expect.objectContaining({ address: treasury, name: 'Treasury' }),
        ]);
    });

    describe('opened from the edit button beside an address', () => {
        const baseChainId = networkDefinitions[Network.BASE_MAINNET].id;
        const baseName = networkDefinitions[Network.BASE_MAINNET].name;
        const getNetworkButton = () =>
            screen.getByRole('button', {
                name: /workspaceAliasDialog.network/,
            });

        it('fixes the address and starts the name empty', async () => {
            getBytecodeMock.mockResolvedValue(undefined);
            render(createTestComponent({ address: treasury }));

            expect(await findFixedAddress()).toBeInTheDocument();
            expect(getNameInput()).toHaveValue('');
        });

        it('switches to All networks for a wallet, and says so', async () => {
            getBytecodeMock.mockResolvedValue(undefined);
            render(
                createTestComponent({
                    address: treasury,
                    chainId: baseChainId,
                }),
            );

            expect(
                await screen.findByText(
                    /workspaceAliasDialog.networkHint.wallet/,
                ),
            ).toBeInTheDocument();
            expect(getNetworkButton()).toHaveTextContent(
                /addressBook.allNetworks/,
            );
            expect(getBytecodeMock).toHaveBeenCalledTimes(1);
            // One read, of this address on the network of the page.
            expect(getBytecodeMock.mock.calls[0][1]).toEqual({
                address: treasury,
                chainId: baseChainId,
            });
        });

        it('keeps the network of the page for a contract', async () => {
            getBytecodeMock.mockResolvedValue('0x6080');
            render(
                createTestComponent({
                    address: treasury,
                    chainId: baseChainId,
                }),
            );

            expect(
                await screen.findByText(
                    /workspaceAliasDialog.networkHint.contract/,
                ),
            ).toBeInTheDocument();
            expect(getNetworkButton()).toHaveTextContent(baseName);
        });

        describe('when the check fails', () => {
            beforeEach(() => jest.useFakeTimers());
            afterEach(() => jest.useRealTimers());

            const renderAndWait = async (ms: number) => {
                render(
                    createTestComponent({
                        address: treasury,
                        chainId: baseChainId,
                    }),
                );
                await act(() => jest.advanceTimersByTimeAsync(ms));
            };

            it('retries twice, then keeps the network of the page and asks to choose', async () => {
                getBytecodeMock.mockRejectedValue(new Error('rpc down'));
                await renderAndWait(3000);

                expect(
                    screen.getByText(/workspaceAliasDialog.networkHint.failed/),
                ).toBeInTheDocument();
                expect(getBytecodeMock).toHaveBeenCalledTimes(3);
                expect(getNetworkButton()).toHaveTextContent(baseName);
            });

            it('recovers from a failed read on its own, with no message', async () => {
                getBytecodeMock
                    .mockRejectedValueOnce(new Error('rpc hiccup'))
                    .mockResolvedValue('0x6080');
                await renderAndWait(1500);

                expect(
                    screen.getByText(
                        /workspaceAliasDialog.networkHint.contract/,
                    ),
                ).toBeInTheDocument();
                expect(
                    screen.queryByText(
                        /workspaceAliasDialog.networkHint.failed/,
                    ),
                ).not.toBeInTheDocument();
            });

            it('does not retry a read that hung until the timeout', async () => {
                getBytecodeMock.mockReturnValue(new Promise(() => undefined));
                await renderAndWait(12_000);

                expect(
                    screen.getByText(/workspaceAliasDialog.networkHint.failed/),
                ).toBeInTheDocument();
                expect(getBytecodeMock).toHaveBeenCalledTimes(1);
            });
        });

        it('never changes a network the user picked', async () => {
            let answer: (code?: string) => void = () => undefined;
            getBytecodeMock.mockReturnValue(
                new Promise((resolve) => {
                    answer = (code) => resolve(code as `0x${string}`);
                }),
            );
            render(
                createTestComponent({
                    address: treasury,
                    chainId: baseChainId,
                }),
            );

            await userEvent.click(await screen.findByText(baseName));
            await userEvent.click(
                screen.getByRole('menuitem', {
                    name: networkDefinitions[Network.ETHEREUM_MAINNET].name,
                }),
            );
            answer(undefined);

            expect(
                await screen.findByText(
                    /workspaceAliasDialog.networkHint.wallet/,
                ),
            ).toBeInTheDocument();
            expect(getNetworkButton()).toHaveTextContent(
                networkDefinitions[Network.ETHEREUM_MAINNET].name,
            );
        });

        it('starts on the network of an account of the workspace, with no check', async () => {
            await workspaceService.addWorkspaceAccount({
                urlParams: { id: workspace.id },
                body: {
                    account: {
                        id: `${Network.POLYGON_MAINNET}-${treasury}`,
                        type: WorkspaceAccountType.SAFE,
                        address: treasury,
                        network: Network.POLYGON_MAINNET,
                    },
                },
            });
            render(
                createTestComponent({
                    address: treasury,
                    chainId: baseChainId,
                }),
            );

            expect(
                await screen.findByText(
                    /workspaceAliasDialog.networkHint.account/,
                ),
            ).toBeInTheDocument();
            expect(getNetworkButton()).toHaveTextContent(
                networkDefinitions[Network.POLYGON_MAINNET].name,
            );
            expect(getBytecodeMock).not.toHaveBeenCalled();
        });

        it("renames an account's name: the form opens with the alias the account was added with", async () => {
            await workspaceService.addWorkspaceAccount({
                urlParams: { id: workspace.id },
                body: {
                    account: {
                        id: `${Network.POLYGON_MAINNET}-${treasury}`,
                        type: WorkspaceAccountType.SAFE,
                        address: treasury,
                        network: Network.POLYGON_MAINNET,
                    },
                    details: { name: 'Ops Safe' },
                },
            });
            render(
                createTestComponent({
                    address: treasury,
                    chainId: networkDefinitions[Network.POLYGON_MAINNET].id,
                }),
            );

            expect(await findFixedAddress()).toBeInTheDocument();
            expect(getNameInput()).toHaveValue('Ops Safe');
            expect(getNetworkButton()).toHaveTextContent(
                networkDefinitions[Network.POLYGON_MAINNET].name,
            );
        });

        it("opens your name for the page's network, else the one for all networks, to rename it", async () => {
            await saveAlias(treasury, 'Treasury');
            await saveAlias(treasury, 'Base vault', Network.BASE_MAINNET);
            const { unmount } = render(
                createTestComponent({
                    address: treasury,
                    chainId: baseChainId,
                }),
            );
            expect(await findFixedAddress()).toBeInTheDocument();
            expect(getNameInput()).toHaveValue('Base vault');
            unmount();

            render(createTestComponent({ address: treasury, chainId: 1 }));
            await findFixedAddress();
            expect(getNameInput()).toHaveValue('Treasury');
        });

        it('adds a name over a saved one that breaks the rules, as the pencil says, showing its hidden characters', async () => {
            getBytecodeMock.mockResolvedValue(undefined);
            localStorage.setItem(
                'aragon-workspaces',
                JSON.stringify({
                    [workspace.id]: {
                        ...workspace,
                        aliases: [
                            {
                                address: treasury,
                                name: 'Trea\u200Bsury',
                                network: null,
                                updatedAt: 1,
                            },
                        ],
                    },
                }),
            );
            render(createTestComponent({ address: treasury }));

            expect(
                await screen.findByText(/workspaceAliasDialog.title.add/),
            ).toBeInTheDocument();
            expect(getNameInput()).toHaveValue('');
            expect(
                await screen.findByText(
                    /workspaceAliasDialog.note.replaces.*Trea‹U\+200B›sury/,
                ),
            ).toBeInTheDocument();
            await userEvent.type(getNameInput(), 'Treasury');
            await userEvent.click(getSaveButton());

            await waitFor(() => expect(closeSpy).toHaveBeenCalled());
            expect(await readAliases()).toEqual([
                expect.objectContaining({ name: 'Treasury', network: null }),
            ]);
        });
    });
});
