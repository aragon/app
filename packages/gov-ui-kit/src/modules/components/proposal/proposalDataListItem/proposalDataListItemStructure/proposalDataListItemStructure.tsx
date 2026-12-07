import classNames from 'classnames';
import { useEffect, useMemo, useState } from 'react';
import { useConnection } from 'wagmi';
import { AddressOutput, addressUtils, DataList, Heading, Tag } from '../../../../../core';
import { useGukModulesContext } from '../../../gukModulesProvider';
import { ProposalDataListItemStatus } from '../proposalDataListItemStatus';
import type { IProposalDataListItemStructureProps, IPublisher } from './proposalDataListItemStructure.api';

export const maxPublishersDisplayed = 3;

const parsePublisher = (
    publisher: IPublisher,
    canShowConnectedLabel: boolean,
    isConnected: boolean,
    connectedAddress: string | undefined,
) => {
    const isConnectedUser =
        canShowConnectedLabel && isConnected && addressUtils.isAddressEqual(publisher.address, connectedAddress);

    // The address widget names the publisher through the address resolution service.
    return { isConnectedUser, link: publisher.link, address: publisher.address };
};

export const ProposalDataListItemStructure: React.FC<IProposalDataListItemStructureProps> = (props) => {
    const {
        wagmiConfig: config,
        id,
        className,
        date,
        tag,
        publisher,
        status,
        statusContext,
        summary,
        title,
        voted,
        children,
        ...otherProps
    } = props;

    const { address: connectedAddress, isConnected } = useConnection({ config });
    const { copy } = useGukModulesContext();

    // Avoid SSR/CSR hydration mismatches: the connected address is only known on
    // the client, so we only render the "You" tag after mount.
    const [hasMounted, setHasMounted] = useState(false);
    useEffect(() => setHasMounted(true), []);

    const parsedPublisher = useMemo(
        () =>
            Array.isArray(publisher)
                ? publisher.map((p) => parsePublisher(p, hasMounted, isConnected, connectedAddress))
                : [parsePublisher(publisher, hasMounted, isConnected, connectedAddress)],
        [publisher, hasMounted, isConnected, connectedAddress],
    );

    const showParsedPublisher = parsedPublisher.length <= maxPublishersDisplayed;

    return (
        <DataList.Item
            className={classNames('flex flex-col gap-y-group py-inset-item--16-24', className)}
            {...otherProps}
        >
            <ProposalDataListItemStatus date={date} status={status} statusContext={statusContext} voted={voted} />
            <div className="flex flex-col gap-y-tight">
                <Heading as="h2" className="flex gap-x-related--8-12" typeClassName="type-title-item--entity-list">
                    {id && <span className="shrink-0 text-surface-secondary">{id}</span>}
                    <span className="line-clamp-1 text-surface-primary">{title}</span>
                </Heading>
                <p className="line-clamp-2 type-body text-surface-secondary">{summary}</p>
            </div>
            {children}
            <div className="flex items-center justify-between gap-x-group-stepped">
                <div
                    className={classNames(
                        'inline-grid auto-cols-auto grid-flow-col content-center',
                        'min-h-5 gap-x-tight--2-4 type-supporting text-surface-secondary md:min-h-6',
                    )}
                >
                    {copy.proposalDataListItemStructure.by}
                    {!showParsedPublisher && (
                        <span>
                            {maxPublishersDisplayed}+ {copy.proposalDataListItemStructure.creators}
                        </span>
                    )}
                    {showParsedPublisher &&
                        parsedPublisher.map(({ address, isConnectedUser, link }, index) => (
                            <span className="truncate" key={`${address}-${index.toString()}`}>
                                <object className="flex shrink" type="unknown">
                                    {/* The object element already isolates the item link, so the reveal trigger can stay interactive. */}
                                    <AddressOutput
                                        address={address}
                                        className="truncate"
                                        href={link}
                                        isExternal={false}
                                    />
                                    {isConnectedUser && (
                                        <Tag
                                            className="ml-tight shrink-0"
                                            label={copy.proposalDataListItemStructure.you}
                                            variant="neutral"
                                        />
                                    )}
                                    {index < parsedPublisher.length - 1 && ','}
                                </object>
                            </span>
                        ))}
                </div>
                {tag && <Tag label={tag} variant="primary" />}
            </div>
        </DataList.Item>
    );
};
