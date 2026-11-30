'use client';

import { invariant, TransactionDetail } from '@aragon/gov-ui-kit';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef } from 'react';
import {
    scopeParam,
    workspaceParam,
} from '@/modules/workspace/utils/workspaceUrlUtils';
import type { IDao } from '@/shared/api/daoService';
import {
    type IDialogComponentProps,
    useDialogContext,
} from '@/shared/components/dialogProvider';
import type { ITransactionExecution } from '../../api/financeService';
import { TransactionExecutionDetails } from '../../components/transactionExecutionDetails';

export interface ITransactionDetailDialogParams {
    /**
     * DAO that owns the transaction.
     */
    dao: IDao;
    /**
     * Execution transaction to display.
     */
    transaction: ITransactionExecution;
}

export interface ITransactionDetailDialogProps
    extends IDialogComponentProps<ITransactionDetailDialogParams> {}

export const TransactionDetailDialog: React.FC<
    ITransactionDetailDialogProps
> = (props) => {
    const { location } = props;

    invariant(
        location.params != null,
        'TransactionDetailDialog: required parameters must be set.',
    );

    const { dao, transaction } = location.params;

    const { close } = useDialogContext();

    // The workspace pages keep their pathname on a workspace or scope change, so those count as navigating away too.
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const pageLocation = [
        pathname,
        searchParams?.get(workspaceParam),
        searchParams?.get(scopeParam),
    ].join('|');
    const initialLocationRef = useRef(pageLocation);

    // Close the dialog when navigating away (e.g. clicking the proposal link).
    useEffect(() => {
        if (pageLocation !== initialLocationRef.current) {
            close(location.id);
        }
    }, [pageLocation, close, location.id]);

    return (
        <TransactionDetail.Root onClose={() => close(location.id)}>
            <TransactionExecutionDetails dao={dao} transaction={transaction} />
        </TransactionDetail.Root>
    );
};
