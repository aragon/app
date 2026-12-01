import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { DefinitionList, type IDefinitionListItemProps } from '../../definitionList';
import { IconType } from '../../icon';

describe('<DefinitionList.Item /> component', () => {
    const createTestComponent = (props?: Partial<IDefinitionListItemProps>) => {
        const completeProps: IDefinitionListItemProps = {
            term: 'Default Term',
            ...props,
        };

        return <DefinitionList.Item {...completeProps} />;
    };

    it('renders the specified term', () => {
        const term = 'Custom Term';
        render(createTestComponent({ term }));
        expect(screen.queryByRole('term')).toHaveTextContent(term);
    });

    it('renders the specified definition', () => {
        const children = 'Custom Definition';
        render(createTestComponent({ children }));
        expect(screen.queryByRole('definition')).toHaveTextContent(children);
    });

    it('renders the specified description', () => {
        const description = 'Term Description';
        render(createTestComponent({ description }));
        expect(screen.getByText(description)).toBeInTheDocument();
    });

    it('renders an icon to copy the defined value when copyValue is set', () => {
        render(createTestComponent({ copyValue: 'copy-test' }));
        expect(screen.getByTestId(IconType.COPY)).toBeInTheDocument();
    });

    it('renders a string value as an address output owning the link, with copy in its popover, when the link is an on-chain entity', async () => {
        const address = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';
        render(
            createTestComponent({
                children: address,
                link: { href: 'https://etherscan.io', isExternal: true, isOnchainEntity: true },
            }),
        );

        const link = screen.getByRole('link', { name: '0xd8dA…6045' });
        expect(link).toHaveAttribute('href', 'https://etherscan.io');
        expect(screen.queryByRole('button', { name: 'Copy' })).not.toBeInTheDocument();
        await userEvent.hover(link);
        expect(
            within(await screen.findByRole('tooltip')).getByRole('button', { name: 'Copy address' }),
        ).toBeInTheDocument();
    });

    it('renders the children as label and copies the copyValue when set on an on-chain entity item', async () => {
        const copyValue = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';
        render(
            createTestComponent({
                children: 'vitalik.eth',
                copyValue,
                link: { href: '/executor', isExternal: false, isOnchainEntity: true },
            }),
        );

        const link = screen.getByRole('link', { name: 'vitalik.eth' });
        expect(link).toHaveAttribute('href', '/executor');
        await userEvent.hover(link);
        expect(await screen.findByRole('tooltip')).toHaveTextContent(copyValue);
    });
});
