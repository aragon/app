import {
    AddressResolutionProvider,
    addressEntryKey,
    addressUtils,
    DefinitionList,
} from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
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

    it('shows a plugin name the address book knows from its DAO tier, the name alone', () => {
        render(
            <AddressResolutionProvider
                entries={
                    new Map([
                        [
                            addressEntryKey(address, 0),
                            [
                                {
                                    label: 'Council',
                                    source: 'dao' as const,
                                },
                            ],
                        ],
                    ])
                }
            >
                {createTestComponent({
                    label: { label: 'Council', source: 'osx' },
                    network: Network.ETHEREUM_MAINNET,
                })}
            </AddressResolutionProvider>,
        );

        expect(screen.getByText('Council')).toBeInTheDocument();
        expect(useSmartContractAbiSpy).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({ enabled: false }),
        );
    });

    it('shows your saved name inline and the entity name under it in the popover', async () => {
        render(
            <AddressBookWrapper names={{ [address]: 'Treasury' }}>
                {createTestComponent({
                    label: { label: 'Token Voting', source: 'osx' },
                })}
            </AddressBookWrapper>,
        );

        await userEvent.hover(screen.getByText('Treasury'));
        const popover = await screen.findByRole('tooltip');
        expect(popover).toHaveTextContent(/Treasury.*Token Voting/);
    });

    it('shows the entity name in place of the short address outside the signing view', () => {
        render(
            createTestComponent({
                label: { label: 'Token Voting', source: 'osx' },
            }),
        );

        expect(screen.getByText('Token Voting')).toBeInTheDocument();
        expect(
            screen.queryByText(addressUtils.truncateAddress(address)),
        ).not.toBeInTheDocument();
    });

    it('omits the help text when the label is only the address again', () => {
        render(
            createTestComponent({
                label: { label: addressUtils.truncateAddress(address) },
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

    it('leaves out the contract name when the address book names the address', () => {
        useSmartContractAbiSpy.mockReturnValue(
            generateReactQueryResultSuccess({
                data: generateSmartContractAbi({ name: 'DAO' }),
            }),
        );
        render(
            <AddressResolutionProvider
                entries={
                    new Map([
                        [
                            addressEntryKey(address, 0),
                            [{ label: 'Test DAO', source: 'dao' as const }],
                        ],
                    ])
                }
            >
                {createTestComponent({ network: Network.ETHEREUM_MAINNET })}
            </AddressResolutionProvider>,
        );

        expect(screen.getByText('Test DAO')).toBeInTheDocument();
        expect(screen.queryByText('DAO')).not.toBeInTheDocument();
    });

    it('only looks up the contract name when no name resolves and the network is known', () => {
        render(
            createTestComponent({
                label: { label: 'Token Voting', source: 'osx' },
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
