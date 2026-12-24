'use client';

import {
    AlertInline,
    addressUtils,
    Button,
    IconType,
    invariant,
    type ProposalActionComponent,
    Switch,
} from '@aragon/gov-ui-kit';
import classNames from 'classnames';
import {
    type ChangeEvent,
    type DragEvent,
    useEffect,
    useRef,
    useState,
} from 'react';
import { flushSync } from 'react-dom';
import {
    type IDaoPermission,
    type Network,
    useDao,
} from '@/shared/api/daoService';
import { useDialogContext } from '@/shared/components/dialogProvider';
import {
    autocompleteMenuFooterHeight,
    autocompleteMenuListMaxHeight,
    type IAutocompleteInputGroup,
} from '@/shared/components/forms/autocompleteInput';
import { useTranslations } from '@/shared/components/translationsProvider';
import type { IAllowedAction } from '../../../api/executeSelectorsService';
import {
    type IProposalAction,
    ProposalActionType,
} from '../../../api/governanceService';
import type { ISmartContractAbi } from '../../../api/smartContractService';
import { GovernanceDialogId } from '../../../constants/governanceDialogId';
import type { IVerifySmartContractDialogParams } from '../../../dialogs/verifySmartContractDialog';
import type { IWalletConnectActionDialogParams } from '../../../dialogs/walletConnectActionDialog';
import {
    type IDecodedActionsAccount,
    proposalActionsImportExportUtils,
} from '../../../utils/proposalActionsImportExportUtils';
import { ActionsMoreMenu } from '../../actionsMoreMenu';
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
     * If true, hides the WalletConnect entry of the search.
     */
    hideWalletConnect?: boolean;
    /**
     * How the composer opens its search: a dashed zone that also takes a dropped file of actions, or a plain button,
     * for a composer that picks actions rather than adding them (no file upload or drop, and no allowed-actions
     * switch: leave `allowedActions` unset with it).
     * @default zone
     */
    layout?: 'zone' | 'button';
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

// The open search: the input, the menu's top padding, its list at most and its key footer.
const openSearchHeight = `calc(var(--guk-space-height-control-lg) + var(--guk-space-y-inset-tight--fixed-4) + ${(
    autocompleteMenuListMaxHeight + autocompleteMenuFooterHeight
).toString()}px)`;

// A file that is not JSON, or a drop that is not a file.
const invalidFileKey =
    'app.governance.createProposalForm.actionsImportExport.errors.invalidJSON';

// Share of the open search brought into view: the rest of the view keeps the last action above it, with its menu.
const revealedSearchShare = 0.8;

// The nearest ancestor that scrolls (the dialog the search sits in), else the window.
const getScrollContainer = (element: HTMLElement): HTMLElement | Window => {
    let parent = element.parentElement;

    while (parent != null) {
        const { overflowY } = window.getComputedStyle(parent);
        const scrolls =
            /(auto|scroll|overlay)/.test(overflowY) &&
            parent.scrollHeight > parent.clientHeight;

        if (scrolls) {
            return parent;
        }

        parent = parent.parentElement;
    }

    return window;
};

// Scrolls down only as far as needed for most of the search to show, never past its top: a full search with room
// under it would push the last action out of view.
const revealSearch = (search: HTMLElement, behavior: ScrollBehavior) => {
    const container = getScrollContainer(search);
    const view =
        container === window
            ? { top: 0, bottom: window.innerHeight }
            : (container as HTMLElement).getBoundingClientRect();
    const { top, bottom, height } = search.getBoundingClientRect();

    const offset = Math.min(
        bottom - height * (1 - revealedSearchShare) - view.bottom,
        top - view.top,
    );

    if (offset > 0) {
        container.scrollBy({ top: offset, behavior });
    }
};

