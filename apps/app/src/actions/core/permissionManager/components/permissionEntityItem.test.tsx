import {
    AddressDisplayBoundary,
    addressUtils,
    DefinitionList,
} from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import * as smartContractService from '@/modules/governance/api/smartContractService';
import { generateSmartContractAbi } from '@/modules/governance/testUtils';
import { Network } from '@/shared/api/daoService';
import {
    generateReactQueryResultError,
    generateReactQueryResultSuccess,
} from '@/shared/testUtils';
import { AddressBookWrapper } from '@/shared/testUtils/addressBookTestUtils';
import {
    type IPermissionEntityItemProps,
    PermissionEntityItem,
} from './permissionEntityItem';

describe('<PermissionEntityItem /> component', () => {
    const useSmartContractAbiSpy = jest.spyOn(
        smartContractService,
        'useSmartContractAbi',
    );

    beforeEach(() => {
        useSmartContractAbiSpy.mockReturnValue(
            generateReactQueryResultError({ error: new Error() }),
        );
    });

    afterEach(() => {
        useSmartContractAbiSpy.mockReset();
    });

    const address = '0xC8da4C1d9BB59DD32ac39A925933188b7c66c311';

    const createTestComponent = (
        props?: Partial<IPermissionEntityItemProps>,
    ) => {
        const completeProps: IPermissionEntityItemProps = {
            term: 'Who',
            address,
            ...props,
        };

        return (
            <DefinitionList.Container>
                <PermissionEntityItem {...completeProps} />
            </DefinitionList.Container>
        );
    };

    it('renders the term and the truncated address as the link text', () => {
        render(createTestComponent());

        expect(screen.getByText('Who')).toBeInTheDocument();
        expect(
            screen.getByText(addressUtils.truncateAddress(address)),
        ).toBeInTheDocument();
    });

    it('shows the saved name, then the entity name, on one line where the user signs', () => {
        render(
            <AddressBookWrapper names={{ [address]: 'vitalik.eth' }}>
                <AddressDisplayBoundary>
                    {createTestComponent({ label: 'Token Voting' })}
                </AddressDisplayBoundary>
            </AddressBookWrapper>,
        );

        const saved = screen.getByText('vitalik.eth');
        expect(saved.parentElement).toHaveTextContent(
            /vitalik\.eth.*Token Voting/,
        );
    });

    it('shows the entity name in place of the short address outside the signing view', () => {
        render(createTestComponent({ label: 'Token Voting' }));

        expect(screen.getByText('Token Voting')).toBeInTheDocument();
        expect(
            screen.queryByText(addressUtils.truncateAddress(address)),
        ).not.toBeInTheDocument();
    });

    it('shows the entity name once beside an unnamed address where the user signs, with no other name text', () => {
        const { container } = render(
            <AddressBookWrapper names={{}}>
                <AddressDisplayBoundary>
                    {createTestComponent({ term: 'Where', label: 'Test andr' })}
                </AddressDisplayBoundary>
            </AddressBookWrapper>,
        );

        expect(screen.getAllByText('Test andr')).toHaveLength(1);
        expect(container).toHaveTextContent(
            new RegExp(
                `^Where${addressUtils.getChecksum(address)}Also known as: Test andr$`,
            ),
        );
    });

    it('shows a contract name chosen by its deployer as a muted entity name, never as a saved name, where the user signs', () => {
        useSmartContractAbiSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateSmartContractAbi({ name: 'Treasury' }),
            }),
        );
        render(
            <AddressBookWrapper names={{}}>
                <AddressDisplayBoundary>
                    {createTestComponent({ network: Network.ETHEREUM_MAINNET })}
                </AddressDisplayBoundary>
            </AddressBookWrapper>,
        );

        const name = screen.getByText('Treasury');
        expect(name.closest('.text-surface-tertiary')).not.toBeNull();
        expect(name.parentElement).toHaveTextContent(
            /^Also known as: Treasury$/,
        );
    });

    it('omits the help text when the label is only the address again', () => {
        render(
            createTestComponent({
                label: addressUtils.truncateAddress(address),
            }),
        );

        expect(
            screen.getAllByText(addressUtils.truncateAddress(address)),
        ).toHaveLength(1);
    });

    it('falls back to the contract name when no name resolves', () => {
        useSmartContractAbiSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateSmartContractAbi({ name: 'ExecuteSelector' }),
            }),
        );
        render(createTestComponent({ network: Network.ETHEREUM_MAINNET }));

        expect(screen.getByText('ExecuteSelector')).toBeInTheDocument();
    });

    it('only looks up the contract name when no name resolves and the network is known', () => {
        render(
            createTestComponent({
                label: 'Token Voting',
                network: Network.ETHEREUM_MAINNET,
            }),
        );
        expect(useSmartContractAbiSpy).toHaveBeenLastCalledWith(
            expect.anything(),
            expect.objectContaining({ enabled: false }),
        );

        render(createTestComponent());
        expect(useSmartContractAbiSpy).toHaveBeenLastCalledWith(
            expect.anything(),
            expect.objectContaining({ enabled: false }),
        );
    });

    it('links to the explorer when a url is given', () => {
        render(createTestComponent({ href: 'https://explorer.test/address' }));

        expect(screen.getByRole('link')).toHaveAttribute(
            'href',
            'https://explorer.test/address',
        );
    });
});
