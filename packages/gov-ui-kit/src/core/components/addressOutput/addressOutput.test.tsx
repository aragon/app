import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState } from 'react';
import { clipboardUtils } from '../../utils';
import { Button } from '../button';
import { Dialog } from '../dialogs';
import { Tooltip } from '../tooltip';
import { AddressOutput, type IAddressOutputProps } from './addressOutput';
import { InteractiveAncestorContext } from './interactiveAncestorContext';

describe('<AddressOutput /> component', () => {
    const address = '0xd8da6bf26964af9d7eed9e03e53415d37aa96045';
    const checksumAddress = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';

    const createTestComponent = (props?: Partial<IAddressOutputProps>) => {
        const completeProps: IAddressOutputProps = { address, ...props };

        return <AddressOutput {...completeProps} />;
    };

    it('renders the truncated address when no label is provided', () => {
        render(createTestComponent());
        expect(screen.getByText('0xd8da…6045')).toBeInTheDocument();
    });

    it('renders as valid phrasing content inside a paragraph', () => {
        const { container } = render(<p>{createTestComponent()}</p>);
        expect(container.querySelector('p div')).toBeNull();
    });

    it('keeps clicks inside the popover from reaching the clickable container of the address', async () => {
        const user = userEvent.setup();
        const handleRowClick = jest.fn();
        const copy = jest.spyOn(clipboardUtils, 'copy').mockResolvedValue();
        render(
            // biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/useSemanticElements: test-only wrapper simulating a clickable row
            <div onClick={handleRowClick} role="button" tabIndex={0}>
                <InteractiveAncestorContext.Provider value={true}>
                    {createTestComponent()}
                </InteractiveAncestorContext.Provider>
            </div>,
        );

        await user.hover(screen.getByText('0xd8da…6045'));
        const popover = await screen.findByRole('tooltip');
        await user.click(within(popover).getByText(checksumAddress));
        await user.click(within(popover).getByRole('button', { name: 'Copy address' }));

        expect(copy).toHaveBeenCalledWith(checksumAddress);
        expect(handleRowClick).not.toHaveBeenCalled();
        copy.mockRestore();
    });

    it('defaults to a passive trigger inside an interactive ancestor context', () => {
        render(
            <InteractiveAncestorContext.Provider value={true}>
                {createTestComponent()}
            </InteractiveAncestorContext.Provider>,
        );
        expect(screen.queryByRole('button')).not.toBeInTheDocument();
        expect(screen.getByText('0xd8da…6045')).toBeInTheDocument();
    });

    it('renders the given label', () => {
        render(createTestComponent({ name: { label: 'vitalik.eth' } }));
        expect(screen.getByText('vitalik.eth')).toBeInTheDocument();
    });

    it('renders the full checksummed address when showCompleteAddress is set', () => {
        render(createTestComponent({ showCompleteAddress: true }));
        expect(screen.getByText(checksumAddress)).toBeInTheDocument();
    });

    it('opens the popover by default, and copies the checksummed address from it', async () => {
        const user = userEvent.setup();
        const copySpy = jest.spyOn(clipboardUtils, 'copy').mockResolvedValue();
        render(createTestComponent());

        await user.hover(screen.getByRole('button', { name: '0xd8da…6045' }));

        expect(await screen.findByRole('tooltip')).toHaveTextContent(checksumAddress);
        await user.click(screen.getAllByRole('button', { name: 'Copy address' })[0]);
        expect(copySpy).toHaveBeenCalledWith(checksumAddress);
        copySpy.mockRestore();
    });

    it('shows the checksummed address in the popover on hover', async () => {
        const user = userEvent.setup();
        render(createTestComponent({ popover: true }));

        await user.hover(screen.getByRole('button', { name: '0xd8da…6045' }));

        expect(await screen.findByRole('tooltip')).toHaveTextContent(checksumAddress);
    });

    it('shows the checksummed address in the popover on keyboard focus', async () => {
        const user = userEvent.setup();
        render(createTestComponent({ popover: true }));

        await user.tab();

        expect(screen.getByRole('button', { name: '0xd8da…6045' })).toHaveFocus();
        expect(await screen.findByRole('tooltip')).toHaveTextContent(checksumAddress);
    });

    it('shows the same checksummed address in the popover whatever the label is', async () => {
        const user = userEvent.setup();
        render(createTestComponent({ popover: true, name: { label: 'vitalik.eth' } }));

        await user.hover(screen.getByRole('button', { name: 'vitalik.eth, show address' }));

        expect(await screen.findByRole('tooltip')).toHaveTextContent(checksumAddress);
    });

    it('opens the popover on tap and closes it on an outside press', async () => {
        const user = userEvent.setup();
        render(createTestComponent({ popover: true }));

        await user.pointer({ keys: '[TouchA]', target: screen.getByRole('button', { name: '0xd8da…6045' }) });
        expect(await screen.findByRole('tooltip')).toHaveTextContent(checksumAddress);

        await user.pointer({ keys: '[TouchA]', target: document.body });
        expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('renders the label as an external link when href is set and keeps it navigable on tap', async () => {
        const user = userEvent.setup();
        render(createTestComponent({ popover: true, href: 'https://etherscan.io/address/x' }));

        const link = screen.getByRole('link');
        expect(link).toHaveAttribute('href', 'https://etherscan.io/address/x');

        await user.tab();
        expect(link).toHaveFocus();
        expect(await screen.findByRole('tooltip')).toHaveTextContent(checksumAddress);
    });

    it.each([
        { name: 'a plain address', props: {}, trigger: () => screen.getByRole('button', { name: '0xd8da…6045' }) },
        { name: 'a link', props: { href: 'https://etherscan.io/address/x' }, trigger: () => screen.getByRole('link') },
    ])('has no inline copy button on $name, the popover holding the only one', async ({ props, trigger }) => {
        const user = userEvent.setup();
        render(createTestComponent(props));
        expect(screen.queryByRole('button', { name: 'Copy' })).not.toBeInTheDocument();
        await user.hover(trigger());
        expect(await screen.findByRole('button', { name: 'Copy address' })).toBeInTheDocument();
    });

    it('warns the developer once when an override label fails the checks', () => {
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
        render(createTestComponent({ name: { label: 'Vault 0x9876543' } }));
        render(createTestComponent({ name: { label: 'Vault 0x9876543' } }));
        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('Vault 0x9876543'));
        warn.mockRestore();
    });

    it('does not open the popover on tap when href is set', async () => {
        const user = userEvent.setup();
        render(createTestComponent({ popover: true, href: 'https://etherscan.io/address/x' }));

        await user.pointer({ keys: '[TouchA]', target: screen.getByRole('link') });

        expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('still opens the popover on hover after a tap when href is set', async () => {
        const user = userEvent.setup();
        render(createTestComponent({ popover: true, href: 'https://etherscan.io/address/x' }));

        const link = screen.getByRole('link');
        await user.pointer({ keys: '[TouchA]', target: link });
        await user.hover(link);

        expect(await screen.findByRole('tooltip')).toHaveTextContent(checksumAddress);
    });

    it('has no popover and no button with the popover off', () => {
        render(createTestComponent({ popover: false }));
        expect(screen.queryByRole('button')).not.toBeInTheDocument();
        expect(screen.queryByRole('link')).not.toBeInTheDocument();
    });

    it('opens the popover on hover with no interactive control when hasInteractiveAncestor is set', async () => {
        const user = userEvent.setup();
        render(createTestComponent({ hasInteractiveAncestor: true, name: { label: 'vitalik.eth' } }));

        expect(screen.queryByRole('button')).not.toBeInTheDocument();
        await user.hover(screen.getByText('vitalik.eth'));

        expect(await screen.findByRole('tooltip')).toHaveTextContent(checksumAddress);
    });

    const createTestDialog = (props?: Partial<IAddressOutputProps>) =>
        function TestDialog() {
            const [open, setOpen] = useState(false);

            return (
                <>
                    <Button onClick={() => setOpen(true)}>Open</Button>
                    <Dialog.Root onOpenChange={setOpen} open={open}>
                        <Dialog.Header title="Address details" />
                        <Dialog.Content>{createTestComponent(props)}</Dialog.Content>
                    </Dialog.Root>
                </>
            );
        };

    it.each([{ name: 'the popover button', props: {} }])(
        'keeps every tooltip closed when a dialog autofocuses $name',
        async ({ props }) => {
            const user = userEvent.setup();
            const TestDialog = createTestDialog(props);

            render(<TestDialog />);
            await user.click(screen.getByRole('button', { name: 'Open' }));

            expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
        },
    );

    it.each([{ key: '{Enter}' }, { key: ' ' }])(
        'keeps every tooltip closed when the dialog is opened with $key',
        async ({ key }) => {
            const user = userEvent.setup();
            const TestDialog = createTestDialog();

            render(<TestDialog />);

            // Reaching the button by keyboard and pressing it must not make the dialog's own autofocus read as
            // keyboard navigation: an activation key presses the control, it does not move focus.
            await user.tab();
            expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus();
            await user.keyboard(key);

            expect(await screen.findByRole('dialog')).toBeInTheDocument();
            expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
        },
    );

    it('keeps every tooltip closed when the dialog owns the only tooltips on the page', async () => {
        const user = userEvent.setup();
        const TestDialog = createTestDialog();

        // A tooltip elsewhere is focused by keyboard and then unmounts: the keyboard modality must not outlive it,
        // or the pointer interaction that opens the dialog goes unnoticed and the popover opens on autofocus again.
        const elsewhere = render(
            <Tooltip content="elsewhere" triggerAsChild={true}>
                <button type="button">elsewhere</button>
            </Tooltip>,
        );
        await user.tab();
        expect(await screen.findByRole('tooltip')).toHaveTextContent('elsewhere');
        elsewhere.unmount();

        render(<TestDialog />);
        await user.click(screen.getByRole('button', { name: 'Open' }));

        expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });
});
