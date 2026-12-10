import { render, screen } from '@testing-library/react';
import * as useApplicationVersion from '@/shared/hooks/useApplicationVersion';
import { analyticsUtils } from '@/shared/utils/analyticsUtils';
import { FooterContent, type IFooterContentProps } from './footerContent';
import { ARAGON_WEBSITE_URL, footerLinks } from './footerLinks';

describe('<FooterContent /> component', () => {
    const useApplicationVersionSpy = jest.spyOn(
        useApplicationVersion,
        'useApplicationVersion',
    );
    const isStoreEnabledSpy = jest.spyOn(analyticsUtils, 'isStoreEnabled');

    const createTestComponent = (props?: Partial<IFooterContentProps>) => {
        const completeProps: IFooterContentProps = { ...props };

        return <FooterContent {...completeProps} />;
    };

    beforeEach(() => {
        jest.useFakeTimers();
    });

    afterEach(() => {
        jest.useRealTimers();
        useApplicationVersionSpy.mockReset();
        isStoreEnabledSpy.mockReset();
    });

    it('renders a footer landmark', () => {
        render(createTestComponent());
        expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    });

    it('links "Powered by" and the Aragon logo to the Aragon website in a new tab', () => {
        render(createTestComponent());
        const poweredBy = screen.getByRole('link', {
            name: /footer.governed/,
        });
        expect(poweredBy).toHaveAttribute('href', ARAGON_WEBSITE_URL);
        expect(poweredBy).toHaveAttribute('target', '_blank');
        expect(
            screen.getByRole('img', { name: 'Aragon logo' }),
        ).toBeInTheDocument();
    });

    it('renders the footer links', () => {
        render(createTestComponent());
        footerLinks.forEach((link) => {
            const linkElement = screen.getByRole<HTMLAnchorElement>('link', {
                name: new RegExp(`footer.link.${link.label}`),
            });
            expect(linkElement.href).toMatch(link.link);
        });
    });

    it('renders the copyright and the application version as text', () => {
        jest.setSystemTime(new Date(2026, 2, 1));
        useApplicationVersionSpy.mockReturnValue('v1.44.0');
        render(createTestComponent());
        expect(
            screen.getByText('app.application.footer.copyright (year=2026)'),
        ).toBeInTheDocument();
        expect(screen.getByText('v1.44.0')).toBeInTheDocument();
    });

    it('renders the analytics notice when the events store is enabled', () => {
        isStoreEnabledSpy.mockReturnValue(true);
        render(createTestComponent());
        expect(screen.getByText(/footer.analyticsNotice/)).toBeInTheDocument();
    });

    it('does not render the analytics notice when the events store is disabled', () => {
        isStoreEnabledSpy.mockReturnValue(false);
        render(createTestComponent());
        expect(
            screen.queryByText(/footer.analyticsNotice/),
        ).not.toBeInTheDocument();
    });
});
