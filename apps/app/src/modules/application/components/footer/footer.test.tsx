import { render, screen } from '@testing-library/react';
import * as useApplicationVersion from '@/shared/hooks/useApplicationVersion';
import { analyticsUtils } from '@/shared/utils/analyticsUtils';
import { Footer, type IFooterProps } from './footer';
import { footerLinks } from './footerLinks';

jest.mock('../../../../shared/components/aragonLogo', () => ({
    AragonLogo: () => <div data-testid="aragon-logo-mock" />,
}));

describe('<Footer /> component', () => {
    const useApplicationVersionSpy = jest.spyOn(
        useApplicationVersion,
        'useApplicationVersion',
    );
    const isStoreEnabledSpy = jest.spyOn(analyticsUtils, 'isStoreEnabled');

    const createTestComponent = (props?: Partial<IFooterProps>) => {
        const completeProps: IFooterProps = { ...props };

        return <Footer {...completeProps} />;
    };

    beforeEach(() => {
        jest.useFakeTimers();
    });

    afterEach(() => {
        jest.useRealTimers();
        useApplicationVersionSpy.mockReset();
        isStoreEnabledSpy.mockReset();
    });

    it('renders the aragon logo', () => {
        render(createTestComponent());
        expect(screen.getByTestId('aragon-logo-mock')).toBeInTheDocument();
    });

    it('renders the application version', () => {
        const version = 'v1.0.0';
        useApplicationVersionSpy.mockReturnValue(version);
        render(createTestComponent());
        expect(screen.getByText(version)).toBeInTheDocument();
    });

    it('renders the footer links', () => {
        render(createTestComponent());
        expect(screen.getAllByRole('link')).toHaveLength(footerLinks.length);
        footerLinks.forEach((link) => {
            const linkName = new RegExp(`footer.link.${link.label}`);
            const linkElement = screen.getByRole<HTMLAnchorElement>('link', {
                name: linkName,
            });
            expect(linkElement).toBeInTheDocument();
            expect(linkElement.href).toMatch(link.link);
        });
    });

    it('renders the copyright info', () => {
        jest.setSystemTime(new Date(2021, 2, 1));
        render(createTestComponent());
        expect(
            screen.getByText(/footer.copyright \(year=2021\)/),
        ).toBeInTheDocument();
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
