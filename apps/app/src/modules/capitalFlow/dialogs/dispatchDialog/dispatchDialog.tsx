import {
    AddressDisplayBoundary,
    addressUtils,
    Button,
    Card,
    ChainEntityType,
    DataList,
    DefinitionList,
    Dialog,
    Dropdown,
    invariant,
} from '@aragon/gov-ui-kit';
import { useMemo } from 'react';
import type { Network } from '@/shared/api/daoService';
import {
    type IDaoPolicy,
    PolicyStrategyType,
} from '@/shared/api/daoService/domain/daoPolicy';
import {
    type IDialogComponentProps,
    useDialogContext,
} from '@/shared/components/dialogProvider';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { useDaoChain } from '@/shared/hooks/useDaoChain';
import { CapitalFlowDialogId } from '../../constants/capitalFlowDialogId';
import type { IRouterSelectorDialogParams } from '../routerSelectorDialog';
import type { IDispatchSimulationDialogParams } from './dispatchSimulationDialog';
import type { IDispatchTransactionDialogParams } from './dispatchTransactionDialog';

export interface IDispatchDialogParams {
    policy: IDaoPolicy;
    network: Network;
    /**
     * Whether to show the back button to return to router list.
     * Should be true when opened from router selector, false when opened directly.
     */
    showBackButton?: boolean;
    /**
     * Data needed to reopen router selector after successful dispatch.
     * Only used when showBackButton is true.
     */
    routerSelectorParams?: IRouterSelectorDialogParams;
}

export interface IDispatchDialogProps
    extends IDialogComponentProps<IDispatchDialogParams> {}

