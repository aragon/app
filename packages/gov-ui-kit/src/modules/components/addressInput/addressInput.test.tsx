import { QueryClient } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState } from 'react';
import { type Address, getAddress } from 'viem';
import { mainnet } from 'viem/chains';
import type { UseEnsAddressReturnType, UseEnsNameReturnType } from 'wagmi';
import * as wagmi from 'wagmi';
import {
    AddressNetworkProvider,
    AddressPickerProvider,
    AddressResolutionProvider,
    addressEntryKey,
    addressUtils,
    clipboardUtils,
    Dialog,
    type IAddressEntry,
    type IAddressPickerContext,
    IconType,
} from '../../../core';
import { GukModulesProvider } from '../gukModulesProvider';
import { AddressInput, type IAddressInputProps } from './addressInput';

jest.mock('../member', () => ({
    MemberAvatar: () => <div data-testid="member-avatar-mock" />,
}));

describe('<AddressInput /> component', () => {
    const pasteMock = jest.spyOn(clipboardUtils, 'paste');
    const copyMock = jest.spyOn(clipboardUtils, 'copy');

    const getChecksumMock = jest.spyOn(addressUtils, 'getChecksum');
    const isAddressMock = jest.spyOn(addressUtils, 'isAddress');

    const useEnsAddressMock = jest.spyOn(wagmi, 'useEnsAddress');
    const useEnsNameMock = jest.spyOn(wagmi, 'useEnsName');

    beforeEach(() => {
        isAddressMock.mockReturnValue(true);
        getChecksumMock.mockImplementation((value) => value as Address);
        useEnsAddressMock.mockReturnValue({
            data: undefined,
            isFetching: false,
            queryKey: ['', {}],
        } as unknown as UseEnsAddressReturnType);
        useEnsNameMock.mockReturnValue({
            data: undefined,
            isFetching: false,
            queryKey: ['', {}],
        } as unknown as UseEnsNameReturnType);
    });

    afterEach(() => {
        pasteMock.mockReset();
        copyMock.mockReset();
        getChecksumMock.mockReset();
        isAddressMock.mockReset();
        useEnsAddressMock.mockReset();
        useEnsNameMock.mockReset();
    });

    const createTestComponent = (props?: Partial<IAddressInputProps>, queryClient?: QueryClient) => {
        const completeProps = {
            ...props,
        };

        return (
            <GukModulesProvider queryClient={queryClient}>
                <AddressInput {...completeProps} />
            </GukModulesProvider>
        );
    };

    it('renders an input field', () => {
        render(createTestComponent());
        expect(screen.getByRole('textbox')).toBeInTheDocument();
    });

    it('turns off spell check, autocorrect and capitals on the input field', () => {
        render(createTestComponent());
        const input = screen.getByRole('textbox');
        expect(input).toHaveAttribute('spellcheck', 'false');
        expect(input).toHaveAttribute('autocorrect', 'off');
        expect(input).toHaveAttribute('autocapitalize', 'off');
    });

    it('shows the copy button before the external link button', () => {
        const value = '0xeefB13C7D42eFCc655E528dA6d6F7bBcf9A2251d';
        render(createTestComponent({ value }));
        const copyButton = screen.getAllByRole('button').find((button) => within(button).queryByTestId(IconType.COPY));
        const linkButton = screen.getByRole('link');
        expect(copyButton!.compareDocumentPosition(linkButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('initialises the input field using the value property', () => {
        const value = 'test.eth';
        isAddressMock.mockReturnValue(false);
        render(createTestComponent({ value }));
        expect(screen.getByDisplayValue(value)).toBeInTheDocument();
    });

    it('calls the onChange property on input field change', async () => {
        const user = userEvent.setup();
        const input = '0';
        const onChange = jest.fn();
        render(createTestComponent({ onChange }));
        await user.type(screen.getByRole('textbox'), input);
        expect(onChange).toHaveBeenCalledWith(input);
    });

    it('calls the onChange prop with the address in checksum format when enforceChecksum prop is set to true', async () => {
        const enforceChecksum = true;
        const onChange = jest.fn();
        const value = '0x9fc3da866e7df3a1c57ade1a97c9f00a70f010c';
        getChecksumMock.mockReturnValue('0x9FC3da866e7DF3a1c57adE1a97c9f00a70f010c8');
        render(createTestComponent({ value, enforceChecksum, onChange }));
        await userEvent.type(screen.getByRole('textbox'), '8');
        expect(getChecksumMock).toHaveBeenCalledWith(`${value}8`);
        expect(onChange).toHaveBeenLastCalledWith('0x9FC3da866e7DF3a1c57adE1a97c9f00a70f010c8');
    });

    it('renders a paste button to read and paste the user clipboard into the input field', async () => {
        const user = userEvent.setup();
        const userClipboard = 'vitalik.eth';
        pasteMock.mockResolvedValue(userClipboard);
        const onChange = jest.fn();
        render(createTestComponent({ onChange }));

        const pasteButton = screen.getByRole('button', { name: 'Paste' });
        expect(pasteButton).toBeInTheDocument();

        await user.click(pasteButton);
        expect(onChange).toHaveBeenCalledWith(userClipboard);
    });

    it('hides the paste button when input field is not empty', () => {
        const value = 'test';
        render(createTestComponent({ value }));
        expect(screen.queryByRole('button', { name: 'Paste' })).not.toBeInTheDocument();
    });

    it('renders a clear button to clear current input value when input is focused', async () => {
        const user = userEvent.setup();
        const value = 'test-value';
        const onChange = jest.fn();
        render(createTestComponent({ value, onChange }));

        await userEvent.click(screen.getByRole('textbox'));
        const clearButton = screen.getByRole('button', { name: 'Clear' });
        expect(clearButton).toBeInTheDocument();

        await user.click(clearButton);
        expect(onChange).toHaveBeenCalledWith(undefined);
    });

    it('renders a copy button to copy current input value when current value is a valid address', async () => {
        const user = userEvent.setup();
        const value = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';
        render(createTestComponent({ value }));
        const copyButton = screen.getAllByRole('button').find((button) => within(button).queryByTestId(IconType.COPY));
        expect(copyButton).toBeInTheDocument();
        await user.click(copyButton!);
        expect(copyMock).toHaveBeenCalledWith(value);
    });

    it('renders the external link button when input value is a valid address', () => {
        const value = '0xeefB13C7D42eFCc655E528dA6d6F7bBcf9A2251d';
        render(createTestComponent({ value }));
        const linkButton = screen.getByRole<HTMLAnchorElement>('link');
        expect(linkButton).toBeInTheDocument();
        expect(linkButton.href).toEqual(`https://etherscan.io/address/${value}`);
    });

    it('renders a loader as avatar when loading the user address', () => {
        useEnsAddressMock.mockReturnValue({ isFetching: true } as UseEnsAddressReturnType);
        render(createTestComponent());
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    it('renders the avatar for the current address', () => {
        render(createTestComponent());
        expect(screen.getByTestId('member-avatar-mock')).toBeInTheDocument();
    });

    it('defaults to ENS mode when address has ENS linked (and shows address toggle button)', async () => {
        const ensValue = 'vitalik.eth';
        const value = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';
        const onChange = jest.fn();
        useEnsNameMock.mockReturnValue({
            data: ensValue,
            isFetching: false,
            queryKey: ['', {}],
        } as unknown as UseEnsNameReturnType);

        const { rerender } = render(createTestComponent({ value, onChange }));

        await waitFor(() => expect(onChange).toHaveBeenCalledWith(ensValue));
        useEnsAddressMock.mockReturnValue({
            data: value,
            isFetching: false,
            queryKey: ['', {}],
        } as unknown as UseEnsAddressReturnType);

        rerender(createTestComponent({ value: ensValue, onChange }));

        // Auto-switched to ENS mode -> button should show '0x …' (toggle to address)
        const addressToggleButton = await screen.findByRole('button', { name: '0x…' });
        expect(addressToggleButton).toBeInTheDocument();
        // onChange should have been called with the ENS value due to initial ENS defaulting
        expect(onChange).toHaveBeenCalledWith(ensValue);
    });

    it('displays a button to display the address value linked to the ENS input when ENS is linked to an address', async () => {
        const user = userEvent.setup();
        const addressValue: Address = '0xeefB13C7D42eFCc655E528dA6d6F7bBcf9A2251d';
        const value = 'cdixon.eth';
        const onChange = jest.fn();
        useEnsAddressMock.mockReturnValue({ data: addressValue, isFetching: false } as UseEnsAddressReturnType);

        render(createTestComponent({ value, onChange }));
        const addressButton = screen.getByRole('button', { name: '0x…' });
        expect(addressButton).toBeInTheDocument();

        await user.click(addressButton);
        expect(onChange).toHaveBeenCalledWith(addressValue);
    });

    it('displays a truncated address when address is valid and input is not focused', async () => {
        const value = '0xeefB13C7D42eFCc655E528dA6d6F7bBcf9A2251d';
        render(createTestComponent({ value }));
        expect(screen.getByDisplayValue('0xeefB…251d')).toBeInTheDocument();
        await userEvent.click(screen.getByRole('textbox'));
        expect(screen.getByDisplayValue(value)).toBeInTheDocument();
    });

    it('displays the complete address when not focused with showCompleteAddress', () => {
        const value = '0xeefB13C7D42eFCc655E528dA6d6F7bBcf9A2251d';
        render(createTestComponent({ value, showCompleteAddress: true }));
        expect(screen.getByDisplayValue(value)).toBeInTheDocument();
        expect(screen.queryByDisplayValue('0xeefB…251d')).not.toBeInTheDocument();
    });

    it('fits its height to the text whenever the shown value changes, so a full address is never cut', () => {
        // jsdom has no layout: the text height here grows with the text length.
        const scrollHeight = jest
            .spyOn(HTMLTextAreaElement.prototype, 'scrollHeight', 'get')
            .mockImplementation(function (this: HTMLTextAreaElement) {
                return this.value.length;
            });
        const { rerender } = render(createTestComponent({ value: '0x12', showCompleteAddress: true }));
        expect(screen.getByRole('textbox').style.height).toBe('4px');
        const value = '0xeefB13C7D42eFCc655E528dA6d6F7bBcf9A2251d';
        rerender(createTestComponent({ value, showCompleteAddress: true }));
        expect(screen.getByRole('textbox').style.height).toBe(`${value.length.toString()}px`);
        scrollHeight.mockRestore();
    });

    it('does not truncate ENS name when input is not focused', async () => {
        const value = 'longensname.eth';
        isAddressMock.mockReturnValue(false);
        render(createTestComponent({ value }));
        expect(screen.getByDisplayValue(value)).toBeInTheDocument();
        await userEvent.click(screen.getByRole('textbox'));
        expect(screen.getByDisplayValue(value)).toBeInTheDocument();
    });

    it('triggers the onAccept property with the normalised ENS when input value is a valid ENS and has an address linked to it', () => {
        const value = 'ViTaLiK.eth';
        const acceptedValue = { name: 'vitalik.eth', address: '0xeefB13C7D42eFCc655E528dA6d6F7bBcf9A2251d' };
        const onAccept = jest.fn();
        useEnsAddressMock.mockReturnValue({
            data: acceptedValue.address,
            isFetching: false,
        } as UseEnsAddressReturnType);
        render(createTestComponent({ value, onAccept }));
        expect(onAccept).toHaveBeenCalledWith(acceptedValue);
    });

    it('triggers the onAccept property with the address is checksum format when input value is a valid address', () => {
        const value = '0xeefb13c7d42efcc655e528da6d6f7bbcf9a2251d';
        const acceptedValue = { name: 'vitalik.eth', address: '0xeefB13C7D42eFCc655E528dA6d6F7bBcf9A2251d' };
        const onAccept = jest.fn();
        getChecksumMock.mockImplementation(() => acceptedValue.address as Address);
        useEnsNameMock.mockReturnValue({
            data: acceptedValue.name,
            isFetching: false,
        } as UseEnsNameReturnType);
        render(createTestComponent({ value, onAccept }));
        expect(onAccept).toHaveBeenCalledWith(acceptedValue);
    });

    it('triggers the onAccept property with undefined ENS name when input value is a valid address', () => {
        const value = '0xeefb13c7d42efcc655e528da6d6f7bbcf9a2251d';
        const onAccept = jest.fn();
        useEnsNameMock.mockReturnValue({ data: undefined, isFetching: false } as UseEnsNameReturnType);
        render(createTestComponent({ value, onAccept }));
        expect(onAccept).toHaveBeenCalledWith({ address: value, name: undefined });
    });

    it('triggers the onAccept property with undefined when input is not a valid address nor ENS', () => {
        const value = 'test';
        isAddressMock.mockReturnValue(false);
        const onAccept = jest.fn();
        useEnsAddressMock.mockReturnValue({ data: undefined, isFetching: false } as UseEnsAddressReturnType);
        render(createTestComponent({ value, onAccept }));
        expect(onAccept).toHaveBeenCalledWith(undefined);
    });

    it('tries to resolve address when value is ENS name even if current chain-id does not support ens names, because ENS always works on mainnet', () => {
        const value = 'vitalik.eth';
        const chainId = 137; // Polygon doesn't have ENS, but mainnet does
        render(createTestComponent({ value, chainId }));
        // ENS resolution should be enabled because mainnet is configured in defaultWagmiConfig
        const queryObject = { query: { enabled: true } };
        expect(useEnsAddressMock).toHaveBeenCalledWith(expect.objectContaining(queryObject));
    });

    it('tries to resolve ens when value is a valid address even if current chain-id does not support ens names, because ENS always works on mainnet', () => {
        const value = '0xeefb13c7d42efcc655e528da6d6f7bbcf9a2251d';
        const chainId = 137; // Polygon doesn't have ENS, but mainnet does
        render(createTestComponent({ value, chainId }));
        // ENS resolution should be enabled because mainnet is configured in defaultWagmiConfig
        const queryObject = { query: { enabled: true } };
        expect(useEnsNameMock).toHaveBeenCalledWith(expect.objectContaining(queryObject));
    });

    it('does not try to resolve ENS when mainnet is not configured in wagmi config', () => {
        const value = 'vitalik.eth';
        const chainId = 137;
        // Create a wagmi config without mainnet
        const wagmiConfigWithoutMainnet = {
            chains: [{ id: 137, contracts: {} }],
        } as unknown as wagmi.Config;
        render(createTestComponent({ value, chainId, wagmiConfig: wagmiConfigWithoutMainnet }));
        const queryObject = { query: { enabled: false } };
        expect(useEnsAddressMock).toHaveBeenCalledWith(expect.objectContaining(queryObject));
    });

    it('defaults chain-id to ethereum mainnet when not provided', () => {
        render(createTestComponent());
        expect(useEnsNameMock).toHaveBeenCalledWith(expect.objectContaining({ chainId: mainnet.id }));
    });

    it('updates the query cache with the current resolved ens/address when input address is linked to an ENS name', () => {
        const queryClient = new QueryClient();
        queryClient.setQueryData = jest.fn();
        const value = '0xeefb13c7d42efcc655e528da6d6f7bbcf9a2251d';
        const resolvedEns = 'test.eth';
        useEnsNameMock.mockReturnValue({ data: resolvedEns, isFetching: false } as UseEnsNameReturnType);
        render(createTestComponent({ value }, queryClient));
        expect(queryClient.setQueryData).toHaveBeenCalledWith(['', { name: resolvedEns }], value);
    });

    it('updates the query cache with the current resolved ens/address when input ENS is linked to an address', () => {
        const queryClient = new QueryClient();
        queryClient.setQueryData = jest.fn();
        const value = 'abc.eth';
        const resolvedAddress: Address = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';
        useEnsAddressMock.mockReturnValue({ data: resolvedAddress, isFetching: false } as UseEnsAddressReturnType);
        render(createTestComponent({ value }, queryClient));
        expect(queryClient.setQueryData).toHaveBeenCalledWith(['', { address: resolvedAddress }], value);
    });

    it('displays a critical alert when address checksum is invalid', () => {
        const value = '0xeefb13c7d42efcc655e528da6d6f7bbcf9a2251d';
        isAddressMock.mockImplementation((_, opts) => opts?.strict !== true);
        render(createTestComponent({ value }));
        expect(screen.getByRole('alert')).toHaveTextContent(/checksum/i);
        isAddressMock.mockRestore();
    });

    it('always uses mainnet chainId for ENS address resolution regardless of chainId prop', () => {
        const value = 'vitalik.eth';
        const chainId = 137; // Polygon
        isAddressMock.mockReturnValue(false);
        render(createTestComponent({ value, chainId }));

        expect(useEnsAddressMock).toHaveBeenCalledWith(
            expect.objectContaining({
                chainId: mainnet.id,
                name: 'vitalik.eth',
            }),
        );
    });

    it('always uses mainnet chainId for ENS name resolution regardless of chainId prop', () => {
        const value = '0xeefB13C7D42eFCc655E528dA6d6F7bBcf9A2251d';
        const chainId = 137;
        render(createTestComponent({ value, chainId }));

        expect(useEnsNameMock).toHaveBeenCalledWith(
            expect.objectContaining({
                chainId: mainnet.id,
                address: value,
            }),
        );
    });

    it('uses the provided chainId for block explorer link, not the ENS chainId', () => {
        const value = '0xeefB13C7D42eFCc655E528dA6d6F7bBcf9A2251d';
        const chainId = 137;
        render(createTestComponent({ value, chainId }));

        const linkButton = screen.getByRole<HTMLAnchorElement>('link');
        expect(linkButton).toBeInTheDocument();
        expect(linkButton.href).toEqual(`https://polygonscan.com/address/${value}`);
    });

    it('uses the correct network explorer when input is an ENS that resolves to an address', () => {
        const ens = 'alice.eth';
        const resolvedAddress: Address = '0xeefB13C7D42eFCc655E528dA6d6F7bBcf9A2251d';
        const chainId = 137; // Polygon
        useEnsAddressMock.mockReturnValue({ data: resolvedAddress, isFetching: false } as UseEnsAddressReturnType);

        render(createTestComponent({ value: ens, chainId }));

        const linkButton = screen.getByRole<HTMLAnchorElement>('link');
        expect(linkButton).toBeInTheDocument();
        expect(linkButton.href).toEqual(`https://polygonscan.com/address/${resolvedAddress}`);
    });

    describe('with an address picker', () => {
        const treasury = '0x865F1f2c83b0ee4a9116dA01BCc1e2661086E089';
        const kofi = '0xAC6399087027F972e6D2AB830dC9b33CDa035642';
        const audit = '0x8AC8D965669201C92279Ef49bE1a5564b908Ee27';
        const unsaved = '0x697D04244eDA05202C0c06AEA0bfEcED540Eb42d';

        const entries = new Map<string, IAddressEntry[]>([
            [addressEntryKey(treasury, 1), [{ label: 'Treasury ops', source: 'workspace' }]],
            [addressEntryKey(kofi, 1), [{ label: 'Kofi', source: 'workspace' }]],
            [addressEntryKey(audit, 1), [{ label: 'Audit desk', source: 'other-workspace', sourceLabel: 'Lumen' }]],
        ]);

        const picker: IAddressPickerContext = {
            groups: [
                {
                    id: 'own',
                    label: 'Meridian',
                    info: 'Current workspace',
                    isCurrent: true,
                    rows: [
                        { address: kofi, chainId: 1 },
                        { address: treasury, chainId: 1 },
                    ],
                },
                { id: 'lumen', label: 'Lumen Labs', rows: [{ address: audit, chainId: 1 }] },
            ],
        };

        beforeEach(() => {
            isAddressMock.mockImplementation((value) => /^0x[0-9a-fA-F]{40}$/.test(value ?? ''));
            getChecksumMock.mockImplementation((value) => getAddress(value ?? ''));
        });

        const Field: React.FC<Partial<IAddressInputProps>> = (props) => {
            const [value, setValue] = useState<string>();
            const handleChange = (next?: string) => {
                setValue(next);
                props.onChange?.(next);
            };

            return <AddressInput chainId={1} {...props} onChange={handleChange} value={value} />;
        };

        const renderField = (props?: Partial<IAddressInputProps>, value: IAddressPickerContext = picker) =>
            render(
                <GukModulesProvider>
                    <AddressResolutionProvider entries={entries}>
                        <AddressPickerProvider value={value}>
                            <Field {...props} />
                        </AddressPickerProvider>
                    </AddressResolutionProvider>
                </GukModulesProvider>,
            );

        const optionTexts = () => screen.getAllByRole('option').map((option) => option.textContent);
        // The full address shown in the picked row, not the text of the field (jsdom gives a textarea its value as text).
        const pickedRowText = { ignore: 'textarea' };
        const short = (address: string) => `${address.slice(0, 6)}…${address.slice(-4)}`;

        it('focuses a plain field on a click on its label, as any field', async () => {
            const user = userEvent.setup();
            render(createTestComponent({ label: 'Recipient', helpText: 'Who receives it' }));
            await user.click(screen.getByText('Who receives it'));
            expect(screen.getByRole('textbox')).toHaveFocus();
        });

        it('is a plain input without a provider', async () => {
            const user = userEvent.setup();
            render(createTestComponent());
            await user.click(screen.getByRole('textbox'));
            expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
            expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
        });

        it('opens the groups on focus, each row with its name and its short address', async () => {
            const user = userEvent.setup();
            renderField();
            const field = screen.getByRole('combobox');
            await user.click(field);

            expect(field).toHaveAttribute('aria-expanded', 'true');
            const list = screen.getByRole('listbox');
            expect(field).toHaveAttribute('aria-controls', list.id);
            expect(within(list).getByRole('group', { name: 'Meridian' })).toHaveTextContent('Current workspace');
            expect(within(list).getByRole('group', { name: 'Lumen Labs' })).toBeInTheDocument();
            expect(optionTexts()).toEqual([
                expect.stringContaining(`Kofi${short(kofi)}`),
                expect.stringContaining(`Treasury ops${short(treasury)}`),
                expect.stringContaining(`Audit desk${short(audit)}`),
            ]);
        });

        it('neither focuses the field nor opens the list on a click on its label', async () => {
            const user = userEvent.setup();
            renderField({ label: 'Recipient', helpText: 'Who receives it' });

            await user.click(screen.getByText('Who receives it'));
            const field = screen.getByRole('combobox', { name: /Recipient/ });
            expect(field).not.toHaveFocus();
            expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
        });

        it('stays open and focused on a press inside the list that is not a row, such as a group header', async () => {
            const user = userEvent.setup();
            renderField();
            const field = screen.getByRole('combobox');
            await user.click(field);

            await user.click(screen.getByText('Lumen Labs'));
            expect(field).toHaveFocus();
            expect(screen.getByRole('listbox')).toBeInTheDocument();
        });

        it('filters by name, and by address from three hex characters', async () => {
            const user = userEvent.setup();
            renderField();
            const field = screen.getByRole('combobox');

            await user.type(field, 'treas');
            expect(optionTexts()).toEqual([expect.stringContaining('Treasury ops')]);

            await user.clear(field);
            await user.type(field, '8ac8');
            expect(optionTexts()).toEqual([expect.stringContaining('Audit desk')]);
        });

        it('moves with the arrow keys and picks with Enter, through onChange only', async () => {
            const user = userEvent.setup();
            const onChange = jest.fn();
            const onAccept = jest.fn();
            renderField({ onChange, onAccept });
            const field = screen.getByRole('combobox');
            await user.click(field);
            onAccept.mockClear();

            const [first, second] = screen.getAllByRole('option');
            // Nothing is active until the person moves: Enter alone picks nothing.
            expect(field).not.toHaveAttribute('aria-activedescendant');
            await user.keyboard('{Enter}');
            expect(onChange).not.toHaveBeenCalled();

            await user.keyboard('{ArrowDown}');
            expect(field).toHaveAttribute('aria-activedescendant', first?.id);
            await user.keyboard('{ArrowDown}');
            expect(field).toHaveAttribute('aria-activedescendant', second?.id);
            expect(second).toHaveAttribute('aria-selected', 'true');
            await user.keyboard('{ArrowUp}{ArrowDown}{Enter}');

            expect(onChange).toHaveBeenLastCalledWith(treasury);
            expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
            expect(field).not.toHaveFocus();
        });

        it('closes with Escape', async () => {
            const user = userEvent.setup();
            renderField();
            await user.click(screen.getByRole('combobox'));
            await user.keyboard('{Escape}');
            expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
        });

        it('shows no error while the list is open', async () => {
            const user = userEvent.setup();
            renderField({ alert: { message: 'Recipient is invalid', variant: 'critical' } });
            expect(screen.getByText('Recipient is invalid')).toBeInTheDocument();
            await user.click(screen.getByRole('combobox'));
            expect(screen.queryByText('Recipient is invalid')).not.toBeInTheDocument();
        });

        it('offers a typed address no row holds', async () => {
            const user = userEvent.setup();
            const onChange = jest.fn();
            renderField({ onChange });
            await user.type(screen.getByRole('combobox'), unsaved);

            expect(optionTexts()).toEqual([expect.stringContaining(short(unsaved))]);
            await user.click(screen.getByRole('option'));
            expect(onChange).toHaveBeenLastCalledWith(unsaved);
        });

        it('offers "Add address" while typing, active only once the person moves to it, and picks the saved address', async () => {
            const user = userEvent.setup();
            const onChange = jest.fn();
            const onAdd = jest.fn(() => Promise.resolve(unsaved));
            renderField({ onChange }, { ...picker, onAdd });
            const field = screen.getByRole('combobox');
            await user.type(field, 'Nadia');

            expect(optionTexts()).toEqual([expect.stringContaining('Add address')]);
            expect(field).not.toHaveAttribute('aria-activedescendant');
            await user.keyboard('{Enter}');
            expect(onAdd).not.toHaveBeenCalled();

            await user.keyboard('{ArrowDown}{Enter}');
            expect(onAdd).toHaveBeenCalledWith({ name: 'Nadia', chainId: 1 });
            await waitFor(() => expect(onChange).toHaveBeenLastCalledWith(unsaved));
        });

        it('shows a picked address as its name and its full address, with a clear button and no copy or explorer button', async () => {
            const user = userEvent.setup();
            renderField();
            await user.click(screen.getByRole('combobox'));
            await user.click(screen.getAllByRole('option')[1]!);

            expect(screen.getByText('Treasury ops')).toBeInTheDocument();
            expect(screen.getByText(treasury, pickedRowText)).toBeInTheDocument();
            expect(screen.getByRole('combobox')).toHaveValue(treasury);
            expect(screen.getByRole('button', { name: 'Clear' })).toBeInTheDocument();
            expect(screen.queryByRole('link')).not.toBeInTheDocument();
            expect(
                screen.getAllByRole('button').find((button) => within(button).queryByTestId(IconType.COPY)),
            ).toBeUndefined();
        });

        it('clears the text being edited with the same × as the picked state, not a "Clear" text button', async () => {
            const user = userEvent.setup();
            renderField();
            await user.click(screen.getByRole('combobox'));
            await user.type(screen.getByRole('combobox'), 'abc');

            const clear = screen.getByRole('button', { name: 'Clear' });
            expect(within(clear).getByTestId(IconType.CLOSE)).toBeInTheDocument();
            expect(clear).not.toHaveTextContent('Clear');

            await user.click(clear);
            expect(screen.getByRole('combobox')).toHaveValue('');
        });

        it('keeps the "Clear" text button on a plain field', async () => {
            const user = userEvent.setup();
            render(createTestComponent({ value: 'abc' }));
            await user.click(screen.getByRole('textbox'));
            expect(screen.getByRole('button', { name: 'Clear' })).toHaveTextContent('Clear');
        });

        describe('a typed ENS name', () => {
            const ensAddress = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';

            beforeEach(() => {
                useEnsAddressMock.mockImplementation(
                    (params) =>
                        ({
                            data: params?.name === 'vitalik.eth' ? ensAddress : undefined,
                            isFetching: false,
                            queryKey: ['', {}],
                        }) as unknown as UseEnsAddressReturnType,
                );
            });

            it.each([
                ['accepted with Enter', '{Enter}'],
                ['left with Tab', '{Tab}'],
            ])('ends %s in the picked state, as picking its row does', async (_, key) => {
                const user = userEvent.setup();
                const onChange = jest.fn();
                renderField({ onChange });
                await user.click(screen.getByRole('combobox'));
                await user.type(screen.getByRole('combobox'), 'vitalik.eth');
                // The name resolves once the typing settles.
                await waitFor(() => expect(screen.getAllByRole('option')[0]).toHaveTextContent('vitalik.eth'));

                await user.keyboard(key);

                expect(screen.getByRole('combobox')).not.toHaveFocus();
                expect(onChange).toHaveBeenLastCalledWith(ensAddress);
                expect(screen.getByRole('combobox')).toHaveValue(ensAddress);
                expect(screen.getByText(ensAddress, pickedRowText)).toBeInTheDocument();
                expect(screen.queryByRole('button', { name: '0x…' })).not.toBeInTheDocument();
            });
        });

        it('shows a disabled field with an address as a plain disabled input, with nothing to clear it', () => {
            render(
                <GukModulesProvider>
                    <AddressResolutionProvider entries={entries}>
                        <AddressPickerProvider value={picker}>
                            <AddressInput chainId={1} disabled={true} value={treasury} />
                        </AddressPickerProvider>
                    </AddressResolutionProvider>
                </GukModulesProvider>,
            );

            expect(screen.getByRole('combobox')).toBeDisabled();
            expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument();
        });

        it('leaves the picked state for the text and the list when the field takes the focus, as a form error does', async () => {
            const user = userEvent.setup();
            renderField();
            const field = screen.getByRole('combobox');
            await user.click(field);
            await user.click(screen.getAllByRole('option')[1]!);
            // The full address shows only in the picked row.
            expect(screen.getByText(treasury, pickedRowText)).toBeInTheDocument();

            act(() => field.focus());
            expect(screen.queryByText(treasury, pickedRowText)).not.toBeInTheDocument();
            expect(field).toHaveValue(treasury);
            expect(screen.getByRole('listbox')).toBeInTheDocument();
        });

        it('edits a picked address on a click on the address itself', async () => {
            const user = userEvent.setup();
            renderField();
            const field = screen.getByRole('combobox');
            await user.click(field);
            await user.click(screen.getAllByRole('option')[1]!);

            await user.click(screen.getByText(treasury, pickedRowText));
            expect(field).toHaveFocus();
            expect(screen.getByRole('listbox')).toBeInTheDocument();
        });

        it('clears a picked address with its clear button, and edits it on a click beside the address', async () => {
            const user = userEvent.setup();
            const onChange = jest.fn();
            renderField({ onChange });
            const field = screen.getByRole('combobox');
            await user.click(field);
            await user.click(screen.getAllByRole('option')[1]!);

            await user.click(screen.getByText('Treasury ops'));
            expect(field).toHaveFocus();

            await user.click(document.body);
            await user.click(screen.getByRole('button', { name: 'Clear' }));
            expect(onChange).toHaveBeenLastCalledWith(undefined);
        });

        it('picks a row in checksum format, and nothing for a row that is no address', async () => {
            const user = userEvent.setup();
            const onChange = jest.fn();
            const onRecord = jest.fn();
            renderField(
                { onChange },
                {
                    groups: [
                        {
                            id: 'own',
                            label: 'Meridian',
                            rows: [
                                { address: treasury.toLowerCase(), chainId: 1 },
                                { address: 'not-an-address', chainId: 1 },
                            ],
                        },
                    ],
                    recent: { rows: [], onRecord, onRemove: jest.fn() },
                },
            );
            await user.click(screen.getByRole('combobox'));
            const [lowercase, invalid] = screen.getAllByRole('option');

            await user.click(invalid!);
            expect(onChange).not.toHaveBeenCalled();
            expect(onRecord).not.toHaveBeenCalled();

            await user.click(lowercase!);
            expect(onChange).toHaveBeenLastCalledWith(treasury);
            expect(onRecord).toHaveBeenCalledWith({ address: treasury, chainId: 1 });
        });

        it('gives "Add address" the pasted address when it is valid, and nothing for a piece of one', async () => {
            const user = userEvent.setup();
            const onAdd = jest.fn(() => Promise.resolve(undefined));
            renderField(undefined, { ...picker, onAdd });
            const field = screen.getByRole('combobox');

            await user.click(field);
            await user.paste(unsaved);
            await user.click(screen.getByRole('option', { name: /Add address/ }));
            expect(onAdd).toHaveBeenLastCalledWith({ address: unsaved, chainId: 1 });

            await user.click(field);
            await user.clear(field);
            await user.paste(unsaved.slice(0, -2));
            await user.click(screen.getByRole('option', { name: /Add address/ }));
            expect(onAdd).toHaveBeenLastCalledWith({ chainId: 1 });
        });

        it('keeps a typed word made of hex letters as the name to add', async () => {
            const user = userEvent.setup();
            const onAdd = jest.fn(() => Promise.resolve(undefined));
            renderField(undefined, { ...picker, onAdd });
            await user.type(screen.getByRole('combobox'), 'face');
            await user.keyboard('{ArrowDown}{Enter}');
            expect(onAdd).toHaveBeenCalledWith({ name: 'face', chainId: 1 });
        });

        it('picks nothing with Enter while a character is being composed', async () => {
            const user = userEvent.setup();
            const onChange = jest.fn();
            renderField({ onChange });
            const field = screen.getByRole('combobox');
            await user.click(field);
            onChange.mockClear();

            fireEvent.keyDown(field, { key: 'Enter', isComposing: true });
            expect(onChange).not.toHaveBeenCalled();
            expect(screen.getByRole('listbox')).toBeInTheDocument();
        });

        it('works inside a dialog: a click on a row and Escape close the list only', async () => {
            const user = userEvent.setup();
            const onChange = jest.fn();
            const onOpenChange = jest.fn();
            render(
                <GukModulesProvider>
                    <AddressResolutionProvider entries={entries}>
                        <AddressPickerProvider value={picker}>
                            <Dialog.Root onOpenChange={onOpenChange} open={true}>
                                <Dialog.Content>
                                    <Field onChange={onChange} />
                                </Dialog.Content>
                            </Dialog.Root>
                        </AddressPickerProvider>
                    </AddressResolutionProvider>
                </GukModulesProvider>,
            );
            const field = screen.getByRole('combobox');

            await user.click(field);
            expect(within(screen.getByRole('dialog')).getByRole('listbox')).toBeInTheDocument();
            await user.click(screen.getAllByRole('option')[1]!);
            expect(onChange).toHaveBeenLastCalledWith(treasury);
            expect(onOpenChange).not.toHaveBeenCalled();

            await user.click(field);
            await user.keyboard('{Escape}');
            expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
            expect(onOpenChange).not.toHaveBeenCalled();

            await user.keyboard('{Escape}');
            expect(onOpenChange).toHaveBeenCalledWith(false);
        });

        it("shows another workspace's name only when it is not the same as one of yours", async () => {
            const user = userEvent.setup();
            const lookAlike = new Map(entries);
            lookAlike.set(addressEntryKey(unsaved, 1), [
                { label: 'Treasury ops', source: 'other-workspace', sourceLabel: 'Lumen' },
            ]);
            render(
                <GukModulesProvider>
                    <AddressResolutionProvider entries={lookAlike}>
                        <AddressPickerProvider
                            value={{
                                groups: [
                                    ...picker.groups,
                                    { id: 'evil', label: 'Lumen', rows: [{ address: unsaved, chainId: 1 }] },
                                ],
                            }}
                        >
                            <Field />
                        </AddressPickerProvider>
                    </AddressResolutionProvider>
                </GukModulesProvider>,
            );
            await user.type(screen.getByRole('combobox'), 'Treasury');

            // Your "Treasury ops" shows by name; the other workspace's row for another address shows its address alone.
            expect(optionTexts()).toEqual([expect.stringContaining(`Treasury ops${short(treasury)}`)]);
            await user.clear(screen.getByRole('combobox'));
            await user.type(screen.getByRole('combobox'), unsaved.slice(2, 8));
            expect(optionTexts()).toEqual([expect.not.stringContaining('Treasury ops')]);
        });

        it('offers no list without a network, rather than the names of another one', async () => {
            const user = userEvent.setup();
            render(
                <GukModulesProvider>
                    <AddressPickerProvider value={picker}>
                        <AddressInput />
                    </AddressPickerProvider>
                </GukModulesProvider>,
            );
            await user.click(screen.getByRole('textbox'));
            expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
        });

        it("takes the page's network when the field gives none", async () => {
            const user = userEvent.setup();
            render(
                <GukModulesProvider>
                    <AddressNetworkProvider chainId={1}>
                        <AddressPickerProvider value={picker}>
                            <AddressInput />
                        </AddressPickerProvider>
                    </AddressNetworkProvider>
                </GukModulesProvider>,
            );
            await user.click(screen.getByRole('combobox'));
            expect(screen.getAllByRole('option')).toHaveLength(3);
        });

        it('shows group titles with their hidden characters revealed', async () => {
            const user = userEvent.setup();
            renderField(undefined, {
                groups: [{ id: 'own', label: 'Mer\u200bidian', rows: [{ address: kofi, chainId: 1 }] }],
            });
            await user.click(screen.getByRole('combobox'));
            expect(screen.getByRole('group')).not.toHaveAccessibleName('Mer\u200bidian');
            expect(screen.getByRole('group').textContent).not.toContain('\u200b');
        });

        describe('recent addresses', () => {
            const recentPicker = (rows = [{ address: unsaved, chainId: 1 }]) => ({
                ...picker,
                recent: { rows, onRecord: jest.fn(), onRemove: jest.fn() },
            });

            it("lists the recent addresses of the field's network first", async () => {
                const user = userEvent.setup();
                const value = recentPicker([
                    { address: unsaved, chainId: 1 },
                    { address: audit, chainId: 137 },
                ]);
                renderField(undefined, value);
                await user.click(screen.getByRole('combobox'));

                const [first] = screen.getAllByRole('group');
                expect(first).toHaveAccessibleName('Recent');
                expect(within(first!).getAllByRole('option')).toHaveLength(1);
                expect(first).toHaveTextContent(short(unsaved));
            });

            it('opens nothing with no groups and no recent address', async () => {
                const user = userEvent.setup();
                renderField(undefined, { groups: [], recent: { rows: [], onRecord: jest.fn(), onRemove: jest.fn() } });
                await user.click(screen.getByRole('combobox'));
                expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
            });

            it('says so when the address book is empty', async () => {
                const user = userEvent.setup();
                renderField(undefined, { groups: [{ id: 'own', label: 'Meridian', rows: [] }] });
                await user.click(screen.getByRole('combobox'));
                expect(screen.getByRole('listbox')).toHaveTextContent('No addresses yet.');
            });

            it('lists no recent group when there is none', async () => {
                const user = userEvent.setup();
                renderField(undefined, recentPicker([]));
                await user.click(screen.getByRole('combobox'));
                expect(screen.queryByRole('group', { name: 'Recent' })).not.toBeInTheDocument();
            });

            it('removes a recent address with the × of its row, active or not, without picking it', async () => {
                const user = userEvent.setup();
                const onChange = jest.fn();
                const value = recentPicker([
                    { address: unsaved, chainId: 1 },
                    { address: audit, chainId: 1 },
                ]);
                renderField({ onChange }, value);
                await user.click(screen.getByRole('combobox'));
                onChange.mockClear();

                const removeButtons = screen.getAllByRole('button', { name: 'Remove from recent' });
                expect(removeButtons).toHaveLength(2);
                await user.click(removeButtons[1]!);
                expect(value.recent.onRemove).toHaveBeenCalledWith({ address: audit, chainId: 1 });
                expect(onChange).not.toHaveBeenCalled();
            });

            it('lets Delete edit the text while no row is active', async () => {
                const user = userEvent.setup();
                const value = recentPicker();
                renderField(undefined, value);
                const field = screen.getByRole('combobox');
                await user.type(field, '0x697D');
                expect(screen.getByRole('group', { name: 'Recent' })).toBeInTheDocument();
                await user.keyboard('{ArrowLeft}{ArrowLeft}{Delete}');

                expect(field).toHaveValue('0x69D');
                expect(value.recent.onRemove).not.toHaveBeenCalled();
            });

            it('removes the active recent address with Delete', async () => {
                const user = userEvent.setup();
                const value = recentPicker();
                renderField(undefined, value);
                await user.click(screen.getByRole('combobox'));
                await user.keyboard('{ArrowDown}{Delete}');
                expect(value.recent.onRemove).toHaveBeenCalledWith({ address: unsaved, chainId: 1 });
            });

            it('records a picked address', async () => {
                const user = userEvent.setup();
                const value = recentPicker([]);
                renderField(undefined, value);
                await user.click(screen.getByRole('combobox'));
                await user.click(screen.getAllByRole('option')[1]!);
                expect(value.recent.onRecord).toHaveBeenCalledWith({ address: treasury, chainId: 1 });
            });

            it('records a valid address the field is left with, and nothing else', async () => {
                const user = userEvent.setup();
                const value = recentPicker([]);
                renderField(undefined, value);
                const field = screen.getByRole('combobox');

                await user.type(field, 'not an address');
                await user.tab();
                expect(value.recent.onRecord).not.toHaveBeenCalled();

                await user.clear(field);
                await user.type(field, unsaved);
                await waitFor(() => expect(field).toHaveAttribute('aria-expanded', 'true'));
                await new Promise((resolve) => setTimeout(resolve, 400));
                await user.tab();
                expect(value.recent.onRecord).toHaveBeenCalledWith({ address: unsaved, chainId: 1 });
            });

            it('records nothing for a value the field was given, on a bare focus and blur', async () => {
                const user = userEvent.setup();
                const value = recentPicker([]);
                render(
                    <GukModulesProvider>
                        <AddressPickerProvider value={value}>
                            <AddressInput chainId={1} value={unsaved} />
                        </AddressPickerProvider>
                    </GukModulesProvider>,
                );
                await new Promise((resolve) => setTimeout(resolve, 400));
                await user.click(screen.getByRole('combobox'));
                await user.tab();
                expect(value.recent.onRecord).not.toHaveBeenCalled();
            });

            it('is a plain input that records nothing with hidePicker', async () => {
                const user = userEvent.setup();
                const value = recentPicker();
                renderField({ hidePicker: true }, value);
                const field = screen.getByRole('textbox');
                await user.type(field, treasury);
                await new Promise((resolve) => setTimeout(resolve, 400));
                await user.tab();

                expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
                expect(value.recent.onRecord).not.toHaveBeenCalled();
            });
        });
    });
});
