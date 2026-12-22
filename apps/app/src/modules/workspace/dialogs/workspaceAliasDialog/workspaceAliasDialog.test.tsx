import {
    AddressResolutionProvider,
    addressEntryKey,
    addressUtils,
    Dialog,
    GukModulesProvider,
    type IAddressInputProps,
    type IAddressInputResolvedValue,
} from '@aragon/gov-ui-kit';
import { QueryClient } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import * as Wagmi from 'wagmi';
import { smartContractService } from '@/modules/governance/api/smartContractService';
import { Network } from '@/shared/api/daoService';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { generateDialogContext, ReactQueryWrapper } from '@/shared/testUtils';
import { plausibleAnalyticsUtils } from '@/shared/utils/plausibleAnalyticsUtils';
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

// The address field, swapped for a stub by the tests that type into it and answer its lookup in any order.
let mockAddressInputStub: ((props: IAddressInputProps) => void) | undefined;
jest.mock('@aragon/gov-ui-kit', () => {
    const actual =
        jest.requireActual<typeof import('@aragon/gov-ui-kit')>(
            '@aragon/gov-ui-kit',
        );
    const { forwardRef } = jest.requireActual<typeof import('react')>('react');
    const AddressInput = forwardRef<HTMLTextAreaElement, IAddressInputProps>(
        (props, ref) => {
            if (mockAddressInputStub == null) {
                return <actual.AddressInput ref={ref} {...props} />;
            }
            mockAddressInputStub(props);
            return <span data-testid="address-input-stub" />;
        },
    );

    return { ...actual, AddressInput };
});