export const DispatchDialog: React.FC<IDispatchDialogProps> = (props) => {
    const { location } = props;

    invariant(
        location.params != null,
        'DispatchDialog: required parameters must be set.',
    );
    const {
        policy,
        network,
        showBackButton = false,
        routerSelectorParams,
    } = location.params;

    const { t } = useTranslations();
    const { open, close } = useDialogContext();
    const { buildEntityUrl } = useDaoChain({ network });
    const { tenderlySupport } = networkDefinitions[network];

    const isMultiDispatch =
        policy.strategy.type === PolicyStrategyType.MULTI_DISPATCH;

    const subRouters = useMemo(() => {
        if (!policy.strategy.subRouters) {
            return [];
        }

        const allPolicies = routerSelectorParams?.policies ?? [];

        return policy.strategy.subRouters.map((address) => {
            const subPolicy = allPolicies.find((policy) =>
                addressUtils.isAddressEqual(policy.address, address),
            );
            return {
                address,
                name: subPolicy?.name,
                policyKey: subPolicy?.policyKey,
            };
        });
    }, [policy.strategy.subRouters, routerSelectorParams]);

    const handleSimulate = () => {
        const params: IDispatchSimulationDialogParams = {
            policy,
            network,
            showBackButton,
            routerSelectorParams,
        };
        open(CapitalFlowDialogId.DISPATCH_SIMULATION, {
            params,
            stack: true,
        });
    };

    const handleDispatch = () => {
        const params: IDispatchTransactionDialogParams = {
            policy,
            network,
            showBackButton,
            routerSelectorParams,
        };
        open(CapitalFlowDialogId.DISPATCH_TRANSACTION, { params, stack: true });
    };

    const handleBack = () => {
        close(CapitalFlowDialogId.DISPATCH);
    };

    const strategyType = policy.strategy.type;
    const modelType = policy.strategy.model?.type;

    const baseTypeName = t(
        `app.capitalFlow.dispatchDialog.strategyType.${strategyType}`,
    );
    const typeName = modelType
        ? `${baseTypeName} (${t(`app.capitalFlow.dispatchDialog.modelType.${modelType}`)})`
        : baseTypeName;

    const policyAddressLink = buildEntityUrl({
        type: ChainEntityType.ADDRESS,
        id: policy.address,
    });

    const shouldShowDropdown =
        tenderlySupport &&
        policy.strategy.type === PolicyStrategyType.MULTI_DISPATCH;

    const dropdownItems = shouldShowDropdown
        ? [
              {
                  label: t('app.capitalFlow.dispatchDialog.simulate'),
                  onClick: handleSimulate,
              },
              {
                  label: t('app.capitalFlow.dispatchDialog.skipAndContinue'),
                  onClick: handleDispatch,
              },
          ]
        : undefined;

    // It leads to a transaction: a decision surface, where addresses show their name and full address together.
    return (
        <AddressDisplayBoundary>
            <Dialog.Header
                description={t('app.capitalFlow.dispatchDialog.description')}
                onClose={close}
                title={t('app.capitalFlow.dispatchDialog.title', {
                    policyName: policy.name,
                })}
            />
            <Dialog.Content>
                <div className="flex flex-col gap-group pb-section">
                    <Card className="flex flex-col gap-group p-inset-surface-wide">
                        <div className="flex flex-col gap-tight">
                            <div className="flex items-baseline gap-related--fixed-8">
                                <span className="type-title-item--picker-row text-surface-primary">
                                    {policy.name}
                                </span>
                                {policy.policyKey && (
                                    <span className="type-title-item--picker-row text-surface-secondary">
                                        {policy.policyKey}
                                    </span>
                                )}
                            </div>
                            {policy.description && (
                                <p className="type-body--unstepped text-surface-secondary">
                                    {policy.description}
                                </p>
                            )}
                        </div>

                        <DefinitionList.Container>
                            <DefinitionList.Item
                                description={typeName}
                                link={{
                                    href: policyAddressLink,
                                    isOnchainEntity: true,
                                }}
                                term={t(
                                    'app.capitalFlow.dispatchDialog.routerAddress',
                                )}
                            >
                                {policy.address}
                            </DefinitionList.Item>
                        </DefinitionList.Container>
                    </Card>

                    {isMultiDispatch && (
                        <div className="flex flex-col gap-related">
                            {subRouters.map((subRouter, index) => (
                                <DataList.Item
                                    className="flex items-baseline gap-section px-inset-surface-wide! py-inset-surface-wide"
                                    key={subRouter.address}
                                >
                                    <div className="flex flex-1 gap-related--fixed-8 type-title-item--picker-row">
                                        <span className="text-surface-primary">
                                            {subRouter.name ??
                                                t(
                                                    'app.capitalFlow.dispatchDialog.unnamedSubRouter',
                                                )}
                                        </span>
                                        {subRouter.policyKey && (
                                            <span className="text-surface-secondary">
                                                {subRouter.policyKey}
                                            </span>
                                        )}
                                    </div>
                                    <span className="flex gap-phrase--fixed-2 type-supporting--body-size">
                                        <span className="text-surface-primary">
                                            {index + 1}
                                        </span>
                                        <span className="text-surface-secondary">
                                            {t(
                                                'app.capitalFlow.dispatchDialog.subRouterOf',
                                                {
                                                    total: subRouters.length,
                                                },
                                            )}
                                        </span>
                                    </span>
                                </DataList.Item>
                            ))}
                        </div>
                    )}
                </div>
            </Dialog.Content>
            {dropdownItems ? (
                <Dialog.Footer variant="wizard">
                    <div className="flex w-full items-center gap-related">
                        {showBackButton && (
                            <Button
                                onClick={handleBack}
                                size="md"
                                variant="tertiary"
                            >
                                {t('app.capitalFlow.dispatchDialog.backButton')}
                            </Button>
                        )}
                        <div className="ml-auto">
                            <Dropdown.Container
                                label={t(
                                    'app.capitalFlow.dispatchDialog.dispatchAllButton',
                                )}
                                size="md"
                                variant="primary"
                            >
                                {dropdownItems.map((item) => (
                                    <Dropdown.Item
                                        key={item.label}
                                        onClick={item.onClick}
                                    >
                                        {item.label}
                                    </Dropdown.Item>
                                ))}
                            </Dropdown.Container>
                        </div>
                    </div>
                </Dialog.Footer>
            ) : (
                <Dialog.Footer
                    primaryAction={{
                        label: t(
                            `app.capitalFlow.dispatchDialog.${isMultiDispatch ? 'dispatchAllButton' : 'dispatchButton'}`,
                        ),
                        onClick: handleDispatch,
                    }}
                    secondaryAction={
                        showBackButton
                            ? {
                                  label: t(
                                      'app.capitalFlow.dispatchDialog.backButton',
                                  ),
                                  onClick: handleBack,
                              }
                            : undefined
                    }
                    variant="wizard"
                />
            )}
        </AddressDisplayBoundary>
    );
};
