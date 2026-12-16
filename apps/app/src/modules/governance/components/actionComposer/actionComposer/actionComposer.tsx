'use client';

import {
    AlertInline,
    Button,
    Dropdown,
    IconType,
    invariant,
    type ProposalActionComponent,
    Switch,
} from '@aragon/gov-ui-kit';
import classNames from 'classnames';
import { useRef, useState } from 'react';
import {
    type IDaoPermission,
    type Network,
    useDao,
} from '@/shared/api/daoService';
import { useDialogContext } from '@/shared/components/dialogProvider';
import type { IAutocompleteInputGroup } from '@/shared/components/forms/autocompleteInput';
import { useTranslations } from '@/shared/components/translationsProvider';
import type { IAllowedAction } from '../../../api/executeSelectorsService';
import type { IProposalAction } from '../../../api/governanceService';
import type { ISmartContractAbi } from '../../../api/smartContractService';
import { GovernanceDialogId } from '../../../constants/governanceDialogId';
import type { IVerifySmartContractDialogParams } from '../../../dialogs/verifySmartContractDialog';
import type { IWalletConnectActionDialogParams } from '../../../dialogs/walletConnectActionDialog';
import {
    type IDecodedActionsAccount,
    proposalActionsImportExportUtils,
} from '../../../utils/proposalActionsImportExportUtils';
import type { IProposalActionData } from '../../createProposalForm';
import { useImportedContractAbis } from '../../importedContractAbisProvider';
import {
    ActionComposerInput,
    type IActionComposerInputItem,
    type IActionComposerInputProps,
} from '../actionComposerInput';
import { actionComposerUtils } from '../actionComposerUtils';
import { ActionItemId } from '../actionComposerUtils.api';

/**
 * Actions the composer offers for the account the actions are executed from, e.g. the owner actions of a Safe.
 */
export interface IActionComposerAccountActions {
    /**
     * Composer items of the account actions.
     */
    items: IActionComposerInputItem[];
    /**
     * Composer groups the account action items belong to.
     */
    groups: IAutocompleteInputGroup[];
    /**
     * Components rendering the account actions in edit mode, keyed by action type.
     */
    components: Record<string, ProposalActionComponent<IProposalActionData>>;
}

export interface IActionComposerProps
    extends Pick<IActionComposerInputProps, 'excludeActionTypes'> {
    /**
     * ID of the DAO. When omitted the composer runs in network-only mode, outside DAO context.
     * No DAO-, plugin- or permission-specific actions are offered and only the decoded action view is supported.
     * Either `daoId` or `network` must be set.
     */
    daoId?: string;
    /**
     * Network to build network-scoped actions for. Falls back to the DAO network when `daoId` is set.
     */
    network?: Network;
    /**
     * Callback called when an action is added.
     * @param value - single action or array of actions to be added.
     */
    onAddAction: (value: IProposalActionData[]) => void;
    /**
     * If true, hides the WalletConnect button.
     */
    hideWalletConnect?: boolean;
    /**
     * Address of the account the actions are executed from outside DAO context, e.g. a Safe. Offers the transfer
     * action from this account and connects WalletConnect dApps to it. In DAO context the DAO is that account.
     */
    accountAddress?: string;
    /**
     * Actions of the account the actions are executed from, offered next to the DAO actions.
     */
    accountActions?: Pick<IActionComposerAccountActions, 'items' | 'groups'>;
    /**
     * Allowed actions to show instead of default actions. An empty list restricts the composer to no
     * action at all, leave it undefined to offer every action. Only read on mount, so it must be
     * resolved before the composer is rendered. The authorized-actions switch is only shown when set.
     */
    allowedActions?: IAllowedAction[];
    /**
     * Whether there are actions to manage (for download/remove dropdown visibility).
     */
    hasActions?: boolean;
    /**
     * Callback triggered when the user downloads all actions.
     */
    onDownloadActions?: () => void;
    /**
     * Granted permissions for DAO.
     */
    daoPermissions?: IDaoPermission[];
    /**
     * Callback called when all actions should be removed.
     */
    onRemoveAllActions?: () => void;
    /**
     * Whether metadata actions are currently being pinned.
     * When true, the download button will show loading state.
     */
    isPinning?: boolean;
    /**
     * Whether there are pinning errors.
     * When true, shows retry option in dropdown.
     */
    hasPinErrors?: boolean;
    /**
     * Initial state of the authorized-actions switch, read on mount only. The user can toggle the
     * switch freely afterwards, so this restricts nothing on its own - `allowedActions` is what
     * narrows the offering. Defaults to `allowedActions != null`; leave it undefined to keep that
     * default and only set it where the switch state cannot survive, i.e. the nested actions dialog,
     * which remounts the composer on every open.
     */
    initialOnlyShowAuthorizedActions?: boolean;
}