describe('<WorkspaceAliasDialog /> component', () => {
    const closeSpy = jest.fn();
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');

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
    // A fixed address shows in full in the address field, locked: nothing to type in.
    const findFixedAddress = async () => {
        const fixed = await screen.findByRole('textbox', {
            name: /workspaceAliasDialog.address/,
        });
        expect(fixed).toBeDisabled();
        expect(fixed).toHaveValue(addressUtils.getChecksum(treasury));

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
        // Leaving the field keeps the whole address in it: the textarea draws its value, never cut to 0xd8dA…6045.
        await userEvent.click(getNameInput());
        expect(await getAddressInput()).toHaveValue(
            addressUtils.getChecksum(treasury),
        );
        // A typed address shows once, in the field as picked: no grey box repeats it.
        expect(
            screen.getAllByText(addressUtils.getChecksum(treasury), {
                ignore: 'textarea',
            }),
        ).toHaveLength(1);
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

    // "Add address" in an address field opens the dialog with what was typed, and picks what is saved.
    it('starts with the given name and tells, once gone, the address it saved', async () => {
        const onDone = jest.fn();
        const { unmount } = render(
            createTestComponent({ address: treasury, name: 'Nadia', onDone }),
        );
        await findFixedAddress();

        expect(getNameInput()).toHaveValue('Nadia');
        await userEvent.click(getSaveButton());
        await waitFor(() => expect(closeSpy).toHaveBeenCalled());

        unmount();
        await waitFor(() =>
            expect(onDone).toHaveBeenCalledWith(
                addressUtils.getChecksum(treasury),
            ),
        );
    });

    it('tells nothing was saved when closed without saving', async () => {
        const onDone = jest.fn();
        const { unmount } = render(
            createTestComponent({ address: treasury, onDone }),
        );
        await findFixedAddress();

        unmount();
        await waitFor(() => expect(onDone).toHaveBeenCalledWith(undefined));
        expect(onDone).toHaveBeenCalledTimes(1);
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
        // The field shows the ENS name: the address that is saved shows in full under it before Save.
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

    describe('the explorer button of the address field', () => {
        let field: IAddressInputProps | undefined;

        beforeEach(() => {
            mockAddressInputStub = (props) => {
                field = props;
            };
        });

        afterEach(() => {
            mockAddressInputStub = undefined;
            field = undefined;
        });

        it("follows the name's network", async () => {
            const chainId = networkDefinitions[Network.BASE_MAINNET].id;
            render(createTestComponent({ chainId }));
            await screen.findByTestId('address-input-stub');
            expect(field?.chainId).toBe(chainId);
        });

        it('links nowhere for a name saved for all networks', async () => {
            render(createTestComponent());
            await screen.findByTestId('address-input-stub');
            expect(field?.chainId).toBe(0);
        });
    });

    describe('when the ENS lookup answers late', () => {
        let field: IAddressInputProps | undefined;
        // The address input calls the first onAccept it was given, as the kit's keeps it in a ref.
        let firstAccept: IAddressInputProps['onAccept'];

        beforeEach(() => {
            mockAddressInputStub = (props) => {
                field = props;
                firstAccept ??= props.onAccept;
            };
        });

        afterEach(() => {
            mockAddressInputStub = undefined;
            field = undefined;
            firstAccept = undefined;
        });

        const type = (value: string) => act(() => field?.onChange?.(value));
        const answer = (value?: IAddressInputResolvedValue) =>
            act(() => firstAccept?.(value));

        it('drops the answer for a name the field no longer shows', async () => {
            render(createTestComponent());
            await screen.findByTestId('address-input-stub');

            await type('foo.eth');
            await type('fooo.eth');
            await answer({ address: treasury, name: 'foo.eth' });
            await userEvent.type(getNameInput(), 'Treasury');

            expect(getSaveButton()).toBeDisabled();
        });

        it('takes the answer for the name the field shows', async () => {
            render(createTestComponent());
            await screen.findByTestId('address-input-stub');

            await type('foo.eth');
            await answer({ address: treasury, name: 'foo.eth' });
            await userEvent.type(getNameInput(), 'Treasury');

            await waitFor(() => expect(getSaveButton()).toBeEnabled());
        });

        it('clears the address when the field no longer resolves', async () => {
            render(createTestComponent());
            await screen.findByTestId('address-input-stub');

            await type('foo.eth');
            await answer({ address: treasury, name: 'foo.eth' });
            await userEvent.type(getNameInput(), 'Treasury');
            await waitFor(() => expect(getSaveButton()).toBeEnabled());
            await answer(undefined);

            await waitFor(() => expect(getSaveButton()).toBeDisabled());
        });

        it('shows no error when the field answers on mount, before anything is typed', async () => {
            render(createTestComponent());
            await screen.findByTestId('address-input-stub');

            await answer(undefined);
            // Time for the form to validate, had it been written to.
            await act(async () => undefined);

            expect(getSaveButton()).toBeEnabled();
        });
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
        ],
    )(
        'focuses the address when it starts empty, else the name, when opened from %s',
        async (_, params, field) => {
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
        // Only the name can be typed in: the address of a saved name is fixed, its field locked.
        expect(
            screen
                .getAllByRole('textbox')
                .filter((textbox) => !(textbox as HTMLInputElement).disabled),
        ).toHaveLength(1);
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
            render(
                <AddressResolutionProvider
                    entries={
                        new Map([
                            [
                                addressEntryKey(treasury, 0),
                                [
                                    {
                                        label,
                                        source: 'dao' as const,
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

    it('never starts a new name from a name only another workspace has', async () => {
        render(
            <AddressResolutionProvider
                entries={
                    new Map([
                        [
                            addressEntryKey(treasury, 0),
                            [
                                {
                                    label: 'Treasury',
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

        // The name is listed as evidence, never put in the field.
        await waitFor(() => expect(getNameInput()).toBeInTheDocument());
        await act(async () => undefined);
        expect(getNameInput()).toHaveValue('');
    });

    it('starts a new name from the verified contract name when nothing else names the address', async () => {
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
        // The entered address in full: in the field, and in the warning.
        expect(
            screen.getAllByText(addressUtils.getChecksum(lookAlike), {
                ignore: 'textarea',
            }),
        ).toHaveLength(1);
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

    it('edits a saved name with its address fixed, and shows why a stored name is not valid only on save', async () => {
        const alias: IWorkspaceAlias = {
            address: treasury,
            name: 'Official Treasury',
            network: null,
            updatedAt: 0,
        };
        render(createTestComponent({ alias }));

        expect(await findFixedAddress()).toBeInTheDocument();
        expect(
            screen.queryByText(/addressBook.nameError.confusing-word/),
        ).not.toBeInTheDocument();

        await userEvent.click(getSaveButton());
        expect(
            await screen.findByText(/addressBook.nameError.confusing-word/),
        ).toBeInTheDocument();
        expect(closeSpy).not.toHaveBeenCalled();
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

    describe('analytics', () => {
        const trackSpy = jest.spyOn(plausibleAnalyticsUtils, 'track');

        beforeEach(() => {
            trackSpy.mockClear().mockImplementation(() => undefined);
        });

        afterEach(() => {
            trackSpy.mockReset();
        });

        it('tracks a name added for all networks once it is saved', async () => {
            render(createTestComponent());

            await userEvent.type(await getAddressInput(), treasury);
            await userEvent.type(getNameInput(), 'Treasury');
            await userEvent.click(getSaveButton());

            await waitFor(() => expect(closeSpy).toHaveBeenCalled());
            expect(trackSpy.mock.calls).toEqual([
                ['address_book_contact_add', { network: 'all' }],
            ]);
        });

        it('tracks an edited name with the network it is saved for', async () => {
            const [alias] =
                (await saveAlias(treasury, 'Treasury')).aliases ?? [];
            render(createTestComponent({ alias }));

            await userEvent.click(
                await screen.findByText(
                    'app.workspace.addressBook.allNetworks',
                ),
            );
            await userEvent.click(
                screen.getByRole('menuitem', {
                    name: networkDefinitions[Network.POLYGON_MAINNET].name,
                }),
            );
            await userEvent.click(getSaveButton());

            await waitFor(() => expect(closeSpy).toHaveBeenCalled());
            expect(trackSpy.mock.calls).toEqual([
                [
                    'address_book_contact_edit',
                    { network: Network.POLYGON_MAINNET },
                ],
            ]);
        });

        it('tracks nothing when the save fails', async () => {
            jest.spyOn(
                workspaceService,
                'upsertWorkspaceAlias',
            ).mockRejectedValueOnce(new Error('storage full'));
            render(createTestComponent());

            await userEvent.type(await getAddressInput(), treasury);
            await userEvent.type(getNameInput(), 'Treasury');
            await userEvent.click(getSaveButton());

            await screen.findByText(/workspaceAliasDialog.error.save/);
            expect(trackSpy).not.toHaveBeenCalled();
        });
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
        const getNetworkButton = () =>
            screen.getByRole('button', {
                name: /workspaceAliasDialog.network/,
            });

        it('fixes the address and starts the name empty', async () => {
            render(createTestComponent({ address: treasury }));

            expect(await findFixedAddress()).toBeInTheDocument();
            expect(getNameInput()).toHaveValue('');
        });

        it('starts on All networks, also on the page of a network, and asks for Address, Name, then Network', async () => {
            render(
                createTestComponent({
                    address: treasury,
                    chainId: baseChainId,
                }),
            );

            await findFixedAddress();
            expect(getNetworkButton()).toHaveTextContent(
                /addressBook.allNetworks/,
            );
            const labels = screen
                .getAllByText(/workspaceAliasDialog\.(address|name|network)$/)
                .map((label) => label.textContent);
            expect(labels).toEqual([
                'app.workspace.workspaceAliasDialog.address',
                'app.workspace.workspaceAliasDialog.name',
                'app.workspace.workspaceAliasDialog.network',
            ]);
        });

        it('opens the fixed address on the explorer of the page network', async () => {
            // The app builds explorer links in its address book provider; here, one that names the network it is given.
            const buildExplorerUrl = (address: string, chainId: number) =>
                `https://explorer-${chainId.toString()}.test/address/${address}`;
            render(
                <AddressResolutionProvider buildExplorerUrl={buildExplorerUrl}>
                    {createTestComponent({
                        address: treasury,
                        chainId: baseChainId,
                    })}
                </AddressResolutionProvider>,
            );

            // The locked field shows the address as picked: its popover, on hover, holds the explorer link.
            await findFixedAddress();
            await userEvent.hover(
                screen.getByText(addressUtils.getChecksum(treasury), {
                    ignore: 'textarea',
                }),
            );
            const popover = await screen.findByRole('tooltip');
            expect(
                within(popover).getByRole('link', {
                    name: 'Open in block explorer',
                }),
            ).toHaveAttribute(
                'href',
                `https://explorer-${baseChainId.toString()}.test/address/${addressUtils.getChecksum(treasury)}`,
            );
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
