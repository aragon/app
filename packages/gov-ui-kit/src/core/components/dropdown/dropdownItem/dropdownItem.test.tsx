import { render, screen } from '@testing-library/react';
import { GukCoreProvider, type IGukCoreContext } from '../../gukCoreProvider';
import { IconType } from '../../icon';
import { DropdownContainer } from '../dropdownContainer/dropdownContainer';
import { DropdownItem, type IDropdownItemProps } from './dropdownItem';

describe('<Dropdown.Item /> component', () => {
    const createTestComponent = (props?: Partial<IDropdownItemProps>, context?: Partial<IGukCoreContext>) => {
        const completeProps = {
            ...props,
        };

        return (
            <GukCoreProvider values={context}>
                <DropdownContainer open={true}>
                    <DropdownItem {...completeProps} />
                </DropdownContainer>
            </GukCoreProvider>
        );
    };

    it('renders a menuitem element', () => {
        render(createTestComponent());
        expect(screen.getByRole('menuitem')).toBeInTheDocument();
    });

    it('keeps the colours of a selected item on hover', () => {
        render(createTestComponent({ selected: true }));
        const item = screen.getByRole('menuitem');
        expect(item).toHaveClass('bg-surface-selected');
        expect(item).not.toHaveClass('hover:bg-surface-hover', 'data-highlighted:bg-surface-hover');
    });

    it('shows keyboard focus on a selected item with a ring, as it has no highlight colour', () => {
        const { rerender } = render(createTestComponent({ selected: true }));
        expect(screen.getByRole('menuitem')).toHaveClass('focus-visible:ring-2', 'ring-inset');
        // Radix focuses the item under the pointer too, so the ring stays off while the pointer is over it.
        expect(screen.getByRole('menuitem')).toHaveClass('hover:focus-visible:ring-0');

        rerender(createTestComponent());
        expect(screen.getByRole('menuitem')).not.toHaveClass('focus-visible:ring-2');
    });

    it('gives an unselected item the hover colours', () => {
        render(createTestComponent());
        expect(screen.getByRole('menuitem')).toHaveClass('hover:bg-surface-hover', 'data-highlighted:bg-surface-hover');
    });

    it('renders the item icon when defined', () => {
        const icon = IconType.BLOCKCHAIN_BLOCKCHAIN;
        render(createTestComponent({ icon }));
        expect(screen.getByTestId(icon)).toBeInTheDocument();
    });

    it('renders a checkmark icon when the selected property is set to true', () => {
        const selected = true;
        render(createTestComponent({ selected }));
        expect(screen.getByTestId(IconType.CHECKMARK)).toBeInTheDocument();
    });

    it('renders the default checkmark of a selected item in the accent colour', () => {
        render(createTestComponent({ selected: true }));
        const checkmark = screen.getByTestId(IconType.CHECKMARK);
        expect(checkmark).toHaveClass('icon-accent-selected');
        expect(checkmark).not.toHaveClass('icon-surface-default');
    });

    it('keeps the default colour of a custom icon on a selected item', () => {
        const icon = IconType.BLOCKCHAIN_BLOCKCHAIN;
        render(createTestComponent({ icon, selected: true }));
        const customIcon = screen.getByTestId(icon);
        expect(customIcon).toHaveClass('icon-surface-default');
        expect(customIcon).not.toHaveClass('icon-accent-selected');
    });

    it('keeps the default colour of the checkmark on an unselected item', () => {
        render(createTestComponent({ icon: IconType.CHECKMARK }));
        const checkmark = screen.getByTestId(IconType.CHECKMARK);
        expect(checkmark).toHaveClass('icon-surface-default');
        expect(checkmark).not.toHaveClass('icon-accent-selected');
    });

    it('renders the menuitem as link when the href property is set', () => {
        const href = 'https://test.com/';
        render(createTestComponent({ href }));
        const link = screen.getByRole<HTMLAnchorElement>('menuitem');
        expect(link).toBeInTheDocument();
        expect(link.href).toEqual(href);
    });

    it('renders the link through the link component set on the GukCoreProvider', () => {
        const Link = (props: object) => <a data-link="custom" {...props} />;
        const href = '/test';
        render(createTestComponent({ href }, { Link }));
        const link = screen.getByRole<HTMLAnchorElement>('menuitem');
        expect(link).toHaveAttribute('data-link', 'custom');
        expect(link).toHaveAttribute('href', href);
    });

    it('renders the external link icon only for a link opening in a new tab', () => {
        const { rerender } = render(createTestComponent({ href: '/test' }));
        expect(screen.queryByTestId(IconType.LINK_EXTERNAL)).not.toBeInTheDocument();

        rerender(createTestComponent({ href: 'https://www.test.com', target: '_blank' }));
        expect(screen.getByTestId(IconType.LINK_EXTERNAL)).toBeInTheDocument();
    });

    it('renders the checkmark for a selected link opening in the same tab', () => {
        render(createTestComponent({ href: '/test', selected: true }));
        expect(screen.getByTestId(IconType.CHECKMARK)).toBeInTheDocument();
    });

    it('renders the specified icon when the menu item is a link', () => {
        const icon = IconType.BLOCKCHAIN_BLOCKCHAIN;
        const href = '/test';
        render(createTestComponent({ icon, href }));
        expect(screen.getByTestId(icon)).toBeInTheDocument();
    });

    it('sets defaults rel attribute when link is external', () => {
        const href = 'https://www.test.com';
        const target = '_blank';
        const rel = 'test';
        render(createTestComponent({ href, target, rel }));
        expect(screen.getByRole<HTMLAnchorElement>('menuitem').rel).toEqual('noopener noreferrer test');
    });
});
