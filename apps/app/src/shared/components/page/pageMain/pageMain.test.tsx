import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { createPortal } from 'react-dom';
import { type IPageMainProps, PageMain } from './pageMain';
import { usePageMainHeaderSlot } from './pageMainHeaderSlot';

// Renders like the dropdown of `PluginFilterComponent`: into the header slot when there is one, in place otherwise.
const FilterProbe: React.FC = () => {
    const slot = usePageMainHeaderSlot();
    const filter = <span>page-filter</span>;

    if (slot == null) {
        return filter;
    }

    return slot.element == null ? null : createPortal(filter, slot.element);
};

describe('<Page.Main /> component', () => {
    const createTestComponent = (props?: Partial<IPageMainProps>) => {
        const completeProps: IPageMainProps = { ...props };

        return <PageMain {...completeProps} />;
    };

    it('renders the children property', () => {
        const children = 'test-children';
        render(createTestComponent({ children }));
        expect(screen.getByText(children)).toBeInTheDocument();
    });

    it('renders the title when defined', () => {
        const title = 'page title';
        render(createTestComponent({ title }));
        expect(
            screen.getByRole('heading', { name: title }),
        ).toBeInTheDocument();
    });

    it('renders the action when title and action properties are defined', async () => {
        const title = 'test-title';
        const action = { label: 'action', onClick: jest.fn() };
        render(createTestComponent({ title, action }));
        const actionButton = screen.getByRole('button', { name: action.label });
        expect(actionButton).toBeInTheDocument();

        await userEvent.click(actionButton);
        expect(action.onClick).toHaveBeenCalled();
    });

    it('renders the actions property in order, leaving out the hidden ones', async () => {
        const title = 'test-title';
        const actions = [
            { label: 'send', href: '/send', variant: 'secondary' as const },
            { label: 'hidden', onClick: jest.fn(), hidden: true },
            { label: 'receive', onClick: jest.fn() },
        ];
        render(createTestComponent({ title, actions }));

        const send = screen.getByRole('link', { name: 'send' });
        const receive = screen.getByRole('button', { name: 'receive' });
        expect(send.compareDocumentPosition(receive)).toBe(
            Node.DOCUMENT_POSITION_FOLLOWING,
        );
        expect(
            screen.queryByRole('button', { name: 'hidden' }),
        ).not.toBeInTheDocument();

        await userEvent.click(receive);
        expect(actions[2].onClick).toHaveBeenCalled();
    });

    it('does not render the action when hidden property is set to true', () => {
        const action = {
            label: 'hidden-action',
            onClick: jest.fn(),
            hidden: true,
        };
        render(createTestComponent({ action }));
        expect(
            screen.queryByRole('button', { name: action.label }),
        ).not.toBeInTheDocument();
    });

    it('puts a filter of the page in the header beside the actions when the page has a title', () => {
        render(
            createTestComponent({
                title: 'Proposals',
                children: <FilterProbe />,
            }),
        );
        expect(
            screen.getByText('page-filter').closest('header'),
        ).not.toBeNull();
    });

    it('leaves a filter of the page in place when the page has no title', () => {
        render(createTestComponent({ children: <FilterProbe /> }));
        expect(screen.getByText('page-filter').closest('header')).toBeNull();
    });
});
