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
    useFallbackName,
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
        chainId: chainIdProp,
        ...otherProps
    } = props;

    const { copy } = useGukModulesContext();
    // One network for the explorer link and the names: the given one, else the page's.
    const contextChainId = useContext(AddressNetworkContext);
    const chainId = chainIdProp ?? contextChainId ?? mainnet.id;
    const name = useFallbackName(contractAddress, chainId, contractName);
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
                {/* The function on the left, its selector on the right. */}
                <div className="flex items-center justify-between gap-related">
                    <div className="flex min-w-0 items-center gap-related">
                        <p className={classNames('type-title-item--picker-row', functionLabelStyle)}>{functionLabel}</p>
                        {displayWarningFeedback && (
                            <Icon className="icon-warning-primary" icon={IconType.WARNING} size="md" />
                        )}
                    </div>
                    {functionSelector && (
                        <p className="shrink-0 type-title-item--picker-row text-surface-secondary">
                            {functionSelector}
                        </p>
                    )}
                </div>
                {/* A verified contract's name is chosen by its deployer: it names the address only when nothing else
                 * does, with the checks of any name. Below md the label sits above the address. */}
                <div className="flex w-fit flex-col items-start gap-tight--fixed-2 md:flex-row md:items-center md:gap-related--fixed-12">
                    {!contractName && (
                        <p className="text-surface-secondary">
                            {copy.smartContractFunctionDataListItemStructure.notVerified.contract}
                        </p>
                    )}
                    <AddressOutput address={contractAddress} chainId={chainId} href={blockExplorerHref} name={name} />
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
