import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { SigningLayout } from '../../test/utils';
import { clipboardUtils } from '../../utils';
import { HashOutput, type IHashOutputProps } from './hashOutput';

describe('<HashOutput /> component', () => {
    const hash = '0x0f65cf9878581d13e76ae6c76bfaa408e93d978a568dcf2b4e3d1f6a8fead728';
    const short = '0x0f65cf98…8fead728';

    const createTestComponent = (props?: Partial<IHashOutputProps>) => <HashOutput value={hash} {...props} />;

    it('shows the short form, with a popover titled "Value" that holds the full value and copies it', async () => {
        const user = userEvent.setup();
        const copy = jest.spyOn(clipboardUtils, 'copy').mockResolvedValue();
        render(createTestComponent());

        await user.hover(screen.getByRole('button', { name: short }));
        const popover = await screen.findByRole('tooltip');
        // The title does not repeat the short form: the kit cannot tell what kind of value it is.
        // Muted: it says what kind of value it is, it is not a name.
        expect(within(popover).getByText('Value')).toHaveClass('text-surface-secondary');
        expect(within(popover).queryByText(short)).not.toBeInTheDocument();
        expect(popover).toHaveTextContent(hash);

        await user.click(within(popover).getByRole('button', { name: 'Copy' }));
        expect(copy).toHaveBeenCalledWith(hash);
        copy.mockRestore();
    });

    it('links the short form, the popover opening on hover', async () => {
        const user = userEvent.setup();
        const href = `https://etherscan.io/tx/${hash}`;
        render(createTestComponent({ href }));

        const link = screen.getByRole('link');
        expect(link).toHaveAttribute('href', href);
        expect(link).toHaveTextContent(short);
        await user.hover(link);
        const popover = await screen.findByRole('tooltip');
        expect(popover).toHaveTextContent(hash);
        // The link is its own button after the full value, which is plain text.
        expect(within(popover).getByRole('link', { name: 'Open in block explorer' })).toHaveAttribute('href', href);
        expect(within(popover).getByText(hash).closest('a')).toBeNull();
    });

    it.each([
        [
            'a link to its transaction, in any case',
            `https://etherscan.io/tx/${hash.toUpperCase().replace('0X', '0x')}`,
            'Transaction',
        ],
        ['a relative link to its transaction', `/tx/${hash}`, 'Transaction'],
        ['a link that cannot be parsed', 'http://[', 'Value'],
        ['a link to another transaction', `https://etherscan.io/tx/0x${'1'.repeat(64)}`, 'Value'],
        ['any other link', `https://etherscan.io/block/${hash}`, 'Value'],
        ['no link', undefined, 'Value'],
    ])('titles the popover by what the caller links to: %s', async (_, href, title) => {
        const user = userEvent.setup();
        render(createTestComponent({ href }));

        await user.hover(href == null ? screen.getByRole('button', { name: short }) : screen.getByRole('link'));
        expect(within(await screen.findByRole('tooltip')).getByText(title)).toBeInTheDocument();
    });

    it('shows the full value with its copy button where the user signs', async () => {
        const user = userEvent.setup();
        const copy = jest.spyOn(clipboardUtils, 'copy').mockResolvedValue();
        render(<SigningLayout>{createTestComponent()}</SigningLayout>);

        expect(screen.getByText(hash)).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: 'Copy' }));
        expect(copy).toHaveBeenCalledWith(hash);
        copy.mockRestore();
    });
});
