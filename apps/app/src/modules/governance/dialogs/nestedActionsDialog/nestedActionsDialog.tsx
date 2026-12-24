'use client';

import { AlertInline, Dialog, invariant } from '@aragon/gov-ui-kit';
import {
    type MouseEvent,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { type Network, useDao } from '@/shared/api/daoService';
import { useDialogContext } from '@/shared/components/dialogProvider';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { formErrorUtils } from '@/shared/utils/formErrorUtils';
import { monitoringUtils } from '@/shared/utils/monitoringUtils';
import { useAllAllowedActions } from '../../api/executeSelectorsService';
import type { IActionComposerAccount } from '../../components/actionComposer';
import type { IProposalActionData } from '../../components/createProposalForm';
import { CreateProposalFormProvider } from '../../components/createProposalForm';
import { ProposalActionsEditor } from '../../components/proposalActionsEditor';
import { useDaoComposerAccount } from '../../hooks/useDaoComposerAccount';
import { proposalActionPreparationUtils } from '../../utils/proposalActionPreparationUtils';
import { proposalActionsImportExportUtils } from '../../utils/proposalActionsImportExportUtils';
import type {
    PrepareProposalActionFunction,
    PrepareProposalActionMap,
} from '../publishProposalDialog';
import type {
    INestedActionsDialogProps,
    INestedActionsFormData,
} from './nestedActionsDialog.api';

/**
 * Composes a nested list of actions in an isolated form, used as the payload of actions taking an
 * `Action[]` parameter (e.g. `DAO.execute`). The form is isolated on purpose: the action editor and
 * every custom action component address their fields as `actions.[index]`, so a nested form context
 * lets them be reused as-is while keeping the inner fields out of the outer wizard validation.
 */
export const NestedActionsDialog: React.FC<INestedActionsDialogProps> = (
    props,
) => {
    const { location } = props;

    invariant(
        location.params != null,
        'NestedActionsDialog: required parameters must be set.',
    );

    const {
        hostDaoId,
        processPluginAddress,
        crossChainNetwork,
        initialActions,
        excludeActionTypes,
        onSubmit,
    } = location.params;

    const { t } = useTranslations();
    const { close } = useDialogContext();
    const { data: hostDao, isError: isHostDaoError } = useDao({
        urlParams: { id: hostDaoId },
    });

    // The account on another chain is known by its network only, so none of its own actions are offered.
    const { account: daoAccount, isError: hasAccountError } =
        useDaoComposerAccount({
            daoId: crossChainNetwork ? undefined : hostDaoId,
        });
    const crossChainAccount: IActionComposerAccount | undefined =
        crossChainNetwork && {
            network: crossChainNetwork,
            actions: { items: [], groups: [], components: {} },
        };

    const resolvedNetwork = crossChainNetwork ?? hostDao?.network;

    const isActionsRestricted = processPluginAddress != null;
    const composerChainId =
        resolvedNetwork != null
            ? networkDefinitions[resolvedNetwork].id
            : undefined;

    const { data: allowedActions, error: allowedActionsError } =
        useAllAllowedActions(
            {
                urlParams: {
                    network: hostDao?.network as Network,
                    pluginAddress: processPluginAddress ?? '',
                },
                chainId: composerChainId,
            },
            { enabled: hostDao != null && isActionsRestricted },
        );

    // The composer reads the allowlist on mount only and treats an undefined list as "every action is
    // allowed", therefore it must not be rendered before the allowed actions of the process resolve.
    const isLoadingAllowedActions =
        isActionsRestricted && allowedActions == null;

    const [prepareActions, setPrepareActions] =
        useState<PrepareProposalActionMap>({});
    const [isPreparing, setIsPreparing] = useState(false);
    const [hasPrepareError, setHasPrepareError] = useState(false);

    const addPrepareAction = useCallback(
        (type: string, prepareAction: PrepareProposalActionFunction) =>
            setPrepareActions((current) => ({
                ...current,
                [type]: prepareAction,
            })),
        [],
    );

    const contextValues = useMemo(
        () => ({ prepareActions, addPrepareAction }),
        [prepareActions, addPrepareAction],
    );

    const methods = useForm<INestedActionsFormData>({
        mode: 'onChange',
        defaultValues: { actions: initialActions },
    });
    const {
        reset,
        handleSubmit,
        formState: { isDirty },
    } = methods;

    const requiresDecoding =
        initialActions.length > 0 &&
        initialActions.every((action) => action.inputData == null);

    const [isDecoding, setIsDecoding] = useState(requiresDecoding);
    const [hasDecodeError, setHasDecodeError] = useState(false);

    // To make sure decoding is run only once
    const hasDecodingStartedRef = useRef(false);

    useEffect(() => {
        if (!requiresDecoding || hasDecodingStartedRef.current) {
            return;
        }

        if (hostDao == null) {
            return;
        }

        hasDecodingStartedRef.current = true;

        const decodeInitialActions = async () => {
            try {
                invariant(
                    resolvedNetwork != null,
                    'decodeInitialActions: resolvedNetwork not found',
                );

                const decodedActions =
                    await proposalActionsImportExportUtils.decodeActions(
                        initialActions.map(({ to, value, data }) => ({
                            to,
                            value,
                            data,
                        })),
                        resolvedNetwork,
                        crossChainNetwork ? undefined : hostDao,
                    );

                reset({
                    actions: crossChainNetwork
                        ? decodedActions
                        : decodedActions.map(
                              (action) =>
                                  ({
                                      ...action,
                                      daoId: hostDaoId,
                                  }) as IProposalActionData,
                          ),
                });
            } catch (error) {
                monitoringUtils.logError(error, {
                    context: {
                        hostDaoId,
                        crossChainNetwork,
                        message: 'Failed to decode the nested proposal actions',
                    },
                });
                setHasDecodeError(true);
            } finally {
                setIsDecoding(false);
            }
        };

        void decodeInitialActions();
    }, [
        hostDao,
        hostDaoId,
        crossChainNetwork,
        resolvedNetwork,
        initialActions,
        requiresDecoding,
        reset,
    ]);

    const isLoadingActions = isDecoding || isLoadingAllowedActions;
    // Both the decoding and the allowed actions wait for the host DAO, so the loading never ends without it.
    const hasLoadError =
        (hostDao == null && isHostDaoError) ||
        (isLoadingAllowedActions && allowedActionsError != null);
    // Not disabled by invalid actions: Save is a submit, which shows their errors and scrolls to the first.
    const isSaveDisabled = isLoadingActions || isPreparing || !isDirty;

    const handleClose = () => close(location.id);

    const saveActions = async ({ actions }: INestedActionsFormData) => {
        setHasPrepareError(false);
        setIsPreparing(true);

        try {
            const preparedActions =
                await proposalActionPreparationUtils.prepareActions({
                    actions,
                    prepareActions,
                });

            onSubmit(preparedActions);
            handleClose();
        } catch (error) {
            monitoringUtils.logError(error, {
                context: {
                    hostDaoId,
                    crossChainNetwork,
                    message: 'Failed to prepare the nested proposal actions',
                },
            });
            setHasPrepareError(true);
        } finally {
            setIsPreparing(false);
        }
    };

    // A submit: with invalid actions it shows their errors and scrolls to the first, inside this dialog only (the page
    // under it has actions named the same).
    const handleSave = (event: MouseEvent<HTMLButtonElement>) => {
        const dialog =
            event.currentTarget.closest('[role="dialog"]') ?? document;
        void handleSubmit(saveActions, (errors) =>
            formErrorUtils.focusFirstError(errors, dialog),
        )();
    };

    return (
        <FormProvider {...methods}>
            <CreateProposalFormProvider value={contextValues}>
                <Dialog.Header
                    description={t(
                        'app.governance.nestedActionsDialog.description',
                    )}
                    onClose={handleClose}
                    title={t('app.governance.nestedActionsDialog.title')}
                />
                <Dialog.Content className="flex flex-col gap-group pt-inset-surface-flat--fixed-8 pb-inset-surface-wide">
                    {isLoadingActions && hasLoadError ? (
                        <AlertInline
                            message={t(
                                'app.governance.createProposalForm.actions.loadError',
                            )}
                            variant="critical"
                        />
                    ) : isLoadingActions ? (
                        <AlertInline
                            message={t(
                                isDecoding
                                    ? 'app.governance.nestedActionsDialog.decoding'
                                    : 'app.governance.nestedActionsDialog.loadingAllowedActions',
                            )}
                            variant="info"
                        />
                    ) : (
                        <ProposalActionsEditor
                            account={crossChainAccount ?? daoAccount}
                            allowedActions={allowedActions}
                            excludeActionTypes={excludeActionTypes}
                            hasLoadError={hasAccountError}
                            initialOnlyShowAuthorizedActions={
                                // The composer remounts with the dialog, so the switch would come back
                                // on at every open and hide the actions already being edited. Rough
                                // heuristic: start it off when nothing is authorized but there is
                                // something to show. Undefined everywhere else, to keep the
                                // composer's own default.
                                initialActions.length > 0 &&
                                allowedActions?.length === 0
                                    ? false
                                    : undefined
                            }
                        />
                    )}
                    {hasDecodeError && (
                        <AlertInline
                            message={t(
                                'app.governance.nestedActionsDialog.decodeError',
                            )}
                            variant="critical"
                        />
                    )}
                    {hasPrepareError && (
                        <AlertInline
                            message={t(
                                'app.governance.nestedActionsDialog.prepareError',
                            )}
                            variant="critical"
                        />
                    )}
                </Dialog.Content>
                <Dialog.Footer
                    primaryAction={{
                        label: t('app.governance.nestedActionsDialog.save'),
                        disabled: isSaveDisabled,
                        isLoading: isPreparing,
                        onClick: handleSave,
                    }}
                    variant="wizard"
                />
            </CreateProposalFormProvider>
        </FormProvider>
    );
};
