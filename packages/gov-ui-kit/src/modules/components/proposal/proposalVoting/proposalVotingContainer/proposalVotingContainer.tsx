import classNames from 'classnames';
import type { ComponentProps } from 'react';
import { Card } from '../../../../../core';
import type { ProposalStatus } from '../../proposalUtils';
import { type IProposalVotingContextProviderProps, ProposalVotingContextProvider } from '../proposalVotingContext';
import { ProposalVotingStatus } from '../proposalVotingStatus';

export interface IProposalVotingContainerProps
    extends Pick<IProposalVotingContextProviderProps, 'bodyList'>,
        ComponentProps<'div'> {
    /**
     * Status of the proposal.
     */
    status: ProposalStatus;
    /**
     * End date of the proposal in timestamp or ISO format.
     */
    endDate?: number | string;
    /**
     * Name of the single stage, shown as the title above the status like the header of a stage. Leave the `name` of
     * the body content out when it would repeat this name.
     */
    name?: string;
}

export const ProposalVotingContainer: React.FC<IProposalVotingContainerProps> = (props) => {
    const { status, bodyList, endDate, name, className, children, ...otherProps } = props;

    const statusNode = <ProposalVotingStatus endDate={endDate} isMultiStage={false} status={status} />;

    return (
        <ProposalVotingContextProvider bodyList={bodyList}>
            <Card
                className={classNames(
                    'flex w-full flex-col gap-group--12-16 overflow-hidden p-inset-surface',
                    className,
                )}
                {...otherProps}
            >
                {name == null ? (
                    statusNode
                ) : (
                    <div className="flex flex-col items-start gap-tight">
                        <p className="type-title-group text-surface-primary">{name}</p>
                        {statusNode}
                    </div>
                )}
                {children}
            </Card>
        </ProposalVotingContextProvider>
    );
};
