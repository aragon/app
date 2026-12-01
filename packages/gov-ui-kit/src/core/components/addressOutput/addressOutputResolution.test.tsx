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
import { Tag } from '../tag';
import { AddressDisplayBoundary } from './addressDisplayBoundary';
import { AddressOutput, type IAddressOutputProps } from './addressOutput';

describe('<AddressOutput /> address resolution', () => {
    const address = '0xd8da6bf26964af9d7eed9e03e53415d37aa96045';
    const checksum = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';

    const own: IAddressEntry = { label: 'Treasury', source: 'workspace' };
    const entriesOf = (entry?: IAddressEntry, chainId = 0) =>
        entry == null ? new Map() : new Map([[addressEntryKey(address, chainId), entry]]);

    const setup = (
        props?: Partial<IAddressOutputProps>,
        options?: {
            entry?: IAddressEntry;
            onEdit?: () => void;
            chainId?: number;
            wrap?: (node: ReactNode) => ReactNode;
        },
    ) => {
        const node = <AddressOutput address={address} {...props} />;

        return render(
            <AddressResolutionProvider entries={entriesOf(options?.entry)} onEdit={options?.onEdit}>
                <AddressNetworkProvider chainId={options?.chainId}>
                    {options?.wrap ? options.wrap(node) : node}
                </AddressNetworkProvider>
            </AddressResolutionProvider>,
        );
    };

    it('shows the label in bdi instead of the short address, with only the copy control', () => {
        setup(undefined, { entry: own, onEdit: jest.fn() });
        const label = screen.getByText('Treasury');
        expect(label.closest('bdi')).not.toBeNull();
        expect(screen.queryByText('0xd8da…6045')).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Copy' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /Name this address/ })).not.toBeInTheDocument();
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
        expect(within(popover).queryByRole('separator')).not.toBeInTheDocument();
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

        expect(within(await screen.findByRole('tooltip')).getByText('ENS')).toBeInTheDocument();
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

    it('popover shows the network of a bound name', async () => {
        const user = userEvent.setup();
        render(
            <AddressResolutionProvider entries={entriesOf({ ...own, networkLabel: 'Base' }, 8453)}>
                <AddressOutput address={address} chainId={8453} />
            </AddressResolutionProvider>,
        );
        await user.hover(screen.getByRole('button', { name: 'Treasury, show address' }));
        expect(within(await screen.findByRole('tooltip')).getByText('Base')).toBeInTheDocument();
    });

    it('popover marks the network with a chip only when it is not the network of the page', async () => {
        const user = userEvent.setup();
        const renderOn = (pageChainId: number) =>
            render(
                <AddressResolutionProvider entries={entriesOf({ ...own, networkLabel: 'Base' }, 8453)}>
                    <AddressNetworkProvider chainId={pageChainId}>
                        <AddressOutput address={address} chainId={8453} />
                    </AddressNetworkProvider>
                </AddressResolutionProvider>,
            );

        const { unmount } = renderOn(8453);
        await user.hover(screen.getByRole('button', { name: 'Treasury, show address' }));
        let popover = await screen.findByRole('tooltip');
        expect(within(popover).getByText('Base')).toBeInTheDocument();
        expect(within(popover).queryByTestId('address-popover-chip')).not.toBeInTheDocument();
        unmount();

        renderOn(1);
        await user.hover(screen.getByRole('button', { name: 'Treasury, show address' }));
        popover = await screen.findByRole('tooltip');
        expect(within(popover).getByTestId('address-popover-chip')).toHaveTextContent('Base');
    });

    it('popover names the current workspace in plain text and another workspace in a chip', async () => {
        const user = userEvent.setup();
        const { unmount } = setup(undefined, { entry: own });
        await user.hover(screen.getByRole('button', { name: 'Treasury, show address' }));
        let popover = await screen.findByRole('tooltip');
        expect(within(popover).getByText('Your workspace')).toBeInTheDocument();
        expect(within(popover).queryByTestId('address-popover-chip')).not.toBeInTheDocument();
        unmount();

        setup(undefined, { entry: { label: 'Treasury', source: 'other-workspace', sourceLabel: 'Workspace C' } });
        await user.hover(screen.getByRole('button', { name: /Treasury, show address/ }));
        popover = await screen.findByRole('tooltip');
        expect(within(popover).getByTestId('address-popover-chip')).toHaveTextContent('Workspace C');
    });

    it('draws a chip with the workspace name for another workspace, cut at 12 code points', () => {
        setup(undefined, {
            entry: { label: 'Treasury', source: 'other-workspace', sourceLabel: 'A very long workspace name' },
        });
        expect(screen.getByText('A very long …', { exact: false })).toBeInTheDocument();
        expect(screen.getByText('Workspace “A very long workspace name”,', { exact: false })).toBeInTheDocument();
    });

    it('renders a label that looks like a chip as plain text, and keeps the chip apart from the You tag', () => {
        setup(undefined, { entry: { label: 'Workspace C', source: 'workspace' } });
        expect(screen.getByText('Workspace C')).toBeInTheDocument();
        expect(screen.queryByTestId('address-chip')).not.toBeInTheDocument();

        const { container } = render(
            <>
                <Tag label="You" />
                <AddressResolutionProvider
                    entries={entriesOf({ label: 'x', source: 'other-workspace', sourceLabel: 'You' })}
                >
                    <AddressOutput address={address} />
                </AddressResolutionProvider>
            </>,
        );
        const tag = screen.getByText('You', { selector: 'p' }).parentElement;
        const chip = container.querySelector('[data-testid="address-chip"]');
        expect(chip).not.toBeNull();
        expect(chip?.className).not.toEqual(tag?.className);
        expect(chip?.querySelector('svg')).not.toBeNull();
        expect(tag?.querySelector('svg')).toBeNull();
    });

    it('quotes a workspace named "Your workspace" in the source text', async () => {
        const user = userEvent.setup();
        setup(undefined, { entry: { label: 'T', source: 'other-workspace', sourceLabel: 'Your workspace' } });
        await user.hover(screen.getByRole('button', { name: /, T, show address$/ }));
        expect(await screen.findByRole('tooltip')).toHaveTextContent('Workspace “Your workspace”');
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

    it('shows the short address with a warning and a popover when the saved name is dropped', async () => {
        const user = userEvent.setup();
        setup(undefined, { entry: { label: 'Vault 0x123456', source: 'workspace' }, onEdit: jest.fn() });
        expect(screen.getByText('0xd8da…6045')).toBeInTheDocument();
        expect(screen.getByRole('img', { name: /not shown because it is not safe/ })).toBeInTheDocument();
        await user.hover(
            screen.getByRole('button', {
                name: 'The name saved for this address is not shown because it is not safe. 0xd8da…6045',
            }),
        );
        // The popover says why the name is missing; it is fixed where it was saved, not named again here.
        const popover = await screen.findByRole('tooltip');
        expect(popover).toHaveTextContent(checksum);
        expect(within(popover).getByText(/not shown because it is not safe/)).toBeInTheDocument();
        expect(within(popover).queryByText('(Unnamed address)')).not.toBeInTheDocument();
        expect(within(popover).queryByRole('button', { name: 'Name this address' })).not.toBeInTheDocument();
    });

    it('an override label that passes the name checks wins over the resolved name', () => {
        setup({ label: 'USDC' }, { entry: own });
        expect(screen.getByText('USDC')).toBeInTheDocument();
        expect(screen.queryByText('Treasury')).not.toBeInTheDocument();
    });

    it('an override label that fails the name checks is ignored for the resolved name', () => {
        setup({ label: 'Vault 0x123456' }, { entry: own });
        expect(screen.queryByText('Vault 0x123456')).not.toBeInTheDocument();
        expect(screen.getByText('Treasury')).toBeInTheDocument();
    });

    it('an override label that starts with 0x shows with the same warning as a saved name', () => {
        setup({ label: '0xDAO' }, { entry: own });
        expect(screen.getByText('0xDAO')).toBeInTheDocument();
        expect(screen.getByRole('img', { name: /starts with 0x/ })).toBeInTheDocument();
    });

    describe('edit button (inv. 12)', () => {
        const openPopover = async (user: ReturnType<typeof userEvent.setup>, trigger: string) => {
            await user.hover(screen.getByRole('button', { name: trigger }));
            return screen.findByRole('tooltip');
        };

        it('sits in the popover of an unnamed address, and calls onEdit with the address and network', async () => {
            const user = userEvent.setup();
            const onEdit = jest.fn();
            setup(undefined, { onEdit, chainId: 8453 });
            // Nothing beside the address itself.
            expect(screen.queryByRole('button', { name: 'Name this address' })).not.toBeInTheDocument();
            const popover = await openPopover(user, '0xd8da…6045');
            expect(within(popover).getByText('(Unnamed address)')).toBeInTheDocument();
            await user.click(within(popover).getByRole('button', { name: 'Name this address' }));
            expect(onEdit).toHaveBeenCalledWith(checksum, 8453);
        });

        it('shows with copy off, the two being independent', async () => {
            const user = userEvent.setup();
            setup({ copy: false }, { onEdit: jest.fn() });
            expect(screen.queryByRole('button', { name: 'Copy' })).not.toBeInTheDocument();
            const popover = await openPopover(user, '0xd8da…6045');
            expect(within(popover).getByRole('button', { name: 'Name this address' })).toBeInTheDocument();
        });

        it('is not offered for a named address', async () => {
            const user = userEvent.setup();
            setup(undefined, { entry: own, onEdit: jest.fn() });
            const popover = await openPopover(user, 'Treasury, show address');
            expect(within(popover).queryByText('(Unnamed address)')).not.toBeInTheDocument();
            expect(within(popover).queryByRole('button', { name: 'Name this address' })).not.toBeInTheDocument();
        });

        it('is not offered without onEdit, the popover still saying the address has no name', async () => {
            const user = userEvent.setup();
            setup();
            const popover = await openPopover(user, '0xd8da…6045');
            expect(within(popover).getByText('(Unnamed address)')).toBeInTheDocument();
            expect(within(popover).queryByRole('button', { name: 'Name this address' })).not.toBeInTheDocument();
        });

        it('goes away with the popover', async () => {
            const user = userEvent.setup();
            setup({ popover: false }, { onEdit: jest.fn() });
            await user.hover(screen.getByText('0xd8da…6045'));
            expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
            expect(screen.queryByRole('button', { name: 'Name this address' })).not.toBeInTheDocument();
        });

        it('is off while the resolver is loading, and for a value that is not an address', () => {
            const resolve = () => new Promise<null>(() => undefined);
            render(
                <AddressResolutionProvider onEdit={jest.fn()} resolve={resolve}>
                    <AddressOutput address={address} />
                    <AddressOutput address="You" />
                </AddressResolutionProvider>,
            );
            expect(screen.queryByRole('button', { name: /Name this address/ })).not.toBeInTheDocument();
        });
    });

    describe('copy (inv. 10)', () => {
        it('copies the checksummed address from the popover', async () => {
            const user = userEvent.setup();
            const copy = jest.spyOn(clipboardUtils, 'copy').mockResolvedValue();
            setup(undefined, { entry: own });
            await user.hover(screen.getByRole('button', { name: 'Treasury, show address' }));
            await screen.findByRole('tooltip');
            await user.click(screen.getAllByRole('button', { name: 'Copy' }).at(-1) as HTMLElement);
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

    describe('text mode (inv. 16)', () => {
        it('shows the label as plain text with a popover trigger, and no copy or edit button', () => {
            setup({ text: true }, { entry: own, onEdit: jest.fn() });
            expect(screen.getByRole('button', { name: 'Treasury, show address' })).toBeInTheDocument();
            expect(screen.queryByRole('button', { name: 'Copy' })).not.toBeInTheDocument();
            expect(screen.queryByRole('button', { name: /Name this address/ })).not.toBeInTheDocument();
        });

        it('uses the text form for another workspace, with no chip', () => {
            setup(
                { text: true },
                { entry: { label: 'Treasury', source: 'other-workspace', sourceLabel: 'Workspace C' } },
            );
            expect(screen.getByText('Workspace C › Treasury')).toBeInTheDocument();
            expect(screen.queryByTestId('address-chip')).not.toBeInTheDocument();
        });

        it('shows a plain short address with no trigger when there is nothing to show', () => {
            setup({ text: true });
            expect(screen.getByText('0xd8da…6045')).toBeInTheDocument();
            expect(screen.queryByRole('button')).not.toBeInTheDocument();
        });
    });

    describe('<AddressDisplayBoundary /> (inv. 11)', () => {
        const inBoundary = (props?: Partial<IAddressOutputProps>, entry?: IAddressEntry) =>
            setup(props, {
                entry,
                onEdit: jest.fn(),
                wrap: (node) => <AddressDisplayBoundary>{node}</AddressDisplayBoundary>,
            });

        it('shows the label and the full address together, with no popover and no edit button', async () => {
            const user = userEvent.setup();
            inBoundary(undefined, own);
            expect(screen.getByText('Treasury')).toBeInTheDocument();
            expect(screen.getByText(checksum)).toBeInTheDocument();
            expect(screen.queryByRole('button', { name: /show address|Name this address/ })).not.toBeInTheDocument();
            await user.hover(screen.getByText('Treasury'));
            expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
        });

        it('keeps the link on the full address', () => {
            inBoundary({ href: 'https://explorer.test/address', isExternal: true }, own);
            expect(screen.getByText('Treasury')).toBeInTheDocument();
            expect(screen.getByRole('link', { name: new RegExp(checksum) })).toHaveAttribute(
                'href',
                'https://explorer.test/address',
            );
        });

        it('shows "No name saved" without a label and "Name not shown" after an invalid label', () => {
            inBoundary();
            expect(screen.getByText('No name saved')).toBeInTheDocument();
            expect(screen.getByText(checksum)).toBeInTheDocument();
        });

        it('shows "Name not shown" after an invalid label', () => {
            inBoundary(undefined, { label: 'Vault 0x123456', source: 'workspace' });
            expect(screen.getByText('Name not shown')).toBeInTheDocument();
            expect(screen.getByText(checksum)).toBeInTheDocument();
        });

        it('keeps the chip on line 1 and ignores text and copy props', () => {
            inBoundary(
                { text: true, copy: false },
                { label: 'Treasury', source: 'other-workspace', sourceLabel: 'Workspace C' },
            );
            expect(screen.getByTestId('address-chip')).toBeInTheDocument();
            expect(screen.getByText(checksum)).toBeInTheDocument();
            expect(screen.getByRole('button', { name: 'Copy' })).toBeInTheDocument();
        });

        it('shows a value that is not an address as is', () => {
            render(
                <AddressDisplayBoundary>
                    <AddressOutput address="not-an-address" />
                </AddressDisplayBoundary>,
            );
            expect(screen.getByText('not-an-address')).toBeInTheDocument();
            expect(screen.queryByText('No name saved')).not.toBeInTheDocument();
        });
    });
});
