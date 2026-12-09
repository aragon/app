import classNames from 'classnames';
import { useContext } from 'react';
import { mainnet } from 'viem/chains';
import {
    AddressOutput,
    Button,
    DataList,
    Dropdown,
    Icon,
    IconType,
    type IDataListItemProps,
    revealUnsafeCharacters,
    useGukCoreContext,
    useIsYourNameElsewhere,
} from '../../../../../core';
import { AddressNetworkContext } from '../../../../../core/components/addressResolution/addressNetworkProvider';
import { ChainEntityType, useBlockExplorer } from '../../../../hooks';
import { useGukModulesContext } from '../../../gukModulesProvider';

export type ISmartContractFunctionDataListItemProps = IDataListItemProps & {
    /**
     * The name of the smart contract function.
     */
    functionName?: string;
    /**
     * The name of the smart contract.
     */
    contractName?: string;
    /**
     * The address of the smart contract.
     */
    contractAddress: string;
    /**
     * Function selector of the given smart contract function.
     */
    functionSelector?: string;
    /**
     * Callback when function is removed.
     */
    onRemove?: () => void;
    /**
     * The chain ID of the smart contract, for its explorer link and its names.
     * @default the network of the nearest `AddressNetworkProvider`, else mainnet.id (1)
     */
    chainId?: number;
    /**
     * Flag to determine whether or not the item is a child of another component so we can apply the correct styles.
     */
    asChild?: boolean;
    /**
     * Flag to determine whether or not to display warning icon.
     * @default false
     */
    displayWarning?: boolean;
};

export const SmartContractFunctionDataListItemStructure: React.FC<ISmartContractFunctionDataListItemProps> = (
    props,
) => {
    const {
        functionName,
        functionSelector,
        contractName,
        contractAddress,
        className,
        onRemove,
        asChild,
        displayWarning = false,
        chainId: givenChainId,
        ...otherProps
    } = props;

    const { copy } = useGukModulesContext();
    const { copy: coreCopy } = useGukCoreContext();
    // A verified name can read like one of your saved names for another address: it is flagged beside the name.
    const isYourNameElsewhere = useIsYourNameElsewhere(contractName || undefined, contractAddress);
    // One network for the explorer link and the names: the given one, else the page's.
    const contextChainId = useContext(AddressNetworkContext);
    const chainId = givenChainId ?? contextChainId ?? mainnet.id;
    const { buildEntityUrl } = useBlockExplorer({ chainId });

    const blockExplorerHref = buildEntityUrl({ type: ChainEntityType.ADDRESS, id: contractAddress });

    const functionLabel = functionName ?? copy.smartContractFunctionDataListItemStructure.notVerified.function;

    const hasVerifiedNames = !!functionName && !!contractName;
    const displayWarningFeedback = displayWarning || !hasVerifiedNames;

    const containerClassName = asChild
        ? 'border-none p-0! shadow-none!'
        : 'flex items-center justify-between gap-x-related--12-16 py-inset-item';

    const functionLabelStyle = displayWarningFeedback ? 'text-warning-primary' : 'text-surface-primary';

    return (
        <DataList.Item className={classNames(containerClassName, className)} {...otherProps}>
            <div className="flex min-w-0 grow flex-col gap-tight--fixed-6">
                {/* The function, its warning, then its selector, dimmed. */}
                <div className="flex min-w-0 flex-wrap items-center gap-related">
                    <p className={classNames('type-title-item--picker-row', functionLabelStyle)}>{functionLabel}</p>
                    {displayWarningFeedback && (
                        <Icon className="icon-warning-primary" icon={IconType.WARNING} size="md" />
                    )}
                    {functionSelector && (
                        <p className="type-title-item--picker-row text-surface-tertiary">{functionSelector}</p>
                    )}
                </div>
                {/* The contract's name, then its short address: the contract named by its code, the address by the
                 * resolver (your name, the DAO's own, ENS), in its popover. Below md the name sits above the address. */}
                <div className="flex w-fit flex-col items-start gap-tight--fixed-2 md:flex-row md:items-center md:gap-related--fixed-12">
                    {/* The deployer chose the contract name: hidden and direction characters show as codes. */}
                    <p className="text-surface-secondary">
                        {contractName ? (
                            <span className="inline-flex items-center gap-x-tight">
                                {isYourNameElsewhere && (
                                    <span
                                        aria-label={coreCopy.addressOutput.sameNameAsYours}
                                        className="inline-flex shrink-0 text-warning-primary"
                                        role="img"
                                        title={coreCopy.addressOutput.sameNameAsYours}
                                    >
                                        <Icon icon={IconType.WARNING} size="sm" />
                                    </span>
                                )}
                                <bdi>{revealUnsafeCharacters(contractName)}</bdi>
                            </span>
                        ) : (
                            copy.smartContractFunctionDataListItemStructure.notVerified.contract
                        )}
                    </p>
                    <AddressOutput
                        address={contractAddress}
                        chainId={chainId}
                        href={blockExplorerHref}
                        mode="address"
                    />
                </div>
            </div>
            {onRemove && (
                <Dropdown.Container
                    customTrigger={<Button iconLeft={IconType.DOTS_VERTICAL} size="md" variant="tertiary" />}
                >
                    <Dropdown.Item icon={IconType.REMOVE} iconPosition="left" onClick={onRemove}>
                        {copy.smartContractFunctionDataListItemStructure.remove}
                    </Dropdown.Item>
                </Dropdown.Container>
            )}
        </DataList.Item>
    );
};
