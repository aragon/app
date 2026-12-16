import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import { type IPageViewAllLinkProps, PageViewAllLink } from './pageViewAllLink';

describe('<PageViewAllLink /> component', () => {
    const createTestComponent = (props?: Partial<IPageViewAllLinkProps>) => {
        const completeProps: IPageViewAllLinkProps = {
            href: '/proposals',
            ...props,
        };

        return (
            <GukModulesProvider>
                <PageViewAllLink {...completeProps} />
            </GukModulesProvider>
        );
    };

    it('links to the page of the full list', () => {
        render(createTestComponent({ href: '/assets?scope=abc' }));

        expect(
            screen.getByRole('link', { name: /page\.viewAll/ }),
        ).toHaveAttribute('href', '/assets?scope=abc');
    });
});
