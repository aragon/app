import { render, screen } from '@testing-library/react';
import { type IPageHeaderProps, PageHeader } from './pageHeader';

describe('<Page.Header /> component', () => {
    const createTestComponent = (props?: Partial<IPageHeaderProps>) => {
        const completeProps: IPageHeaderProps = { ...props };

        return <PageHeader {...completeProps} />;
    };

    it('renders the title as heading 1', () => {
        const title = 'Page title';
        render(createTestComponent({ title }));
        expect(
            screen.getByRole('heading', { name: title, level: 1 }),
        ).toBeInTheDocument();
    });

    it('renders an address title as the address widget, named by titleName, opening its popover', () => {
        render(
            createTestComponent({
                title: '0xE8fd9Fe445A037ee07fb98FDD4b146d939140De5',
                titleName: { label: 'Treasury DAO', source: 'osx' },
            }),
        );

        const heading = screen.getByRole('heading', { level: 1 });
        expect(heading).toHaveTextContent('Treasury DAO');
        expect(heading.querySelector('[data-address-trigger]')).not.toBeNull();
    });

    it('renders breadcrumbs when provided', () => {
        const breadcrumbs = [{ label: 'daos', link: '/daos' }];
        render(createTestComponent({ breadcrumbs }));
        breadcrumbs.forEach(({ label }) => {
            expect(screen.getByText(label)).toBeInTheDocument();
        });
    });

    it('renders the description property when defined', () => {
        const description = 'page-description';
        render(createTestComponent({ description }));
        expect(screen.getByText(description)).toBeInTheDocument();
    });

    it('renders the children property', () => {
        const children = 'header-children';
        render(createTestComponent({ children }));
        expect(screen.getByText(children)).toBeInTheDocument();
    });

    it('renders the pae stats when defined', () => {
        const stats = [
            { label: 'stat-1', value: 'value-1' },
            { label: 'stat-2', value: 'value-2' },
        ];
        render(createTestComponent({ stats }));
        stats.forEach((stat) => {
            expect(screen.getByText(stat.label)).toBeInTheDocument();
            expect(screen.getByText(stat.value)).toBeInTheDocument();
        });
    });

    it('renders the avatar when defined', () => {
        const avatar = 'test-avatar';
        render(createTestComponent({ avatar }));
        expect(screen.getByText(avatar)).toBeInTheDocument();
    });

    it('keeps the 400px avatar column empty and hidden when reserveAvatarSpace is set without an avatar', () => {
        render(createTestComponent({ reserveAvatarSpace: true }));
        expect(screen.getByRole('banner')).toContainHTML(
            '<div aria-hidden="true" class="invisible hidden w-[400px] shrink-0 lg:block"></div>',
        );
    });

    it('renders no avatar column without an avatar or reserveAvatarSpace', () => {
        render(createTestComponent());
        expect(screen.getByRole('banner').innerHTML).not.toContain('w-[400px]');
    });
});
