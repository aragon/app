import classNames from 'classnames';
import {
    AddressOutput,
    addressName,
    DateFormat,
    DefinitionList,
    formatterUtils,
    HashOutput,
    Spinner,
} from '../../../../core';
import { ChainEntityType, useBlockExplorer } from '../../../hooks';
import { useGukModulesContext } from '../../gukModulesProvider';
import type { ITransactionDetailSummaryProps } from './transactionDetailSummary.api';

export const TransactionDetailSummary: React.FC<ITransactionDetailSummaryProps> = (props) => {
    const {
        chainId,
        executedBy,
        proposalId,
        proposalHref,
        totalActions,
        isLoadingActions = false,
        transactionHash,
        date,
        className,
        ...otherProps
    } = props;

    const { copy } = useGukModulesContext();
    const componentCopy = copy.transactionDetailSummary;

    const { buildEntityUrl } = useBlockExplorer({ chainId });

    const {
        address: executorAddress,
        label: executorLabel,
        source: executorSource,
        helptext: executorHelptext,
        href: executorHref,
    } = executedBy;
    const transactionHref = buildEntityUrl({ type: ChainEntityType.TRANSACTION, id: transactionHash });

    // An internal `href` (e.g. a process detail page) takes precedence; otherwise the address links to the block
    // explorer. An address is named by the address widget unless a label is given.
    const executorAddressHref = executorHref ?? buildEntityUrl({ type: ChainEntityType.ADDRESS, id: executorAddress });

    const formattedDate = formatterUtils.formatDate(date, { format: DateFormat.YEAR_MONTH_DAY_TIME });

    return (
        <div
            className={classNames(
                'rounded-surface border border-surface-primary bg-surface-primary px-inset-surface',
                className,
            )}
        >
            <DefinitionList.Container {...otherProps}>
                <DefinitionList.Item
                    description={executorHelptext}
                    link={
                        executorAddress == null && executorHref != null
                            ? { href: executorHref, isExternal: false }
                            : undefined
                    }
                    term={componentCopy.executedBy}
                >
                    {executorAddress == null ? (
                        executorLabel
                    ) : (
                        <AddressOutput
                            address={executorAddress}
                            href={executorAddressHref}
                            isExternal={executorHref == null}
                            name={addressName(executorLabel, executorSource)}
                        />
                    )}
                </DefinitionList.Item>
                {proposalId != null && (
                    <DefinitionList.Item
                        copyValue={proposalId}
                        link={proposalHref == null ? undefined : { href: proposalHref, isExternal: false }}
                        term={componentCopy.proposal}
                    >
                        {proposalId}
                    </DefinitionList.Item>
                )}
                {(totalActions != null || isLoadingActions) && (
                    <DefinitionList.Item term={componentCopy.totalActions}>
                        {totalActions ?? (
                            <span className="flex items-center gap-related text-accent-primary">
                                <Spinner size="md" variant="primary" />
                                {componentCopy.loadingActions}
                            </span>
                        )}
                    </DefinitionList.Item>
                )}
                <DefinitionList.Item term={componentCopy.transaction}>
                    <HashOutput href={transactionHref} value={transactionHash} />
                </DefinitionList.Item>
                <DefinitionList.Item term={componentCopy.executedOn}>{formattedDate}</DefinitionList.Item>
            </DefinitionList.Container>
        </div>
    );
};
