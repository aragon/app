import { GukModulesProvider } from '@aragon/gov-ui-kit';
import { render, screen } from '@testing-library/react';
import type { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import { useRouter } from 'next/navigation';
import type { ReactElement } from 'react';
import * as wagmi from 'wagmi';
import { Network } from '@/shared/api/daoService';
import {
    type ITransactionDialogProps,
    TransactionDialog,
} from '@/shared/components/transactionDialog';
import { AddressBookWrapper } from '@/shared/testUtils/addressBookTestUtils';
import {
    type ITokenDelegationDialogProps,
    TokenDelegationDialog,
} from './tokenDelegationDialog';

jest.mock('@/shared/components/transactionDialog', () => ({
    ...jest.requireActual('@/shared/components/transactionDialog'),
    TransactionDialog: jest.fn((props: { children: React.ReactNode }) => (
        <div data-testid="transaction-dialog">{props.children}</div>
    )),
}));

jest.mock('next/navigation', () => ({
    useRouter: jest.fn(),
}));

describe('<TokenDelegationDialog /> component', () => {
    const useConnectionSpy = jest.spyOn(wagmi, 'useConnection');
    const useRouterMock = useRouter as jest.MockedFunction<typeof useRouter>;

    beforeEach(() => {
        useConnectionSpy.mockReturnValue({
            address: '0x95222290DD7278Aa3Ddd389Cc1E1d165CC4BAfe5',
        } as unknown as wagmi.UseConnectionReturnType);
        useRouterMock.mockReturnValue({
            back: jest.fn(),
            forward: jest.fn(),
            push: jest.fn(),
            replace: jest.fn(),
            prefetch: jest.fn(),
            refresh: jest.fn(),
        } as unknown as AppRouterInstance);
    });

    afterEach(() => {
        useConnectionSpy.mockReset();
        useRouterMock.mockReset();
        (TransactionDialog as jest.Mock).mockReset();
    });

    const createTestComponent = (
        props?: Partial<ITokenDelegationDialogProps>,
    ) => {
        const completeProps: ITokenDelegationDialogProps = {
            location: { id: 'test' },
            ...props,
        };

        return (
            <GukModulesProvider>
                <TokenDelegationDialog {...completeProps} />
            </GukModulesProvider>
        );
    };

    const location = {
        id: 'test',
        params: {
            token: '0x123',
            delegate: '0x95222290DD7278Aa3Ddd389Cc1E1d165CC4BAfe5',
            network: Network.ETHEREUM_MAINNET,
        },
    };

    const getDelegateProps = () => {
        const { children } = (
            TransactionDialog as jest.Mock<
                ReactElement,
                ITransactionDialogProps<string>[]
            >
        ).mock.calls[0][0];

        return (children as ReactElement).props;
    };

    it('names the delegate through the address book', () => {
        render(
            <AddressBookWrapper names={{ [location.params.delegate]: 'alice' }}>
                {createTestComponent({ location })}
            </AddressBookWrapper>,
        );

        expect(screen.getByText('alice')).toBeInTheDocument();
    });

    it('gives the delegate item the address only, with no name of its own', () => {
        render(createTestComponent({ location }));

        const delegateProps = getDelegateProps();
        expect(delegateProps).toEqual(
            expect.objectContaining({
                address: location.params.delegate,
                isDelegate: true,
            }),
        );
        expect(delegateProps).not.toHaveProperty('ensName');
    });
});
