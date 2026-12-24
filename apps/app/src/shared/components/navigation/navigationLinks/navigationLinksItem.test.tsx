import { IconType } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import * as NextNavigation from 'next/navigation';
import {
    type INavigationLinksItemProps,
    NavigationLinksItem,
} from './navigationLinksItem';

describe('<NavigationLinksItem /> component', () => {
    const usePathnameSpy = jest.spyOn(NextNavigation, 'usePathname');

    beforeEach(() => {
        usePathnameSpy.mockReturnValue('');
    });

    afterEach(() => {
        usePathnameSpy.mockReset();
    });

    const createTestComponent = (
        props?: Partial<INavigationLinksItemProps>,
    ) => {
        const completeProps: INavigationLinksItemProps = {
            icon: IconType.APP_ASSETS,
            variant: 'row',
            ...props,
        };

        return <NavigationLinksItem {...completeProps} />;
    };

    it('renders a link with the specified label', () => {
        const children = 'link-label';
        const href = '/test';
        render(createTestComponent({ children, href }));
        expect(
            screen.getByRole('link', { name: children }),
        ).toBeInTheDocument();
    });

    it('correctly renders the link as row and active when href matches current pathname', () => {
        const href = '/test';
        const variant = 'column';
        usePathnameSpy.mockReturnValue(href);
        render(createTestComponent({ variant, href }));
        expect(screen.getByRole('link').getAttribute('aria-current')).toEqual(
            'page',
        );
        expect(screen.getByRole('link').className).toContain(
            'bg-surface-selected',
        );
    });

    it('correctly renders the link as active in column variant', () => {
        const href = '/test';
        usePathnameSpy.mockReturnValue(href);
        render(createTestComponent({ variant: 'column', href }));

        const link = screen.getByRole('link');
        expect(link).toHaveAttribute('aria-current', 'page');
        expect(link).toHaveClass(
            'bg-surface-selected text-surface-selected-label',
        );
        expect(link).not.toHaveClass('hover:bg-surface-hover');
    });

    it('gives an inactive column link the hover fill', () => {
        usePathnameSpy.mockReturnValue('/other');
        render(createTestComponent({ variant: 'column', href: '/test' }));

        const link = screen.getByRole('link');
        expect(link).toHaveClass('hover:bg-surface-hover');
        expect(link).not.toHaveClass('bg-surface-selected');
    });

    it('correctly renders the link as active in row variant', () => {
        const href = '/row-test';
        const icon = IconType.APP_DASHBOARD;
        usePathnameSpy.mockReturnValue(href);
        render(createTestComponent({ icon, variant: 'row', href }));

        const linkIcon = screen.getByTestId(icon);
        expect(linkIcon).toHaveClass('icon-surface-selected');

        const link = screen.getByRole('link');
        expect(link).toHaveAttribute('aria-current', 'page');
        expect(link).toHaveClass('text-surface-selected-label');
        expect(link).not.toHaveClass('bg-surface-selected');
    });

    it('renders a link as active when pathname is a subpath of href', () => {
        const href = '/members';
        const pathname = '/members/0x123';
        usePathnameSpy.mockReturnValue(pathname);
        render(createTestComponent({ variant: 'row', href }));

        const link = screen.getByRole('link');
        expect(link).toHaveAttribute('aria-current', 'page');
        expect(link.className).toContain('text-surface-selected-label');
    });

    it('renders a link carrying a query string as active when its path matches the pathname', () => {
        usePathnameSpy.mockReturnValue('/proposals');
        render(
            createTestComponent({
                variant: 'row',
                href: '/proposals?ws=demo&scope=ethereum-mainnet-0x123',
            }),
        );

        expect(screen.getByRole('link')).toHaveAttribute(
            'aria-current',
            'page',
        );
    });

    it('does not render a link carrying a query string as active when its path does not match', () => {
        usePathnameSpy.mockReturnValue('/proposals');
        render(
            createTestComponent({
                variant: 'row',
                href: '/members?scope=proposals',
            }),
        );

        expect(screen.getByRole('link')).not.toHaveAttribute('aria-current');
    });

    it('never renders a link with an empty path as active', () => {
        usePathnameSpy.mockReturnValue('/proposals');
        render(createTestComponent({ variant: 'row', href: '?ws=demo' }));

        expect(screen.getByRole('link')).not.toHaveAttribute('aria-current');
    });
});