export const ActionComposer: React.FC<IActionComposerProps> = (props) => {
    const {
        daoId,
        network,
        onAddAction,
        excludeActionTypes,
        hideWalletConnect = false,
        layout = 'zone',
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
    const addActionButtonRef = useRef<HTMLButtonElement | null>(null);
    const searchRef = useRef<HTMLDivElement | null>(null);

    const [displayActionComposer, setDisplayActionComposer] = useState(false);
    const [onlyShowAuthorizedActions, setOnlyShowAuthorizedActions] = useState(
        initialOnlyShowAuthorizedActions,
    );
    const [uploadError, setUploadError] = useState<string | null>(null);
    const [isUploadLoading, setIsUploadLoading] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const [isFileOverPage, setIsFileOverPage] = useState(false);
    // Read by screen readers as the search stays open after an action is added; `id` makes a repeat be read again.
    const [addedMessage, setAddedMessage] = useState<{
        id: number;
        text: string;
    }>();

    // Each request scrolls the open search into view within its scroll container (the window, or the dialog it sits
    // in), only as far as needed: made when it opens and after each action added, which pushes it down.
    const [revealRequest, setRevealRequest] = useState(0);
    const requestReveal = () => {
        if (layout === 'zone') {
            setRevealRequest((previous) => previous + 1);
        }
    };

    useEffect(() => {
        if (revealRequest === 0) {
            return;
        }

        const reducedMotion =
            typeof window.matchMedia === 'function' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        // One frame later, after the menu has scrolled its active item into view, so that scroll cannot stop this one.
        const frame = window.requestAnimationFrame(() => {
            if (searchRef.current != null) {
                revealSearch(
                    searchRef.current,
                    reducedMotion ? 'auto' : 'smooth',
                );
            }
        });

        return () => window.cancelAnimationFrame(frame);
    }, [revealRequest]);

    // Kept outside the composer state as the composer unmounts with the dialog hosting it, which
    // would otherwise drop the imported contracts on every close of the nested actions dialog.
    const { abis: importedContractAbis, addAbi: addImportedContractAbi } =
        useImportedContractAbis(resolvedNetwork);

    const handleAddAction = () => {
        setUploadError(null);
        // The open search scrolls itself to the centre: the browser's own scroll to the focus would jump first.
        autocompleteInputRef.current?.focus({ preventScroll: true });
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

    // Keeps the `meta` set by `decodeActions` (e.g. the token-voting plugin of a mint), the basic views read it: it is
    // not typed on the decoded actions, hence the assertion. The value stays a decimal string, as the actions views
    // expect: `BigInt` normalises a hex value of the file and rejects a non-integer one.
    const handleImportActions = (actions: IProposalAction[]) => {
        const parsedActions = actions.map(
            (action) =>
                ({
                    ...action,
                    value: BigInt(action.value).toString(),
                    daoId,
                }) as IProposalActionData,
        );
        onAddAction(parsedActions);
    };

    // Reads a file of actions, picked through Upload or dropped on the zone, and adds them.
    const importFile = async (file: File) => {
        invariant(
            resolvedNetwork != null,
            'importFile: `resolvedNetwork` not found',
        );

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
            setUploadError(t(invalidFileKey));
        } finally {
            setIsUploadLoading(false);
        }
    };

    const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = '';

        if (file != null) {
            void importFile(file);
        }
    };

    const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        setIsDragging(!isUploadLoading);
    };

    const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
            setIsDragging(false);
        }
    };

    // Only the first file is read; a drop with no file, such as text, is not a file of actions.
    const handleDrop = (event: DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        setIsDragging(false);

        if (isUploadLoading) {
            return;
        }

        const file = event.dataTransfer.files.item(0);

        if (file == null) {
            setUploadError(t(invalidFileKey));
            return;
        }

        void importFile(file);
    };

    const triggerFileUpload = () => {
        fileUploadInputRef.current?.click();
    };

    const handleItemSelected = (
        action: IActionComposerInputItem,
        inputValue: string,
    ) => {
        const { id, name, defaultValue, meta } = action;
        setUploadError(null);

        if (defaultValue != null) {
            // A transfer to the address in the search starts with that recipient, which the user can still change.
            const isTransferToAddress = id === ActionItemId.TRANSFER_TO_ADDRESS;
            const value = isTransferToAddress
                ? {
                      ...defaultValue,
                      receiver: {
                          address: addressUtils.getChecksum(inputValue.trim()),
                      },
                  }
                : defaultValue;
            const addedName = isTransferToAddress
                ? t(
                      `app.governance.actionComposer.nativeItem.${ProposalActionType.TRANSFER}`,
                  )
                : name;

            // removed custom action id with crypto.randomUUID(), because it messes the internal RFH id!
            onAddAction([{ ...value, daoId, meta }]);
            requestReveal();
            setAddedMessage((previous) => ({
                id: (previous?.id ?? 0) + 1,
                text: t('app.governance.actionComposer.actionAdded', {
                    name: addedName,
                }),
            }));
        } else if (id === ActionItemId.ADD_CONTRACT) {
            handleVerifySmartContract(inputValue);
        } else if (id === ActionItemId.CONNECT_APP) {
            displayWalletConnectDialog();
        } else if (id === ActionItemId.UPLOAD_ACTIONS) {
            triggerFileUpload();
        }
    };

    const isZone = layout === 'zone';

    const shouldRenderDropdown =
        onDownloadActions != null && onRemoveAllActions != null && hasActions;

    const shouldRenderWalletConnect =
        executorAddress != null &&
        resolvedNetwork != null &&
        !hideWalletConnect &&
        !onlyShowAuthorizedActions;

    // A file of actions can be uploaded or dropped on the zone. Like WalletConnect, it is off while only the allowed
    // actions show.
    const canImport = isZone && !onlyShowAuthorizedActions;

    // Without an allowlist there is nothing to restrict the offering to, so the switch would be a no-op.
    const shouldRenderAuthorizedSwitch = allowedActions != null;

    // A file dropped next to the zone would replace the page and lose the draft: the browser may not open it.
    useEffect(() => {
        if (!isZone) {
            return;
        }

        const preventFileOpen = (event: globalThis.DragEvent) => {
            const isFile = event.dataTransfer?.types.includes('Files') ?? false;

            if (!isFile || event.defaultPrevented) {
                return;
            }

            event.preventDefault();

            if (event.dataTransfer != null) {
                event.dataTransfer.dropEffect = 'none';
            }
        };

        window.addEventListener('dragover', preventFileOpen);
        window.addEventListener('drop', preventFileOpen);

        return () => {
            window.removeEventListener('dragover', preventFileOpen);
            window.removeEventListener('drop', preventFileOpen);
        };
    }, [isZone]);

    // While a file is dragged anywhere over the page, the zone shows it takes one: its border turns dashed.
    // Each element entered and left fires its own event, so a count tells when the file has left the page.
    useEffect(() => {
        if (!canImport) {
            return;
        }

        let depth = 0;
        const isFileDrag = (event: globalThis.DragEvent) =>
            event.dataTransfer?.types.includes('Files') ?? false;

        const handleEnter = (event: globalThis.DragEvent) => {
            if (isFileDrag(event)) {
                depth += 1;
                setIsFileOverPage(true);
            }
        };
        const handleLeave = (event: globalThis.DragEvent) => {
            if (isFileDrag(event)) {
                depth = Math.max(depth - 1, 0);
                setIsFileOverPage(depth > 0);
            }
        };
        const handleEnd = () => {
            depth = 0;
            setIsFileOverPage(false);
        };

        window.addEventListener('dragenter', handleEnter);
        window.addEventListener('dragleave', handleLeave);
        window.addEventListener('drop', handleEnd);
        window.addEventListener('dragend', handleEnd);

        return () => {
            window.removeEventListener('dragenter', handleEnter);
            window.removeEventListener('dragleave', handleLeave);
            window.removeEventListener('drop', handleEnd);
            window.removeEventListener('dragend', handleEnd);
            setIsFileOverPage(false);
        };
    }, [canImport]);

    // A closed search is hidden, so a focus it still holds (after Esc, or an entry that opens something else) goes
    // back to "Add action", shown again synchronously to take it.
    const handleOpenChange = (isOpen: boolean) => {
        const hasFocus =
            document.activeElement === autocompleteInputRef.current;
        const isOpening = isOpen && !displayActionComposer;
        flushSync(() => setDisplayActionComposer(isOpen));

        if (isOpening) {
            requestReveal();
        }

        if (!isOpen && hasFocus) {
            addActionButtonRef.current?.focus();
        }
    };

    const entryItems: IActionComposerInputItem[] = [
        ...(shouldRenderWalletConnect
            ? [
                  {
                      id: ActionItemId.CONNECT_APP,
                      name: t(
                          `app.governance.actionComposer.customItem.${ActionItemId.CONNECT_APP}`,
                      ),
                      icon: IconType.BLOCKCHAIN_WALLETCONNECT,
                      closesMenu: true,
                  },
              ]
            : []),
        ...(canImport
            ? [
                  {
                      id: ActionItemId.UPLOAD_ACTIONS,
                      name: t(
                          `app.governance.actionComposer.customItem.${ActionItemId.UPLOAD_ACTIONS}`,
                      ),
                      icon: IconType.WITHDRAW,
                      closesMenu: true,
                      // One file at a time.
                      hidden: isUploadLoading,
                  },
              ]
            : []),
    ];

    const addActionLabel = t('app.governance.actionComposer.addAction');

    // Small screens have no file to drop, so their help line does not offer it.
    const renderHelpText = () => {
        if (isDragging) {
            return t('app.governance.actionComposer.zone.dropping');
        }

        const help = t('app.governance.actionComposer.zone.help');

        if (!canImport) {
            return help;
        }

        return (
            <>
                <span className="md:hidden">{help}</span>
                <span className="hidden md:inline">
                    {t('app.governance.actionComposer.zone.helpWithDrop')}
                </span>
            </>
        );
    };

    const renderStatus = () => (
        <>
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
        </>
    );

    const renderDropdown = () => (
        <ActionsMoreMenu
            hasPinErrors={hasPinErrors}
            isPinning={isPinning}
            onDownloadActions={onDownloadActions!}
            onRemoveAllActions={onRemoveAllActions!}
        />
    );

    // With no actions, a large zone in place of the empty list; with actions, a slim row as the list's next item, with
    // the More menu under it. The zone looks like the kit's secondary button: a solid border, dashed while a file is
    // dragged anywhere over the page, with the accent background while it is over the zone. Its ghost "Add action" label
    // stretches its hit area over the whole zone. Either size becomes the search when opened.
    const renderZone = () => (
        <div className="flex flex-col gap-related">
            {shouldRenderAuthorizedSwitch && (
                <Switch
                    checked={onlyShowAuthorizedActions}
                    className="self-end"
                    inlineLabel={t(
                        'app.governance.actionComposer.authorizedSwitchLabel',
                    )}
                    onCheckedChanged={setOnlyShowAuthorizedActions}
                />
            )}
            {/* The import messages sit under the zone, the way a form field shows its error. */}
            <div className="flex flex-col gap-related--8-12">
                <div
                    className={classNames(
                        'relative flex flex-col items-center justify-center rounded-xl border transition-[background-color,border-color,box-shadow] duration-150',
                        hasActions
                            ? 'min-h-control-lg px-inset-surface'
                            : // The design's zone height (app.css .action-dropzone--lg): no size token.
                              'min-h-[216px] gap-tight px-inset-surface-wide py-inset-surface-wide text-center',
                        isFileOverPage || isDragging
                            ? 'border-dashed'
                            : 'border-solid',
                        isDragging
                            ? 'shadow-accent-default border-accent-active bg-accent-hover-inverse'
                            : 'shadow-accent-sm hover:shadow-accent-default border-accent-default bg-accent-default-inverse hover:border-accent-hover hover:bg-accent-hover-inverse active:border-accent-active active:bg-accent-active-inverse active:shadow-none',
                    )}
                    data-testid="action-composer-zone"
                    {...(canImport && {
                        onDragEnter: handleDragOver,
                        onDragOver: handleDragOver,
                        onDragLeave: handleDragLeave,
                        onDrop: handleDrop,
                    })}
                >
                    <Button
                        className="!static !bg-transparent after:absolute after:inset-0 after:rounded-xl"
                        iconLeft={IconType.PLUS}
                        onClick={handleAddAction}
                        ref={addActionButtonRef}
                        size="md"
                        variant="ghost"
                    >
                        {addActionLabel}
                    </Button>
                    {!hasActions && (
                        <p
                            className={classNames(
                                // The design's help line measure (app.css .action-dropzone__help).
                                'max-w-[420px] type-supporting--compact-detail',
                                isDragging
                                    ? 'text-accent-default'
                                    : 'text-surface-secondary',
                            )}
                        >
                            {renderHelpText()}
                        </p>
                    )}
                </div>
                {renderStatus()}
            </div>
            {shouldRenderDropdown && (
                <div className="flex justify-end">{renderDropdown()}</div>
            )}
        </div>
    );

    // A plain button, for a composer that picks rather than adds actions: no zone, no file.
    const renderButton = () => (
        <div className="flex items-center justify-between gap-related">
            <Button
                iconLeft={IconType.PLUS}
                onClick={handleAddAction}
                ref={addActionButtonRef}
                size="md"
                variant="primary"
            >
                {addActionLabel}
            </Button>
            {shouldRenderDropdown && renderDropdown()}
        </div>
    );

    const isZoneOpen = isZone && displayActionComposer;

    return (
        <>
            <div className={classNames({ hidden: displayActionComposer })}>
                {isZone ? renderZone() : renderButton()}
            </div>
            {canImport && (
                <input
                    accept="application/json,.json"
                    aria-label={t(
                        `app.governance.actionComposer.customItem.${ActionItemId.UPLOAD_ACTIONS}`,
                    )}
                    className="hidden"
                    onChange={handleFileChange}
                    ref={fileUploadInputRef}
                    tabIndex={-1}
                    type="file"
                />
            )}
            <div
                className={classNames({
                    'origin-top animate-action-zone-open motion-reduce:animate-none':
                        isZoneOpen,
                })}
                data-testid="action-composer-search"
                ref={searchRef}
                // The open search takes the zone's place and reserves the room of its input and whole menu, so the menu
                // never runs over the page footer and nothing moves while it stays open.
                style={isZoneOpen ? { minHeight: openSearchHeight } : undefined}
            >
                <ActionComposerInput
                    accountAddress={accountAddress}
                    allowedActions={
                        onlyShowAuthorizedActions ? allowedActions : undefined
                    }
                    daoId={daoId}
                    entryItems={entryItems}
                    excludeActionTypes={excludeActionTypes}
                    importedContractAbis={importedContractAbis}
                    nativeGroups={groups}
                    nativeItems={items}
                    onActionSelected={handleItemSelected}
                    onOpenChange={handleOpenChange}
                    ref={autocompleteInputRef}
                    wrapperClassName={classNames('transition-none', {
                        '!sr-only': !displayActionComposer,
                    })}
                />
            </div>
            <p aria-live="polite" className="sr-only">
                {addedMessage && (
                    <span key={addedMessage.id}>{addedMessage.text}</span>
                )}
            </p>
        </>
    );
};
