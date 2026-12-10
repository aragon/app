import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { polygon } from 'viem/chains';
import { AddressNetworkProvider, AddressResolutionProvider, addressEntryKey } from '../../../../../core';
import { modulesCopy } from '../../../../assets';
import { GukModulesProvider } from '../../../gukModulesProvider';
import {
    type ISmartContractFunctionDataListItemProps,
    SmartContractFunctionDataListItemStructure,
} from './smartContractFunctionDataListItemStructure';

describe('<SmartContractFunctionDataListItem.Structure /> component', () => {
    const createTestComponent = (props?: Partial<ISmartContractFunctionDataListItemProps>) => {
        const defaultProps: ISmartContractFunctionDataListItemProps = {
            contractAddress: '0x1234567890abcdef1234567890abcdef12345678',
            ...props,
        };

        return (
            <GukModulesProvider>
                <SmartContractFunctionDataListItemStructure {...defaultProps} />
            </GukModulesProvider>
        );
    };

    it('renders the function name when smart contract is verified', () => {
        const functionName = 'mintTokens';
        render(createTestComponent({ functionName }));
        expect(screen.getByText(functionName)).toBeInTheDocument();
    });

    it('warns beside a verified contract name that reads like your saved name for another address', () => {
        const contractAddress = '0x1234567890abcdef1234567890abcdef12345678';
        const yours = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';
        const entries = new Map([[addressEntryKey(yours, 0), [{ label: 'Treasury', source: 'workspace' as const }]]]);
        render(
            <GukModulesProvider>
                <AddressResolutionProvider entries={entries}>
                    <SmartContractFunctionDataListItemStructure
                        contractAddress={contractAddress}
                        contractName="Treasury"
                    />
                </AddressResolutionProvider>
            </GukModulesProvider>,
        );
        expect(screen.getByText('Treasury')).toBeInTheDocument();
        expect(screen.getByRole('img', { name: /You saved this name for a different address/ })).toBeInTheDocument();
    });

    it('does not warn when the contract name is your name for this address', () => {
        const contractAddress = '0x1234567890abcdef1234567890abcdef12345678';
        const entries = new Map([
            [addressEntryKey(contractAddress, 0), [{ label: 'Treasury', source: 'workspace' as const }]],
        ]);
        render(
            <GukModulesProvider>
                <AddressResolutionProvider entries={entries}>
                    <SmartContractFunctionDataListItemStructure
                        contractAddress={contractAddress}
                        contractName="Treasury"
                    />
                </AddressResolutionProvider>
            </GukModulesProvider>,
        );
        expect(screen.queryByRole('img', { name: /You saved this name/ })).not.toBeInTheDocument();
    });

    it('renders the function selector when smart contract is verified', () => {
        const functionSelector = '0xFunSelector';
        render(createTestComponent({ functionSelector }));
        expect(screen.getByText(functionSelector)).toBeInTheDocument();
    });

    it('shows the selector right after the function name, dimmed', () => {
        render(createTestComponent({ functionName: 'grant', functionSelector: '0xd68bad2c' }));
        const selector = screen.getByText('0xd68bad2c');
        expect(selector).toHaveClass('text-surface-tertiary');
        expect(selector.parentElement).toHaveTextContent(/^grant0xd68bad2c$/);
    });

    it('shows the hidden characters of a contract name as codes', () => {
        render(createTestComponent({ contractName: 'Tre\u200Basury' }));
        expect(screen.getByText('Tre‹U+200B›asury')).toBeInTheDocument();
    });

    it('renders a not-verified label for function name and contract name when smart contract is not verified', () => {
        render(createTestComponent());
        expect(
            screen.getByText(modulesCopy.smartContractFunctionDataListItemStructure.notVerified.function),
        ).toBeInTheDocument();
        expect(
            screen.getByText(modulesCopy.smartContractFunctionDataListItemStructure.notVerified.contract),
        ).toBeInTheDocument();
    });

    it('treats an empty contract name as not verified, with no developer warning', () => {
        const warn = jest.spyOn(console, 'warn');
        render(createTestComponent({ contractName: '' }));
        expect(
            screen.getByText(modulesCopy.smartContractFunctionDataListItemStructure.notVerified.contract),
        ).toBeInTheDocument();
        expect(warn).not.toHaveBeenCalled();
        warn.mockRestore();
    });

    it('renders the contract name when smart contract is verified', () => {
        const contractName = 'Uniswap';
        render(createTestComponent({ contractName }));
        expect(screen.getByText(contractName)).toBeInTheDocument();
    });

    it('shows the contract name beside the short address, the resolved name titling its popover', async () => {
        const contractAddress = '0xF26a23f3E7B88e93A16970B74Ae6599d2993690F';
        render(
            <AddressResolutionProvider
                entries={
                    new Map([[addressEntryKey(contractAddress, 0), [{ label: 'Test DAO', source: 'dao' as const }]]])
                }
            >
                {createTestComponent({ contractAddress, contractName: 'DAO' })}
            </AddressResolutionProvider>,
        );
        expect(screen.getByText('DAO')).toBeInTheDocument();
        expect(screen.queryByText('Test DAO')).not.toBeInTheDocument();

        await userEvent.hover(screen.getByRole('link', { name: '0xF26a…690F' }));
        const popover = await screen.findByRole('tooltip');
        expect(within(popover).getByText('Test DAO')).toBeInTheDocument();
    });

    it('shows an unverified contract as such beside its short address', () => {
        const contractAddress = '0xF26a23f3E7B88e93A16970B74Ae6599d2993690F';
        render(createTestComponent({ contractAddress }));
        expect(
            screen.getByText(modulesCopy.smartContractFunctionDataListItemStructure.notVerified.contract),
        ).toBeInTheDocument();
        expect(screen.getByRole('link', { name: '0xF26a…690F' })).toBeInTheDocument();
    });

    it('renders the truncated address of the contract address as link', () => {
        const contractAddress = '0xF26a23f3E7B88e93A16970B74Ae6599d2993690F';
        const chainId = polygon.id;
        render(createTestComponent({ contractAddress, chainId }));
        const link = screen.getByRole<HTMLAnchorElement>('link', { name: '0xF26a…690F' });
        expect(link).toBeInTheDocument();
        expect(link.href).toEqual(`https://polygonscan.com/address/${contractAddress}`);
    });

    it('links on the network of the page when no chain-id is given, as its names resolve there', () => {
        const contractAddress = '0x87D18Ee84e8f4f5709CBf3500179a4C601DA12cE';
        render(
            <AddressNetworkProvider chainId={polygon.id}>
                {createTestComponent({ contractAddress })}
            </AddressNetworkProvider>,
        );
        const link = screen.getByRole<HTMLAnchorElement>('link', { name: '0x87D1…12cE' });
        expect(link.href).toEqual(`https://polygonscan.com/address/${contractAddress}`);
    });

    it('keeps the chain-id off the DOM', () => {
        const { container } = render(createTestComponent({ chainId: polygon.id }));
        expect(container.querySelector('[chainid], [chainId]')).toBeNull();
    });

    it('defaults chain-id to ethereum mainnet when neither the prop nor the page gives one', () => {
        const contractAddress = '0x87D18Ee84e8f4f5709CBf3500179a4C601DA12cE';
        render(createTestComponent({ contractAddress }));
        const link = screen.getByRole<HTMLAnchorElement>('link', { name: '0x87D1…12cE' });
        expect(link.href).toEqual(`https://etherscan.io/address/${contractAddress}`);
    });

    it('renders a dropdown to remove the function when onRemove is provided', async () => {
        render(createTestComponent({ onRemove: () => null }));
        // The remove trigger is the DOTS_VERTICAL button; the copy control carries the "Copy" label.
        await userEvent.click(screen.getByRole('button', { name: '' }));
        expect(
            screen.getByRole('menuitem', { name: modulesCopy.smartContractFunctionDataListItemStructure.remove }),
        ).toBeInTheDocument();
    });
});
