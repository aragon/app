import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { clipboardUtils } from '../../utils';
import { AddressDisplayBoundary } from '../addressOutput';
import { HashOutput, type IHashOutputProps } from './hashOutput';

describe('<HashOutput /> component', () => {
    const hash = '0x0f65cf9878581d13e76ae6c76bfaa408e93d978a568dcf2b4e3d1f6a8fead728';
    const short = '0x0f65cf98…8fead728';

    const createTestComponent = (props?: Partial<IHashOutputProps>) => <HashOutput value={hash} {...props} />;

    it('shows the short form, with a popover titled with it that holds the full value and copies it', async () => {
        const user = userEvent.setup();
        const copy = jest.spyOn(clipboardUtils, 'copy').mockResolvedValue();
        render(createTestComponent());

        await user.hover(screen.getByRole('button', { name: short }));
        const popover = await screen.findByRole('tooltip');
        expect(within(popover).getByText(short)).toBeInTheDocument();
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
        expect(await screen.findByRole('tooltip')).toHaveTextContent(hash);
    });

    it('shows the full value with its copy button where the user signs', async () => {
        const user = userEvent.setup();
        const copy = jest.spyOn(clipboardUtils, 'copy').mockResolvedValue();
        render(<AddressDisplayBoundary>{createTestComponent()}</AddressDisplayBoundary>);

        expect(screen.getByText(hash)).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: 'Copy' }));
        expect(copy).toHaveBeenCalledWith(hash);
        copy.mockRestore();
    });
});
