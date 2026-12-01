import {
    AddressDisplayBoundary,
    Button,
    Card,
    Dialog,
    Icon,
    IconType,
    invariant,
    Spinner,
} from '@aragon/gov-ui-kit';
import { useCallback, useEffect, useState } from 'react';
import { encodeFunctionData } from 'viem';
import { useWalletAccount } from '@/modules/application/hooks/useWalletAccount';
import { AragonBackendServiceError } from '@/shared/api/aragonBackendService';
import type { Network } from '@/shared/api/daoService';
import { daoService } from '@/shared/api/daoService';
import type { IDaoPolicy } from '@/shared/api/daoService/domain/daoPolicy';
import {
    type IDialogComponentProps,
    useDialogContext,
} from '@/shared/components/dialogProvider';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { useDaoChain } from '@/shared/hooks/useDaoChain';
import { SimulationFlowVisualization } from '../../components/simulationFlowVisualization';
import { CapitalFlowDialogId } from '../../constants/capitalFlowDialogId';
import type { IProcessedSimulation } from '../../utils/simulationTypes';
import type { IRouterSelectorDialogParams } from '../routerSelectorDialog';
import type { IDispatchTransactionDialogParams } from './dispatchTransactionDialog';
import { dispatchAbi } from './dispatchTransactionDialog';

export interface IDispatchSimulationDialogParams {
    policy: IDaoPolicy;
    network: Network;
    showBackButton?: boolean;
    routerSelectorParams?: IRouterSelectorDialogParams;
}

export interface IDispatchSimulationDialogProps
    extends IDialogComponentProps<IDispatchSimulationDialogParams> {}

export const DispatchSimulationDialog: React.FC<
    IDispatchSimulationDialogProps
