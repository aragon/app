import { fireEvent, render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { clipboardUtils } from '../../utils';
import {
    AddressNetworkProvider,
    AddressResolutionProvider,
    addressEntryKey,
    type IAddressEntry,
} from '../addressResolution';
import { AddressOutput, type IAddressOutputProps } from './addressOutput';

describe('<AddressOutput /> address resolution', () => {
    const address = '0xd8da6bf26964af9d7eed9e03e53415d37aa96045';
    const checksum = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';

    const own: IAddressEntry = { label: 'Treasury', source: 'workspace' };
    const entriesOf = (entry?: IAddressEntry, chainId = 0) =>
        entry == null ? new Map() : new Map([[addressEntryKey(address, chainId), [entry]]]);

    const setup = (
        props?: Partial<IAddressOutputProps>,
        options?: {
            entry?: IAddressEntry;
            // Network the entry is saved for, all networks by default.
            entryChainId?: number;
            onEdit?: () => void;
            renderAvatar?: (address: string, chainId?: number) => ReactNode;
            buildExplorerUrl?: (address: string, chainId: number) => string | undefined;
            chainId?: number;
            wrap?: (node: ReactNode) => ReactNode;
        },
    ) => {
        const node = <AddressOutput address={address} {...props} />;

        return render(
            <AddressResolutionProvider
                buildExplorerUrl={options?.buildExplorerUrl}
                entries={entriesOf(options?.entry, options?.entryChainId)}
                onEdit={options?.onEdit}
                renderAvatar={options?.renderAvatar}
            >
                <AddressNetworkProvider chainId={options?.chainId}>
                    {options?.wrap ? options.wrap(node) : node}
                </AddressNetworkProvider>
            </AddressResolutionProvider>,
        );
    };

    it('shows the label in bdi instead of the short address, with no button beside it', () => {
        setup(undefined, { entry: own, onEdit: jest.fn() });
        const label = screen.getByText('Treasury');
        expect(label.closest('bdi')).not.toBeNull();
        expect(screen.queryByText('0xd8da…6045')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Copy' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Edit name' })).not.toBeInTheDocument();
    });

    it('popover shows the full address and the source of the name, with no labels', async () => {
        const user = userEvent.setup();
        setup(undefined, { entry: own });
        await user.hover(screen.getByRole('button', { name: 'Treasury, show address' }));
        const popover = await screen.findByRole('tooltip');
        expect(popover).toHaveTextContent(checksum);
        // The source, without a label; a name saved for all networks says nothing about networks.
        expect(within(popover).getByText('Your workspace')).toBeInTheDocument();
        expect(within(popover).queryByText(/Name from|Saved for|All networks/)).not.toBeInTheDocument();
        // A divider separates the names from the address.
        expect(within(popover).getByRole('separator')).toBeInTheDocument();
    });

    it('popover lists the other names below the title, best first, each with its scope, and the address last', async () => {
        const user = userEvent.setup();
        const entries = new Map([
            [
                addressEntryKey(address, 0),
                [
                    own,
                    { label: 'Treasury', source: 'other-workspace' as const, sourceLabel: 'Ops' },
                    { label: 'Vault', source: 'other-workspace' as const, sourceLabel: 'Team' },
                    { label: 'My DAO', source: 'dao' as const },
                ],
            ],
        ]);
        render(
            <AddressResolutionProvider entries={entries}>
                <AddressOutput address={address} />
            </AddressResolutionProvider>,
        );
        await user.hover(screen.getByRole('button', { name: 'Treasury, show address' }));
        const popover = await screen.findByRole('tooltip');
        // Another workspace that reads like the title is evidence, listed under it.
        expect(within(popover).getAllByText('Treasury')).toHaveLength(2);
        expect(within(popover).getByText('in Ops')).toBeInTheDocument();
        const text = popover.textContent ?? '';
        expect(text.indexOf('Vault')).toBeLessThan(text.indexOf('My DAO'));
        expect(text.indexOf('My DAO')).toBeLessThan(text.indexOf(checksum));
        expect(within(popover).getByText('in Team')).toBeInTheDocument();
        expect(within(popover).getByText('from OSx metadata')).toBeInTheDocument();
        // The divider sits right under the header: the other names come after it, each name then its source.
        const divider = within(popover).getByRole('separator');
        const vault = within(popover).getByText('Vault');
        expect(divider.compareDocumentPosition(vault) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(
            within(popover)
                .getAllByText(/^Treasury$/)[0]
                .compareDocumentPosition(divider),
        ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
        expect(vault.parentElement).toHaveTextContent(/^Vault in Team$/);
    });

    it('hides rows that read like another row of the same scope, ignoring case, and keeps other workspaces', async () => {
        const user = userEvent.setup();
        const entries = new Map([
            [
                addressEntryKey(address, 0),
                [
                    own,
                    { label: 'TREASURY', source: 'other-workspace' as const, sourceLabel: 'Ops' },
                    { label: 'Vault', source: 'other-workspace' as const, sourceLabel: 'Team' },
                    { label: 'vault', source: 'other-workspace' as const, sourceLabel: 'Team' },
                ],
            ],
        ]);
        render(
            <AddressResolutionProvider entries={entries}>
                <AddressOutput address={address} />
            </AddressResolutionProvider>,
        );
        await user.hover(screen.getByRole('button', { name: 'Treasury, show address' }));
        const popover = await screen.findByRole('tooltip');
        expect(within(popover).getByText('TREASURY')).toBeInTheDocument();
        expect(within(popover).getAllByText(/^vault$/i)).toHaveLength(1);
    });

    it('says "from OSx metadata" under the own name of a DAO, which shows alone inline', async () => {
        const user = userEvent.setup();
        setup(undefined, { entry: { label: 'Lido DAO', source: 'dao' } });
        await user.hover(screen.getByRole('button', { name: 'Lido DAO, show address' }));
        const popover = await screen.findByRole('tooltip');
        expect(within(popover).getByText('from OSx metadata')).toBeInTheDocument();
    });

    it.each([
        ['token', 'from token metadata'],
        ['contract', 'from verified contract'],
        ['ens', 'on ENS'],
        ['osx', 'from OSx metadata'],
        ['gauge', 'from gauge metadata'],
        ['profile', 'from Aragon profile'],
    ] as const)('says where a name the caller gives comes from: %s', async (source, text) => {
        const user = userEvent.setup();
        setup({ name: { label: 'PluginSetupProcessor', source } });
        await user.hover(screen.getByRole('button', { name: 'PluginSetupProcessor, show address' }));
        expect(within(await screen.findByRole('tooltip')).getByText(text)).toBeInTheDocument();
    });

    it('shows no source line under a name the caller gives with no source', async () => {
        const user = userEvent.setup();
        setup({ name: { label: 'Anyone' } });
        await user.hover(screen.getByRole('button', { name: 'Anyone, show address' }));
        const popover = await screen.findByRole('tooltip');
        expect(within(popover).getByText('Anyone')).toBeInTheDocument();
        expect(within(popover).queryByText(/^(from|on|in) /)).not.toBeInTheDocument();
    });

    it('shows a given name inline with no lookup, and lists every resolved name under it in the popover', async () => {
        const user = userEvent.setup();
        const resolve = jest.fn().mockResolvedValue([{ label: 'vitalik.eth', source: 'ens' }]);
        const entries = entriesOf({ label: 'Theirs', source: 'other-workspace', sourceLabel: 'Ops' });
        render(
            <AddressResolutionProvider entries={entries} resolve={resolve}>
                <AddressOutput address={address} name={{ label: 'Main DAO' }} />
            </AddressResolutionProvider>,
        );
        expect(screen.queryByText('Theirs')).not.toBeInTheDocument();
        expect(resolve).not.toHaveBeenCalled();
        await user.hover(screen.getByText('Main DAO'));
        const popover = await screen.findByRole('tooltip');
        expect(within(popover).getByText('Theirs')).toBeInTheDocument();
        expect(await within(popover).findByText('vitalik.eth')).toBeInTheDocument();
        const text = popover.textContent ?? '';
        expect(text.indexOf('Main DAO')).toBeLessThan(text.indexOf('Theirs'));
    });

    describe('a given name equal to one of yours', () => {
        const other = '0x1111111111111111111111111111111111111111';
        const renderGiven = (savedFor: string, name: string) =>
            render(
                <AddressResolutionProvider
                    entries={
                        new Map([[addressEntryKey(savedFor, 0), [{ label: 'Treasury', source: 'workspace' as const }]]])
                    }
                >
                    <AddressOutput address={address} name={name == null ? undefined : { label: name }} />
                </AddressResolutionProvider>,
            );

        it('warns inline and in the popover when yours is for another address, ignoring case', async () => {
            const user = userEvent.setup();
            renderGiven(other, 'TREASURY');
            expect(
                screen.getByRole('img', { name: /You saved this name for a different address/ }),
            ).toBeInTheDocument();
            const trigger = screen.getByRole('button', { name: /^TREASURY, Warning: You saved this name/ });
            await user.hover(trigger);
            const popover = await screen.findByRole('tooltip');
            const warning = within(popover).getByText(/You saved this name for a different address/);
            // It is about the title, so it stays in the header, above the divider.
            expect(warning.compareDocumentPosition(within(popover).getByRole('separator'))).toBe(
                Node.DOCUMENT_POSITION_FOLLOWING,
            );
        });

        it('does not warn when yours is for this address', () => {
            renderGiven(address, 'Treasury');
            expect(screen.queryByRole('img', { name: /You saved this name/ })).not.toBeInTheDocument();
        });

        it('warns once you save the name for another address', () => {
            const tree = (entries: Map<string, IAddressEntry[]>) => (
                <AddressResolutionProvider entries={entries}>
                    <AddressOutput address={address} name={{ label: 'Treasury' }} />
                </AddressResolutionProvider>
            );
            const { rerender } = render(tree(new Map()));
            expect(screen.queryByRole('img', { name: /You saved this name/ })).not.toBeInTheDocument();
            rerender(tree(new Map([[addressEntryKey(other, 0), [{ label: 'Treasury', source: 'workspace' }]]])));
            expect(screen.getByRole('img', { name: /You saved this name/ })).toBeInTheDocument();
        });
    });

    it('falls back to the ENS name when the given name fails the checks', async () => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        const resolve = jest.fn().mockResolvedValue([{ label: 'vitalik.eth', source: 'ens' }]);
        render(
            <AddressResolutionProvider resolve={resolve}>
                <AddressOutput address={address} name={{ label: 'Vault 0x1234567' }} />
            </AddressResolutionProvider>,
        );
        expect(await screen.findByText('vitalik.eth')).toBeInTheDocument();
        expect(resolve).toHaveBeenCalledTimes(1);
        warn.mockRestore();
    });

    it('keeps a given name that reads like a name from another workspace as given, and lists that name below', async () => {
        const user = userEvent.setup();
        setup(
            { name: { label: 'Treasury' } },
            { entry: { label: 'treasury', source: 'other-workspace', sourceLabel: 'Ops' } },
        );
        await user.hover(screen.getByRole('button', { name: 'Treasury, show address' }));
        const popover = await screen.findByRole('tooltip');
        expect(within(popover).getByText('Treasury')).toBeInTheDocument();
        expect(within(popover).getByText('treasury')).toBeInTheDocument();
        expect(within(popover).getByText('in Ops')).toBeInTheDocument();
    });

    it('says "from OSx metadata" for a given name the DAO tier knows', async () => {
        const user = userEvent.setup();
        setup({ name: { label: 'Council' } }, { entry: { label: 'Council', source: 'dao' } });
        await user.hover(screen.getByRole('button', { name: 'Council, show address' }));
        expect(within(await screen.findByRole('tooltip')).getByText('from OSx metadata')).toBeInTheDocument();
    });

    it('offers to rename your failing name here, also under a given name', async () => {
        const user = userEvent.setup();
        setup(
            { name: { label: 'Main DAO' } },
            { entry: { label: 'bad\u200Bname', source: 'workspace' }, onEdit: jest.fn() },
        );
        await user.hover(screen.getByRole('button', { name: /show address/ }));
        const popover = await screen.findByRole('tooltip');
        expect(within(popover).getByRole('button', { name: 'Edit name' })).toBeInTheDocument();
    });

    it('names the trigger of a given name like any other', () => {
        setup({ name: { label: 'Main DAO' } });
        expect(screen.getByRole('button', { name: 'Main DAO, show address' })).toBeInTheDocument();
    });

    it('opening the popover asks the resolver for the names behind a known one', async () => {
        const user = userEvent.setup();
        const resolve = jest.fn().mockResolvedValue([{ label: 'vitalik.eth', source: 'ens' }]);
        render(
            <AddressResolutionProvider entries={entriesOf(own)} resolve={resolve}>
                <AddressOutput address={address} />
            </AddressResolutionProvider>,
        );
        expect(resolve).not.toHaveBeenCalled();
        await user.hover(screen.getByRole('button', { name: 'Treasury, show address' }));
        const popover = await screen.findByRole('tooltip');
        expect(await within(popover).findByText('vitalik.eth')).toBeInTheDocument();
        expect(within(popover).getByText('on ENS')).toBeInTheDocument();
        expect(resolve).toHaveBeenCalledTimes(1);
        // The inline name stays the first one.
        expect(screen.getByRole('button', { name: 'Treasury, show address' })).toBeInTheDocument();
    });

    it('popover copies the full address with its icon button, and says it was copied', async () => {
        const user = userEvent.setup();
        const copy = jest.spyOn(clipboardUtils, 'copy').mockResolvedValue();
        setup(undefined, { entry: own });
        await user.hover(screen.getByRole('button', { name: 'Treasury, show address' }));
        await screen.findByRole('tooltip');

        await user.click(screen.getAllByRole('button', { name: 'Copy address' })[0]);

        expect(copy).toHaveBeenCalledWith(checksum);
        expect((await screen.findAllByRole('button', { name: 'Copied' })).length).toBeGreaterThan(0);
        copy.mockRestore();
    });

    it('popover says an ENS name comes from ENS', async () => {
        const user = userEvent.setup();
        setup(undefined, { entry: { label: 'vitalik.eth', source: 'ens' } });
        await user.hover(screen.getByRole('button', { name: 'vitalik.eth, show address' }));

        expect(within(await screen.findByRole('tooltip')).getByText('on ENS')).toBeInTheDocument();
    });

    it('shows a short name inline and its full form in the popover', async () => {
        const user = userEvent.setup();
        setup(undefined, { entry: { label: 'alice', fullLabel: 'alice.aragon.eth', source: 'ens' } });
        await user.hover(screen.getByRole('button', { name: 'alice, show address' }));

        const tooltip = await screen.findByRole('tooltip');
        expect(within(tooltip).getByText('alice.aragon.eth')).toBeInTheDocument();
        expect(within(tooltip).queryByText('alice')).not.toBeInTheDocument();
    });

    it('keeps the short name in the popover when its full form fails the checks', async () => {
        const user = userEvent.setup();
        setup(undefined, { entry: { label: 'alice', fullLabel: 'alice\u202E.aragon.eth', source: 'ens' } });
        await user.hover(screen.getByRole('button', { name: 'alice, show address' }));

        expect(within(await screen.findByRole('tooltip')).getByText('alice')).toBeInTheDocument();
    });

    it('popover of a raw address holds only the address and its copy button', async () => {
        const user = userEvent.setup();
        setup();
        await user.hover(screen.getByRole('button', { name: '0xd8da…6045' }));
        const popover = await screen.findByRole('tooltip');

        // The plain address as one text, with no name and no divider.
        expect(within(popover).getByText(checksum)).toBeInTheDocument();
        expect(within(popover).queryByRole('separator')).not.toBeInTheDocument();
        expect(within(popover).getByRole('button', { name: 'Copy address' })).toBeInTheDocument();
    });

    it('never shows a name saved for another network: the address shows as itself, with no warning', () => {
        render(
            <AddressResolutionProvider entries={entriesOf(own, 137)}>
                <AddressNetworkProvider chainId={1}>
                    <AddressOutput address={address} />
                </AddressNetworkProvider>
            </AddressResolutionProvider>,
        );
        expect(screen.queryByText('Treasury')).not.toBeInTheDocument();
        expect(screen.getByText('0xd8da…6045')).toBeInTheDocument();
        expect(screen.queryByRole('img')).not.toBeInTheDocument();
    });

    it('names your workspace in the source line of the title, and another workspace beside its listed name', async () => {
        const user = userEvent.setup();
        const { unmount } = setup(undefined, { entry: { ...own, sourceLabel: 'Workspace A' } });
        await user.hover(screen.getByRole('button', { name: 'Treasury, show address' }));
        expect(within(await screen.findByRole('tooltip')).getByText('in Workspace A')).toBeInTheDocument();
        unmount();

        setup(undefined, { entry: { label: 'Treasury', source: 'other-workspace', sourceLabel: 'Workspace C' } });
        await user.hover(screen.getByRole('button', { name: '0xd8da…6045' }));
        const popover = await screen.findByRole('tooltip');
        expect(within(popover).getByText('Treasury')).toBeInTheDocument();
        expect(within(popover).getByText('in Workspace C')).toBeInTheDocument();
    });

    it('never shows a name from another workspace inline: the short address, and the next name that can be a title', () => {
        const { unmount } = setup(undefined, {
            entry: { label: 'Treasury', source: 'other-workspace', sourceLabel: 'Workspace C' },
        });
        expect(screen.getByRole('button', { name: '0xd8da…6045' })).toBeInTheDocument();
        expect(screen.queryByText(/Treasury|Workspace C/)).not.toBeInTheDocument();
        unmount();

        render(
            <AddressResolutionProvider
                entries={
                    new Map([
                        [
                            addressEntryKey(address, 0),
                            [
                                { label: 'Treasury', source: 'other-workspace', sourceLabel: 'Workspace C' },
                                { label: 'Lido DAO', source: 'dao' },
                            ] as IAddressEntry[],
                        ],
                    ])
                }
            >
                <AddressOutput address={address} />
            </AddressResolutionProvider>,
        );
        expect(screen.getByRole('button', { name: 'Lido DAO, show address' })).toBeInTheDocument();
    });

    it('names your own workspace in the source line, with its hidden characters visible, or says "Your workspace"', async () => {
        const user = userEvent.setup();
        const { unmount } = setup(undefined, { entry: { ...own, sourceLabel: 'Aragon\u200BWorkspace' } });
        await user.hover(screen.getByRole('button', { name: /Treasury.*show address/ }));
        expect(within(await screen.findByRole('tooltip')).getByText('in Aragon‹U+200B›Workspace')).toBeInTheDocument();
        unmount();

        setup(undefined, { entry: { ...own, sourceLabel: '' } });
        await user.hover(screen.getByRole('button', { name: 'Treasury, show address' }));
        expect(within(await screen.findByRole('tooltip')).getByText('Your workspace')).toBeInTheDocument();
    });

    it('says "in" before another workspace named "Your workspace", unlike your own unnamed one', async () => {
        const user = userEvent.setup();
        setup(undefined, { entry: { label: 'T', source: 'other-workspace', sourceLabel: 'Your workspace' } });
        await user.hover(screen.getByRole('button', { name: '0xd8da…6045' }));
        expect(within(await screen.findByRole('tooltip')).getByText('in Your workspace')).toBeInTheDocument();
    });

    it('shows a warning icon before an 0x label and the warning in the popover', async () => {
        const user = userEvent.setup();
        setup(undefined, { entry: { label: '0xDAO', source: 'workspace' } });
        expect(
            screen.getByRole('img', { name: 'This name starts with 0x. Check the address below.' }),
        ).toBeInTheDocument();
        await user.hover(
            screen.getByRole('button', {
                name: '0xDAO, Warning: This name starts with 0x. Check the address below., show address',
            }),
        );
        expect(await screen.findByRole('tooltip')).toHaveTextContent(
            'This name starts with 0x. Check the address below.',
        );
    });

    it('shows an unsafe name with its warning first, its hidden characters visible, and a rename button', async () => {
        const user = userEvent.setup();
        setup(undefined, { entry: { label: 'Trea\u200Bsury', source: 'workspace' }, onEdit: jest.fn() });
        const warning = 'This name may not be safe. Check the address.';
        const icon = screen.getByRole('img', { name: warning });
        const name = screen.getByText('Trea‹U+200B›sury');
        expect(icon.compareDocumentPosition(name) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        await user.hover(screen.getByRole('button', { name: `Trea‹U+200B›sury, Warning: ${warning}, show address` }));
        const popover = await screen.findByRole('tooltip');
        expect(popover).toHaveTextContent(checksum);
        expect(within(popover).getByText(warning)).toBeInTheDocument();
        expect(within(popover).getByRole('button', { name: 'Edit name' })).toBeInTheDocument();
    });

    it('shows an ENS name that looks like an address with its warning, its domain always whole', () => {
        const ens = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48.eth';
        setup(undefined, { entry: { label: ens, source: 'ens' } });
        expect(
            screen.getByRole('img', { name: 'This name looks like an address. Check the address.' }),
        ).toBeInTheDocument();
        // The start may be cut, never the domain: it sits apart from the part that truncates.
        expect(screen.getByText('.eth')).toBeInTheDocument();
        expect(screen.getByText('0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48')).toBeInTheDocument();
    });

    it('a given name that passes the name checks wins over a resolved name that is not yours', () => {
        setup({ name: { label: 'USDC' } }, { entry: { label: 'vitalik.eth', source: 'ens' } });
        expect(screen.getByText('USDC')).toBeInTheDocument();
        expect(screen.queryByText('vitalik.eth')).not.toBeInTheDocument();
    });

    it('an override label that fails the name checks is ignored for the resolved name', () => {
        setup({ name: { label: 'Vault 0x123456' } }, { entry: own });
        expect(screen.queryByText('Vault 0x123456')).not.toBeInTheDocument();
        expect(screen.getByText('Treasury')).toBeInTheDocument();
    });

    it('an override label that starts with 0x shows with the same warning as a saved name', () => {
        setup({ name: { label: '0xDAO' } });
        expect(screen.getByText('0xDAO')).toBeInTheDocument();
        expect(screen.getByRole('img', { name: /starts with 0x/ })).toBeInTheDocument();
    });

    it('opens the explorer page of the address on its network from its own button, after the copy button', async () => {
        const user = userEvent.setup();
        const buildExplorerUrl = (value: string, chainId: number) =>
            `https://explorer-${chainId}.test/address/${value}`;
        const { unmount } = setup(undefined, { entry: own, buildExplorerUrl, chainId: 8453 });
        await user.hover(screen.getByRole('button', { name: 'Treasury, show address' }));
        let popover = await screen.findByRole('tooltip');
        const link = within(popover).getByRole('link', { name: 'Open in block explorer' });
        expect(link).toHaveAttribute('href', `https://explorer-8453.test/address/${checksum}`);
        expect(link).toHaveAttribute('target', '_blank');
        // A tooltip says where it points.
        expect(link).toHaveAttribute('title', `https://explorer-8453.test/address/${checksum}`);
        // The address itself is plain text, not a link.
        expect(within(popover).getByText(checksum).closest('a')).toBeNull();
        const copyButton = within(popover).getByRole('button', { name: 'Copy address' });
        const address = within(popover).getByText(checksum);
        expect(address.compareDocumentPosition(copyButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(copyButton.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        unmount();

        // With no network known, nothing to link to: no link button.
        setup(undefined, { entry: own, buildExplorerUrl });
        await user.hover(screen.getByRole('button', { name: 'Treasury, show address' }));
        popover = await screen.findByRole('tooltip');
        expect(within(popover).queryByRole('link')).not.toBeInTheDocument();
        expect(within(popover).getByText(checksum)).toBeInTheDocument();
    });

    describe('edit button', () => {
        const openPopover = async (user: ReturnType<typeof userEvent.setup>, trigger: string) => {
            await user.hover(screen.getByRole('button', { name: trigger }));
            return screen.findByRole('tooltip');
        };

        it.each([
            { kind: 'your name', entry: own, trigger: 'Treasury, show address' },
            {
                kind: 'an ENS name',
                entry: { label: 'vitalik.eth', source: 'ens' as const },
                trigger: 'vitalik.eth, show address',
            },
            { kind: 'no name', entry: undefined, trigger: '0xd8da…6045' },
        ])('is the pen, "Edit name", for $kind', async ({ entry, trigger }) => {
            const user = userEvent.setup();
            setup(undefined, { entry, onEdit: jest.fn() });
            const popover = await openPopover(user, trigger);
            const button = within(popover).getByRole('button', { name: 'Edit name' });
            expect(within(button).getByTestId('PEN')).toBeInTheDocument();
        });

        it('sits beside the avatar the app draws, given the address and its network', async () => {
            const user = userEvent.setup();
            const renderAvatar = jest.fn(() => <span data-testid="avatar-mock" />);
            setup(undefined, { entry: own, renderAvatar, chainId: 8453 });
            const popover = await openPopover(user, 'Treasury, show address');
            expect(within(popover).getByTestId('avatar-mock')).toBeInTheDocument();
            expect(renderAvatar).toHaveBeenCalledWith(checksum, 8453);
        });

        it('sits beside a placeholder title on an unnamed address, and calls onEdit with the address and network', async () => {
            const user = userEvent.setup();
            const onEdit = jest.fn();
            setup(undefined, { onEdit, chainId: 8453 });
            // Nothing beside the address itself.
            expect(screen.queryByRole('button', { name: 'Edit name' })).not.toBeInTheDocument();
            const popover = await openPopover(user, '0xd8da…6045');
            // No title repeats the address: the placeholder and the pencil, then the full address.
            expect(within(popover).queryByText('0xd8da…6045')).not.toBeInTheDocument();
            expect(within(popover).getByText('Unnamed address')).toBeInTheDocument();
            expect(within(popover).getByText(checksum)).toBeInTheDocument();
            await user.click(within(popover).getByRole('button', { name: 'Edit name' }));
            expect(onEdit).toHaveBeenCalledWith(checksum, 8453);
        });

        it('mutes the placeholder title, never a name that reads the same', async () => {
            const user = userEvent.setup();
            const { unmount } = setup(undefined, { onEdit: jest.fn() });
            const placeholder = await openPopover(user, '0xd8da…6045');
            expect(within(placeholder).getByText('Unnamed address')).toHaveClass('text-surface-secondary');
            unmount();

            setup(undefined, { entry: { label: 'Unnamed address', source: 'workspace' }, onEdit: jest.fn() });
            const named = await openPopover(user, 'Unnamed address, show address');
            expect(within(named).getByText('Unnamed address')).toHaveClass('text-surface-primary');
        });

        it('is not offered without onEdit, the popover of an unnamed address then opening on its full address', async () => {
            const user = userEvent.setup();
            setup();
            const popover = await openPopover(user, '0xd8da…6045');
            expect(within(popover).queryByText('0xd8da…6045')).not.toBeInTheDocument();
            expect(within(popover).getByText(checksum)).toBeInTheDocument();
            expect(within(popover).queryByRole('button', { name: 'Edit name' })).not.toBeInTheDocument();
            // No names, so no divider above the address.
            expect(within(popover).queryByRole('separator')).not.toBeInTheDocument();
        });

        it('goes away with the popover', async () => {
            const user = userEvent.setup();
            setup({ popover: false }, { onEdit: jest.fn() });
            await user.hover(screen.getByText('0xd8da…6045'));
            expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
            expect(screen.queryByRole('button', { name: 'Edit name' })).not.toBeInTheDocument();
        });

        it('is off while the resolver is loading, and for a value that is not an address', () => {
            const resolve = () => new Promise<IAddressEntry[]>(() => undefined);
            render(
                <AddressResolutionProvider onEdit={jest.fn()} resolve={resolve}>
                    <AddressOutput address={address} />
                    <AddressOutput address="You" />
                </AddressResolutionProvider>,
            );
            expect(screen.queryByRole('button', { name: 'Edit name' })).not.toBeInTheDocument();
        });
    });

    describe('popover title', () => {
        const hover = async (trigger: string | RegExp) => {
            const user = userEvent.setup();
            await user.hover(screen.getByRole('button', { name: trigger }));
            return screen.findByRole('tooltip');
        };

        it('is your own name, with the pencil to rename it', async () => {
            setup(undefined, { entry: own, onEdit: jest.fn() });
            const popover = await hover('Treasury, show address');
            expect(within(popover).getByText('Treasury')).toBeInTheDocument();
            expect(within(popover).getByRole('button', { name: 'Edit name' })).toBeInTheDocument();
        });

        it.each([
            ['another workspace', { label: 'Treasury', source: 'other-workspace', sourceLabel: 'Ops' }],
            ['ENS', { label: 'Treasury', source: 'ens' }],
            ['a DAO', { label: 'Treasury', source: 'dao' }],
        ] as const)('carries the pencil beside a name from %s, to name it in your workspace', async (_, entry) => {
            setup(undefined, { entry, onEdit: jest.fn() });
            const popover = await hover(/Treasury, show address|0xd8da…6045/);
            expect(within(popover).getByRole('button', { name: 'Edit name' })).toBeInTheDocument();
        });

        it('has no pencil for an address the app says cannot be named', async () => {
            render(
                <AddressResolutionProvider canEdit={() => false} onEdit={jest.fn()}>
                    <AddressOutput address={address} />
                </AddressResolutionProvider>,
            );
            const popover = await hover('0xd8da…6045');
            expect(within(popover).queryByRole('button', { name: 'Edit name' })).not.toBeInTheDocument();
        });

        it('offers to name an address whose only name of yours is for another network: that name is not used here', async () => {
            setup(undefined, { entry: own, chainId: 1, entryChainId: 137, onEdit: jest.fn() });
            const popover = await hover('0xd8da…6045');
            expect(within(popover).queryByText('Treasury')).not.toBeInTheDocument();
            expect(within(popover).getByRole('button', { name: 'Edit name' })).toBeInTheDocument();
        });

        it('carries the pencil beside a failing name that is not yours', async () => {
            setup(undefined, { entry: { label: 'bad\u200Bname', source: 'ens' }, onEdit: jest.fn() });
            const popover = await hover(/show address/);
            expect(within(popover).getByRole('button', { name: 'Edit name' })).toBeInTheDocument();
        });

        it('is the given name, with the pencil while the address has no name of yours', async () => {
            setup({ name: { label: 'Main DAO' } }, { onEdit: jest.fn() });
            const popover = await hover('Main DAO, show address');
            expect(within(popover).getByText('Main DAO')).toBeInTheDocument();
            expect(within(popover).getByRole('button', { name: 'Edit name' })).toBeInTheDocument();
        });

        it('carries the pencil beside an unsafe name, to rename it', async () => {
            setup(undefined, { entry: { label: 'Trea\u200Bsury', source: 'workspace' }, onEdit: jest.fn() });
            const popover = await hover(/Trea/);
            expect(within(popover).getByText('Trea‹U+200B›sury')).toBeInTheDocument();
            expect(within(popover).getByRole('button', { name: 'Edit name' })).toBeInTheDocument();
        });
    });

    describe('a value that is not an address', () => {
        const hash = '0x0f65cf9878581d13e76ae6c76bfaa408e93d978a568dcf2b4e3d1f6a8fead728';
        const short = '0x0f65cf98…8fead728';
        let warn: jest.SpyInstance;

        beforeEach(() => {
            warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        });

        afterEach(() => {
            warn.mockRestore();
        });

        it('hands it to HashOutput, never asking the resolver, and tells the developer to use HashOutput', () => {
            const resolve = jest.fn().mockResolvedValue(null);
            render(
                <AddressResolutionProvider onEdit={jest.fn()} resolve={resolve}>
                    <AddressOutput address={hash} />
                </AddressResolutionProvider>,
            );
            expect(screen.getByRole('button', { name: short })).toBeInTheDocument();
            expect(resolve).not.toHaveBeenCalled();
            expect(warn).toHaveBeenCalledWith(expect.stringContaining('HashOutput'));
        });

        it('keeps a passive trigger inside an interactive container', () => {
            setup({ address: hash, hasInteractiveAncestor: true });
            expect(screen.getByText(short)).toBeInTheDocument();
            expect(screen.queryByRole('button')).not.toBeInTheDocument();
        });

        it('shows the short form alone with the popover off', () => {
            setup({ address: hash, popover: false });
            expect(screen.getByText(short)).toBeInTheDocument();
            expect(screen.queryByRole('button')).not.toBeInTheDocument();
        });
    });

    describe('copy', () => {
        it('copies the checksummed address from the popover', async () => {
            const user = userEvent.setup();
            const copy = jest.spyOn(clipboardUtils, 'copy').mockResolvedValue();
            setup(undefined, { entry: own });
            await user.hover(screen.getByRole('button', { name: 'Treasury, show address' }));
            await screen.findByRole('tooltip');
            await user.click(screen.getAllByRole('button', { name: 'Copy address' })[0]);
            expect(copy).toHaveBeenCalledWith(checksum);
            copy.mockRestore();
        });

        it('copying selected label text puts the label and the full address on the clipboard', () => {
            setup(undefined, { entry: own });
            const label = screen.getByText('Treasury');
            const range = document.createRange();
            range.selectNodeContents(label);
            const selection = window.getSelection();
            selection?.removeAllRanges();
            selection?.addRange(range);
            const data = { setData: jest.fn() };
            fireEvent.copy(label, { clipboardData: data });
            expect(data.setData).toHaveBeenCalledWith('text/plain', `Treasury (${checksum})`);
        });
    });

    describe("mode 'address'", () => {
        it('shows the short address inline, never a name, and asks no resolver until the popover opens', () => {
            const resolve = jest.fn();
            render(
                <AddressResolutionProvider entries={entriesOf(own)} onEdit={jest.fn()} resolve={resolve}>
                    <AddressOutput address={address} mode="address" name={{ label: 'Test andr' }} />
                </AddressResolutionProvider>,
            );
            expect(screen.getByText('0xd8da…6045')).toBeInTheDocument();
            expect(screen.queryByText('Treasury')).not.toBeInTheDocument();
            expect(screen.queryByText('Test andr')).not.toBeInTheDocument();
            expect(resolve).not.toHaveBeenCalled();
        });

        it('has the normal popover: the given name as title, the resolved names under it, the address', async () => {
            const user = userEvent.setup();
            setup({ mode: 'address', name: { label: 'Test andr' } }, { entry: own, onEdit: jest.fn() });
            await user.hover(screen.getByRole('button', { name: '0xd8da…6045' }));
            const popover = await screen.findByRole('tooltip');
            expect(within(popover).getByText('Test andr')).toBeInTheDocument();
            expect(within(popover).getByText('Treasury')).toBeInTheDocument();
            expect(popover).toHaveTextContent(checksum);
        });

        it('keeps the short address inline with your name: your name titles the popover, the given name is a row', async () => {
            const user = userEvent.setup();
            setup({ mode: 'address', name: { label: 'Test andr' } }, { entry: own });
            expect(screen.queryByText('Treasury')).not.toBeInTheDocument();
            await user.hover(screen.getByRole('button', { name: '0xd8da…6045' }));
            const popover = await screen.findByRole('tooltip');
            const text = popover.textContent ?? '';
            expect(text.indexOf('Treasury')).toBeLessThan(text.indexOf('Test andr'));
            expect(within(popover).getAllByText('Your workspace')).toHaveLength(1);
        });

        it('drops a name that fails the checks, with a warning for developers, and titles with the resolved name', async () => {
            const user = userEvent.setup();
            const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
            setup({ mode: 'address', name: { label: 'Vault 0x7654321' } }, { entry: own });
            await user.hover(screen.getByRole('button', { name: '0xd8da…6045' }));
            const popover = await screen.findByRole('tooltip');
            expect(within(popover).queryByText(/Vault/)).not.toBeInTheDocument();
            expect(within(popover).getByText('Treasury')).toBeInTheDocument();
            expect(warn).toHaveBeenCalledWith(expect.stringContaining('Vault 0x7654321'));
            warn.mockRestore();
        });

        it('carries the pencil of an unnamed address', async () => {
            const user = userEvent.setup();
            setup({ mode: 'address' }, { onEdit: jest.fn() });
            await user.hover(screen.getByRole('button', { name: '0xd8da…6045' }));
            const popover = await screen.findByRole('tooltip');
            expect(within(popover).queryByText('0xd8da…6045')).not.toBeInTheDocument();
            expect(within(popover).getByRole('button', { name: 'Edit name' })).toBeInTheDocument();
        });
    });

    it('shows your saved name over a given name, and lists the given name in the popover, plainly', async () => {
        const user = userEvent.setup();
        setup({ name: { label: 'PluginSetupProcessor' } }, { entry: own });
        expect(screen.queryByText('PluginSetupProcessor')).not.toBeInTheDocument();
        await user.hover(screen.getByRole('button', { name: 'Treasury, show address' }));
        const popover = await screen.findByRole('tooltip');
        expect(within(popover).getByText('PluginSetupProcessor')).toBeInTheDocument();
        expect(within(popover).getAllByText('Your workspace')).toHaveLength(1);
    });

    it('lets a name of yours saved for another network leave the given name first', () => {
        setup({ name: { label: 'PluginSetupProcessor' } }, { entry: own, entryChainId: 137, chainId: 1 });
        expect(screen.getByText('PluginSetupProcessor')).toBeInTheDocument();
    });
});