export const ActionComposer: React.FC<IActionComposerProps> = (props) => {
    const {
        daoId,
        network,
        onAddAction,
        excludeActionTypes,
        hideWalletConnect = false,
        accountAddress,
        accountActions,
        allowedActions,
        hasActions = false,
        onDownloadActions,
        daoPermissions,
        onRemoveAllActions,
        isPinning = false,
        hasPinErrors = false,
        // An empty list means nothing is authorized, only an undefined list means unrestricted, so the
        // callers must leave it undefined when no plugin restricts the actions.
        initialOnlyShowAuthorizedActions = allowedActions != null,
    } = props;

    invariant(
        daoId != null || network != null,
        'ActionComposer: either daoId or network must be set.',
    );

    const daoUrlParams = { id: daoId ?? '' };
    const { data: dao } = useDao(
        { urlParams: daoUrlParams },
        { enabled: daoId != null },
    );

    const resolvedNetwork = network ?? dao?.network;
    const executorAddress = accountAddress ?? dao?.address;

    // Outside DAO context the account runs the actions, so the decoded transfers it brings in (imported or through
    // WalletConnect) get their basic view, sent from it.
    const decodedActionsAccount: IDecodedActionsAccount | undefined =
        daoId == null && accountAddress != null && resolvedNetwork != null
            ? { network: resolvedNetwork, address: accountAddress }
            : undefined;

    const { t } = useTranslations();
    const { open } = useDialogContext();

    const daoActions = actionComposerUtils.getDaoActions({
        dao,
        permissions: daoPermissions,
        t,
    });
    const items = [...daoActions.items, ...(accountActions?.items ?? [])];
    const groups = [...daoActions.groups, ...(accountActions?.groups ?? [])];

    const autocompleteInputRef = useRef<HTMLInputElement | null>(null);
    const fileUploadInputRef = useRef<HTMLInputElement | null>(null);

    const [displayActionComposer, setDisplayActionComposer] = useState(false);
    const [onlyShowAuthorizedActions, setOnlyShowAuthorizedActions] = useState(
        initialOnlyShowAuthorizedActions,
    );
    const [uploadError, setUploadError] = useState<string | null>(null);
    const [isUploadLoading, setIsUploadLoading] = useState(false);

    // Kept outside the composer state as the composer unmounts with the dialog hosting it, which
    // would otherwise drop the imported contracts on every close of the nested actions dialog.
    const { abis: importedContractAbis, addAbi: addImportedContractAbi } =
        useImportedContractAbis(resolvedNetwork);

    const handleAddAction = () => {
        setUploadError(null);
        autocompleteInputRef.current?.focus();
    };

    const handleAbiSubmit = (abi: ISmartContractAbi) => {
        addImportedContractAbi(abi);
        handleAddAction();
    };

    const handleVerifySmartContract = (initialValue?: string) => {
        invariant(
            resolvedNetwork != null,
            'handleVerifySmartContract: `resolvedNetwork` not found',
        );

        const params: IVerifySmartContractDialogParams = {
            network: resolvedNetwork,
            onSubmit: handleAbiSubmit,
            initialValue,
        };
        open(GovernanceDialogId.VERIFY_SMART_CONTRACT, {
            params,
            stack: true,
        });
    };

    const handleAddWalletConnectActions = (actions: IProposalAction[]) => {
        // Normalized like imported actions: the basic views expect their own shape (e.g. a transfer with a raw amount
        // to format once its decimals are known). Added as decoded, a transfer would re-encode the dApp's calldata from
        // the raw amount at 18 decimals. The `meta` set by the normalizer (e.g. the token-voting plugin of a mint) is
        // kept, the basic views read it.
        const parsedActions = proposalActionsImportExportUtils
            .normalizeDecodedActions(actions, dao, decodedActionsAccount)
            .map((action) => ({ ...action, daoId }) as IProposalActionData);
        onAddAction(parsedActions);
    };

    const displayWalletConnectDialog = () => {
        invariant(
            executorAddress != null && resolvedNetwork != null,
            'displayWalletConnectDialog: account address and network are required for WalletConnect dialog',
        );

        setUploadError(null);
        const params: IWalletConnectActionDialogParams = {
            onAddActionsClick: handleAddWalletConnectActions,
            address: executorAddress,
            network: resolvedNetwork,
        };
        open(GovernanceDialogId.WALLET_CONNECT_ACTION, { params, stack: true });
    };

    // Keeps the `meta` set by `decodeActions` (e.g. the token-voting plugin of a mint), the basic views read it.
    const handleImportActions = (actions: IProposalAction[]) => {
        const parsedActions = actions.map(
            (action) =>
                ({
                    ...action,
                    value: BigInt(action.value),
                    daoId,
                }) as unknown as IProposalActionData,
        );
        onAddAction(parsedActions);
    };

    const handleDirectFileUpload = async (
        event: React.ChangeEvent<HTMLInputElement>,
    ) => {
        invariant(
            resolvedNetwork != null,
            'handleDirectFileUpload: `resolvedNetwork` not found',
        );

        const file = event.target.files?.[0];
        if (!file) {
            return;
        }

        setUploadError(null);
        setIsUploadLoading(true);

        try {
            const fileContent =
                await proposalActionsImportExportUtils.readFileAsText(file);
            const result =
                proposalActionsImportExportUtils.validateAndParseActions(
                    fileContent,
                );

            if (result.success && result.actions) {
                const decodedActions =
                    await proposalActionsImportExportUtils.decodeActions(
                        result.actions,
                        resolvedNetwork,
                        dao,
                        decodedActionsAccount,
                    );

                handleImportActions(decodedActions);
                setUploadError(null);
            } else if (result.errorKey) {
                setUploadError(t(result.errorKey));
            }
        } catch {
            setUploadError(
                t(
                    'app.governance.createProposalForm.actionsImportExport.errors.invalidJSON',
                ),
            );
        } finally {
            setIsUploadLoading(false);
        }

        event.target.value = '';
    };

    const triggerFileUpload = () => {
        fileUploadInputRef.current?.click();
    };

    const handleItemSelected = (
        action: IActionComposerInputItem,
        inputValue: string,
    ) => {
        const { id, defaultValue, meta } = action;

        if (defaultValue != null) {
            // removed custom action id with crypto.randomUUID(), because it messes the internal RFH id!
            onAddAction([{ ...defaultValue, daoId, meta }]);
        } else if (id === ActionItemId.ADD_CONTRACT) {
            handleVerifySmartContract(inputValue);
        }
    };

    const handleDownloadActions = () => {
        if (!onDownloadActions) {
            return;
        }

        onDownloadActions();
    };

    const handleRemoveAllActions = () => {
        if (!onRemoveAllActions) {
            return;
        }

        onRemoveAllActions();
    };

    const shouldRenderDropdown =
        onDownloadActions != null && onRemoveAllActions != null;

    const shouldRenderWalletConnect =
        executorAddress != null &&
        resolvedNetwork != null &&
        !hideWalletConnect &&
        !onlyShowAuthorizedActions;

    const shouldRenderUpload = !onlyShowAuthorizedActions;

    // Without an allowlist there is nothing to restrict the offering to, so the switch would be a no-op.
    const shouldRenderAuthorizedSwitch = allowedActions != null;

    return (
        <>
            <div
                className={classNames('flex flex-col gap-related', {
                    hidden: displayActionComposer,
                })}
            >
                <div className="flex flex-col items-center justify-between gap-related md:flex-row">
                    <div className="flex w-full flex-col gap-y-related--fixed-8 md:flex-row md:gap-x-related">
                        <Button
                            iconLeft={IconType.PLUS}
                            onClick={handleAddAction}
                            size="md"
                            variant="primary"
                        >
                            {t(
                                'app.governance.actionComposer.addAction.default',
                            )}
                        </Button>
                        {shouldRenderWalletConnect && (
                            <Button
                                iconRight={IconType.BLOCKCHAIN_WALLETCONNECT}
                                onClick={displayWalletConnectDialog}
                                size="md"
                                variant="secondary"
                            >
                                {t(
                                    'app.governance.actionComposer.addAction.walletConnect',
                                )}
                            </Button>
                        )}
                        {shouldRenderUpload && (
                            <>
                                <Button
                                    iconLeft={IconType.WITHDRAW}
                                    onClick={triggerFileUpload}
                                    size="md"
                                    variant={
                                        uploadError ? 'critical' : 'tertiary'
                                    }
                                >
                                    {t(
                                        'app.governance.createProposalForm.actionsImportExport.importButton',
                                    )}
                                </Button>

                                <input
                                    accept=".json"
                                    className="hidden"
                                    onChange={handleDirectFileUpload}
                                    ref={fileUploadInputRef}
                                    type="file"
                                />
                            </>
                        )}
                    </div>
                    <div className="flex w-full shrink-0 flex-row items-center justify-end gap-related md:w-auto">
                        {shouldRenderAuthorizedSwitch && (
                            <Switch
                                checked={onlyShowAuthorizedActions}
                                inlineLabel={t(
                                    'app.governance.actionComposer.authorizedSwitchLabel',
                                )}
                                onCheckedChanged={setOnlyShowAuthorizedActions}
                            />
                        )}
                        {shouldRenderDropdown && hasActions && (
                            <Dropdown.Container
                                constrainContentWidth={false}
                                customTrigger={
                                    <Button
                                        className="aspect-square w-fit shrink-0"
                                        iconLeft={IconType.DOTS_VERTICAL}
                                        size="md"
                                        variant="tertiary"
                                    />
                                }
                            >
                                {hasPinErrors ? (
                                    <>
                                        <Dropdown.Item
                                            disabled={isPinning}
                                            onClick={handleDownloadActions}
                                        >
                                            {isPinning
                                                ? t(
                                                      'app.governance.actionComposer.downloadPinning',
                                                  )
                                                : t(
                                                      'app.governance.actionComposer.retry',
                                                  )}
                                        </Dropdown.Item>
                                        <Dropdown.Item
                                            onClick={handleRemoveAllActions}
                                        >
                                            {t(
                                                'app.governance.actionComposer.removeAllActions',
                                            )}
                                        </Dropdown.Item>
                                    </>
                                ) : (
                                    <>
                                        <Dropdown.Item
                                            disabled={isPinning}
                                            onClick={handleDownloadActions}
                                        >
                                            {isPinning
                                                ? t(
                                                      'app.governance.actionComposer.downloadPinning',
                                                  )
                                                : t(
                                                      'app.governance.actionComposer.downloadAsJSON',
                                                  )}
                                        </Dropdown.Item>
                                        <Dropdown.Item
                                            onClick={handleRemoveAllActions}
                                        >
                                            {t(
                                                'app.governance.actionComposer.removeAllActions',
                                            )}
                                        </Dropdown.Item>
                                    </>
                                )}
                            </Dropdown.Container>
                        )}
                    </div>
                </div>
                {isUploadLoading && (
                    <AlertInline
                        message={t(
                            'app.governance.createProposalForm.actionsImportExport.uploadLoading',
                        )}
                        variant="info"
                    />
                )}
                {uploadError && (
                    <AlertInline message={uploadError} variant="critical" />
                )}
            </div>
            <ActionComposerInput
                accountAddress={accountAddress}
                allowedActions={
                    onlyShowAuthorizedActions ? allowedActions : undefined
                }
                daoId={daoId}
                excludeActionTypes={excludeActionTypes}
                importedContractAbis={importedContractAbis}
                nativeGroups={groups}
                nativeItems={items}
                onActionSelected={handleItemSelected}
                onOpenChange={setDisplayActionComposer}
                ref={autocompleteInputRef}
                wrapperClassName={classNames('transition-none', {
                    '!sr-only': !displayActionComposer,
                })}
            />
        </>
    );
};