> = (props) => {
    const { location } = props;

    invariant(
        location.params != null,
        'DispatchSimulationDialog: required parameters must be set.',
    );

    const {
        policy,
        network,
        showBackButton = false,
        routerSelectorParams,
    } = location.params;

    const { t } = useTranslations();
    const { close, open } = useDialogContext();
    const { address } = useWalletAccount();
    const { buildEntityUrl } = useDaoChain({ network });

    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [simulation, setSimulation] = useState<IProcessedSimulation | null>(
        null,
    );

    const { tenderlySupport } = networkDefinitions[network];
    const isReverted = simulation?.status === 'failed';
    const canContinue =
        !isLoading && error == null && simulation != null && !isReverted;

    const simulateDispatch = useCallback(async () => {
        if (!address) {
            setError(t('app.capitalFlow.dispatchSimulationDialog.noWallet'));
            setIsLoading(false);
            return;
        }

        setIsLoading(true);
        setError(null);
        setSimulation(null);

        try {
            const data = encodeFunctionData({
                abi: dispatchAbi,
                functionName: 'dispatch',
            });

            const result = await daoService.simulateDispatch({
                urlParams: {
                    network,
                    policyAddress: policy.address,
                },
                body: {
                    from: address,
                    data,
                },
            });

            setSimulation(result);
        } catch (err: unknown) {
            let errorKey = 'failedDescription';
            if (AragonBackendServiceError.isSimulationBudgetError(err)) {
                errorKey = 'limitReached';
            } else if (
                AragonBackendServiceError.isSimulationUnavailableError(err)
            ) {
                errorKey = 'unavailable';
            }
            setError(t(`app.capitalFlow.dispatchSimulationDialog.${errorKey}`));
            setSimulation(null);
        } finally {
            setIsLoading(false);
        }
    }, [address, network, policy.address, t]);

    useEffect(() => {
        if (!tenderlySupport) {
            setError(t('app.capitalFlow.dispatchSimulationDialog.noTenderly'));
            setIsLoading(false);
            return;
        }

        void simulateDispatch();
    }, [tenderlySupport, simulateDispatch, t]);

    const handleContinue = () => {
        if (!canContinue) {
            return;
        }

        const params: IDispatchTransactionDialogParams = {
            policy,
            network,
            showBackButton,
            routerSelectorParams,
        };

        close(CapitalFlowDialogId.DISPATCH_SIMULATION);
        open(CapitalFlowDialogId.DISPATCH_TRANSACTION, {
            params,
            stack: true,
        });
    };

    const handleBack = () => {
        close(CapitalFlowDialogId.DISPATCH_SIMULATION);
    };

    const handleRetry = () => {
        setError(null);
        setSimulation(null);
        void simulateDispatch();
    };

    // It leads to a transaction: a decision surface, where addresses show their name and full address together.
    return (
        <AddressDisplayBoundary>
            <Dialog.Header
                description={t(
                    'app.capitalFlow.dispatchSimulationDialog.description',
                )}
                onClose={() => close(CapitalFlowDialogId.DISPATCH_SIMULATION)}
                title={t('app.capitalFlow.dispatchSimulationDialog.title', {
                    policyName: policy.name,
                })}
            />
            <Dialog.Content>
                <div className="flex flex-col gap-group pb-section">
                    {/* Loading State */}
                    {isLoading && (
                        <Card className="flex flex-col items-center justify-center gap-group p-inset-surface-wide--fixed-32">
                            <Spinner size="lg" variant="primary" />
                            <p className="text-surface-secondary">
                                {t(
                                    'app.capitalFlow.dispatchSimulationDialog.loading',
                                )}
                            </p>
                        </Card>
                    )}

                    {/* Error State */}
                    {(error || isReverted) && !isLoading && (
                        <Card
                            className="flex flex-col gap-related border-critical-primary-dispatch! p-inset-surface-flat--fixed-16"
                            role="alert"
                        >
                            <div className="flex items-start gap-related">
                                <Icon
                                    // biome-ignore lint/plugin/noPrimitiveSpacing: optical nudge of the warning icon to the first text line
                                    className="mt-0.5 shrink-0 icon-critical-primary"
                                    icon={IconType.WARNING}
                                    size="md"
                                />
                                <div className="min-w-0 flex-1">
                                    <p className="type-title-group--compact type-strong text-critical-primary-tx-error">
                                        {t(
                                            isReverted
                                                ? 'app.capitalFlow.dispatchSimulationDialog.reverted'
                                                : 'app.capitalFlow.dispatchSimulationDialog.failed',
                                        )}
                                    </p>
                                    <p className="mt-tight type-body-compact--dialog-note break-words text-critical-primary-message">
                                        {isReverted ? simulation?.error : error}
                                    </p>
                                </div>
                            </div>
                            <div className="flex justify-end gap-related--fixed-8">
                                {isReverted && simulation?.tenderlyUrl && (
                                    <Button
                                        href={simulation.tenderlyUrl}
                                        iconRight={IconType.LINK_EXTERNAL}
                                        size="sm"
                                        target="_blank"
                                        variant="secondary"
                                    >
                                        {t(
                                            'app.capitalFlow.simulationFlowVisualization.tenderlyLink',
                                        )}
                                    </Button>
                                )}
                                <Button
                                    onClick={handleRetry}
                                    size="sm"
                                    variant="secondary"
                                >
                                    {t(
                                        'app.capitalFlow.dispatchSimulationDialog.retry',
                                    )}
                                </Button>
                            </div>
                        </Card>
                    )}

                    {/* Success State */}
                    {simulation && !isLoading && !error && !isReverted && (
                        <SimulationFlowVisualization
                            buildEntityUrl={buildEntityUrl}
                            simulation={simulation}
                        />
                    )}
                </div>
            </Dialog.Content>
            <Dialog.Footer
                primaryAction={{
                    label: t(
                        'app.capitalFlow.dispatchSimulationDialog.continue',
                    ),
                    disabled: !canContinue,
                    onClick: handleContinue,
                }}
                secondaryAction={{
                    label: t(
                        `app.capitalFlow.dispatchSimulationDialog.${showBackButton ? 'backButton' : 'cancel'}`,
                    ),
                    onClick: handleBack,
                }}
                variant="wizard"
            />
        </AddressDisplayBoundary>
    );
};
