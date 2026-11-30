import { render } from '@testing-library/react';
import * as NextNavigation from 'next/navigation';
import type { ReactNode } from 'react';
import * as dialogProvider from '@/shared/components/dialogProvider';
import { generateDao, generateDialogContext } from '@/shared/testUtils';
import { TransactionSide } from '../../api/financeService';
import { generateTransaction } from '../../testUtils';
import {
    type ITransactionDetailDialogProps,
    TransactionDetailDialog,
} from './transactionDetailDialog';

// The kit's detail panel needs the Radix dialog context the dialog provider supplies in production.
jest.mock('@aragon/gov-ui-kit', () => ({
    ...jest.requireActual('@aragon/gov-ui-kit'),
    TransactionDetail: {
        Root: (props: { children: ReactNode }) => (
            <div data-testid="transaction-detail-mock">{props.children}</div>
        ),
    },
}));

jest.mock('../../components/transactionExecutionDetails', () => ({
    TransactionExecutionDetails: () => (
        <div data-testid="transaction-execution-details-mock" />
    ),
}));

describe('<TransactionDetailDialog /> component', () => {
    const useDialogContextSpy = jest.spyOn(dialogProvider, 'useDialogContext');
    const usePathnameSpy = jest.spyOn(NextNavigation, 'usePathname');
    const useSearchParamsSpy = jest.spyOn(NextNavigation, 'useSearchParams');
    const closeMock = jest.fn();

    const mockLocation = (pathname: string, query = '') => {
        usePathnameSpy.mockReturnValue(pathname);
        useSearchParamsSpy.mockReturnValue(
            new URLSearchParams(query) as unknown as ReturnType<
                typeof NextNavigation.useSearchParams
            >,
        );
    };

    beforeEach(() => {
        useDialogContextSpy.mockReturnValue(
            generateDialogContext({ close: closeMock }),
        );
        mockLocation('/transactions', 'ws=demo&scope=ethereum-mainnet-0x1');
    });

    afterEach(() => {
        useDialogContextSpy.mockReset();
        usePathnameSpy.mockReset();
        useSearchParamsSpy.mockReset();
        closeMock.mockReset();
    });

    const createTestComponent = (
        props?: Partial<ITransactionDetailDialogProps>,
    ) => {
        const completeProps: ITransactionDetailDialogProps = {
            location: {
                id: 'transaction-detail',
                params: {
                    dao: generateDao(),
                    transaction: generateTransaction({
                        side: TransactionSide.EXECUTION,
                    }),
                },
            },
            ...props,
        };

        return <TransactionDetailDialog {...completeProps} />;
    };

    it('stays open while the location does not change', () => {
        const { rerender } = render(createTestComponent());

        rerender(createTestComponent());

        expect(closeMock).not.toHaveBeenCalled();
    });

    it('closes when navigating to another pathname', () => {
        const { rerender } = render(createTestComponent());

        mockLocation('/proposals', 'ws=demo&scope=ethereum-mainnet-0x1');
        rerender(createTestComponent());

        expect(closeMock).toHaveBeenCalledWith('transaction-detail');
    });

    it('closes when the scope changes on the same pathname', () => {
        const { rerender } = render(createTestComponent());

        mockLocation('/transactions', 'ws=demo&scope=ethereum-mainnet-0x2');
        rerender(createTestComponent());

        expect(closeMock).toHaveBeenCalledWith('transaction-detail');
    });

    it('closes when the workspace changes on the same pathname', () => {
        const { rerender } = render(createTestComponent());

        mockLocation('/transactions', 'ws=other&scope=ethereum-mainnet-0x1');
        rerender(createTestComponent());

        expect(closeMock).toHaveBeenCalledWith('transaction-detail');
    });

    it('stays open when another query parameter changes', () => {
        const { rerender } = render(createTestComponent());

        mockLocation(
            '/transactions',
            'ws=demo&scope=ethereum-mainnet-0x1&transactiontype=execution',
        );
        rerender(createTestComponent());

        expect(closeMock).not.toHaveBeenCalled();
    });
});
