import { render, screen } from '@testing-library/react';
import { AragonLogo, type IAragonLogoProps } from './aragonLogo';

describe('<AragonLogo /> component', () => {
    const createTestComponent = (props?: Partial<IAragonLogoProps>) => {
        const completeProps: IAragonLogoProps = { ...props };

        return <AragonLogo data-testid="logo-container" {...completeProps} />;
    };

    it('renders the complete logo by default', () => {
        render(createTestComponent());

        const logoWithText = screen.getByRole('img', { name: 'Aragon logo' });
        expect(logoWithText).toBeInTheDocument();

        const iconLogo = screen.queryByRole('img', {
            name: 'Aragon icon logo',
        });
        expect(iconLogo).not.toBeInTheDocument();
    });

    it('renders the icon only when iconOnly prop is true', () => {
        render(createTestComponent({ iconOnly: true }));

        const iconLogo = screen.getByRole('img', { name: 'Aragon icon logo' });
        expect(iconLogo).toBeInTheDocument();

        const logoWithText = screen.queryByRole('img', { name: 'Aragon logo' });
        expect(logoWithText).not.toBeInTheDocument();
    });

    it('renders both logos when responsiveIconOnly is true', () => {
        render(createTestComponent({ responsiveIconOnly: true }));

        const iconLogo = screen.getByRole('img', { name: 'Aragon icon logo' });
        const logoWithText = screen.getByRole('img', { name: 'Aragon logo' });

        expect(iconLogo).toBeInTheDocument();
        expect(logoWithText).toBeInTheDocument();
    });

    describe('container classes', () => {
        // Labels the container through its own div props, so it can be found by role.
        const groupProps = { role: 'group', 'aria-label': 'Aragon' };
        const getContainer = () =>
            screen.getByRole('group', { name: 'Aragon' });

        it('adds no colour class with the inherit variant', () => {
            render(createTestComponent({ ...groupProps, variant: 'inherit' }));
            expect(getContainer()).toHaveClass('h-8', { exact: true });
        });

        it('renders the xs size 16px tall', () => {
            render(createTestComponent({ ...groupProps, size: 'xs' }));
            expect(getContainer()).toHaveClass('h-4');
        });

        it('renders the text size relative to the font size around it', () => {
            render(createTestComponent({ ...groupProps, size: 'text' }));
            expect(getContainer()).toHaveClass('h-[1.684em]');
        });
    });

    it('applies eagleClassName to the eagle only, not to the wordmark', () => {
        const eagleClassName = 'eagle-colour';
        render(createTestComponent({ eagleClassName }));

        const logo = screen.getByRole('img', { name: 'Aragon logo' });
        // The class appears once in the logo, on the group of the eagle paths.
        expect(logo.outerHTML).toContain(`<g class="${eagleClassName}">`);
        expect(logo.outerHTML.split(eagleClassName)).toHaveLength(2);
    });
});
