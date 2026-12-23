'use client';

import {
    AddressInput,
    AddressOutput,
    AlertCard,
    AlertInline,
    addressUtils,
    ChainEntityType,
    Dialog,
    ensUtils,
    type IAddressInputResolvedValue,
    InputContainer,
    InputText,
    invariant,
    Radio,
    RadioGroup,
    revealUnsafeCharacters,
    useBlockExplorer,
    ValueBox,
    validateName,
} from '@aragon/gov-ui-kit';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
import { useNameSuggestion } from '@/modules/addressBook/hooks/useNameSuggestion';
import { addressBookUtils } from '@/modules/addressBook/utils/addressBookUtils';
import type { Network } from '@/shared/api/daoService';
import {
    type IDialogComponentProps,
    useDialogContext,
} from '@/shared/components/dialogProvider';
import { NetworkInput } from '@/shared/components/forms/networkInput';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { useFormField } from '@/shared/hooks/useFormField';
import { networkUtils } from '@/shared/utils/networkUtils';
import { plausibleAnalyticsUtils } from '@/shared/utils/plausibleAnalyticsUtils';
import {
    type IWorkspace,
    type IWorkspaceAlias,
    useUpsertWorkspaceAlias,
    useWorkspace,
    useWorkspaceList,
    workspaceServiceKeys,
} from '../../api/workspaceService';
import { useWorkspaceAccountNames } from '../../hooks/useWorkspaceAccountText';
import { workspaceAliasUtils } from '../../utils/workspaceAliasUtils';

export interface IWorkspaceAliasDialogParams {
    /**
     * ID of the workspace whose address book is edited. Without it, as from the pencil on a page with no workspace,
     * the dialog saves to the only workspace, or asks which one when there are several.
     */
    workspaceId?: string;
    /**
     * Saved name to edit. Its address is fixed; changing its network moves it there.
     */
    alias?: IWorkspaceAlias;
    /**
     * Address to name, fixed in the form: set when the dialog opens from the edit button beside an address.
     */
    address?: string;
    /**
     * Network of the screen the address is on: the names the address already has there, and its explorer link.
     */
    chainId?: number;
    /**
     * Name a new name starts with, such as the text typed in an address field.
     */
    name?: string;
    /**
     * Called once the dialog is gone, with the address it saved a name for, or undefined when nothing was saved.
     */
    onDone?: (savedAddress?: string) => void;
}

export interface IWorkspaceAliasDialogProps
    extends IDialogComponentProps<IWorkspaceAliasDialogParams> {}

interface IWorkspaceAliasFormData {
    address: string;
    name: string;
    network: Network | null;
}

const formId = 'workspaceAliasForm';
const namespace = 'app.workspace.workspaceAliasDialog';

// Your name for the address in a workspace, as the popover shows it: a name that breaks the rules is not in the address
// book, so the pencil names the address and the dialog adds a name, replacing it.
const findOwnAlias = (
    workspace: IWorkspace | undefined,
    address?: string,
    chainId?: number,
) =>
    workspaceAliasUtils.find(
        workspace?.aliases?.filter((stored) => validateName(stored.name).ok),
        address,
        chainId == null ? undefined : networkUtils.getNetworkByChainId(chainId),
    );

/**
 * Adds a name for an address to the address book of a workspace, or edits a saved one.
 */
export const WorkspaceAliasDialog: React.FC<IWorkspaceAliasDialogProps> = (
    props,
) => {
    const { location } = props;

    invariant(
        location.params != null,
        'WorkspaceAliasDialog: required parameters must be set.',
    );

    const {
        workspaceId: givenWorkspaceId,
        alias,
        address,
        chainId,
        name: startName,
        onDone,
    } = location.params;

    // Whatever closes the dialog, the caller learns what was saved, once the dialog is gone: checked after the unmount,
    // as React's strict mode unmounts and mounts again at once in development.
    const savedAddressRef = useRef<string>(undefined);
    const onDoneRef = useRef(onDone);
    const isMountedRef = useRef(false);
    useEffect(() => {
        isMountedRef.current = true;

        return () => {
            isMountedRef.current = false;
            queueMicrotask(() => {
                if (!isMountedRef.current) {
                    onDoneRef.current?.(savedAddressRef.current);
                }
            });
        };
    }, []);
    const handleSaved = (savedAddress: string) => {
        savedAddressRef.current = savedAddress;
    };

    const { t } = useTranslations();
    const { close } = useDialogContext();
    const handleClose = () => close(location.id);
    // With several workspaces and none given, the user picks one: nothing is saved where they did not choose.
    const [pickedWorkspaceId, setPickedWorkspaceId] = useState<string>();
    const { data: workspaces } = useWorkspaceList({
        enabled: givenWorkspaceId == null,
    });
    const onlyWorkspaceId =
        workspaces?.length === 1 ? workspaces[0].id : undefined;
    // Off a page of a workspace, the names shown as yours are the default workspace's: renaming one starts there.
    const fallbackWorkspace = addressBookUtils.getCurrentWorkspace(
        workspaces ?? [],
    );
    const renamedWorkspaceId =
        findOwnAlias(fallbackWorkspace, address, chainId) == null
            ? undefined
            : fallbackWorkspace?.id;
    const workspaceId =
        givenWorkspaceId ??
        onlyWorkspaceId ??
        pickedWorkspaceId ??
        renamedWorkspaceId;
    const { data: workspace } = useWorkspace(
        { urlParams: { id: workspaceId ?? '' } },
        { enabled: workspaceId != null },
    );

    const workspacePicker =
        givenWorkspaceId == null && onlyWorkspaceId == null ? (
            <RadioGroup
                label={t(`${namespace}.workspace`)}
                onValueChange={setPickedWorkspaceId}
                value={workspaceId}
            >
                {(workspaces ?? []).map(({ id, name }) => (
                    <Radio key={id} label={name} value={id} />
                ))}
            </RadioGroup>
        ) : undefined;

    // Until a workspace is picked, the dialog asks only that.
    if (workspaceId == null) {
        return (
            <>
                <Dialog.Header
                    onClose={handleClose}
                    title={t(`${namespace}.title.add`)}
                />
                <Dialog.Content>
                    <div className="py-group">{workspacePicker}</div>
                </Dialog.Content>
                <Dialog.Footer
                    primaryAction={{
                        label: t(`${namespace}.action.save`),
                        disabled: true,
                    }}
                    secondaryAction={{
                        label: t(`${namespace}.action.cancel`),
                        onClick: handleClose,
                    }}
                />
            </>
        );
    }

    // The form takes its default values on mount, so it renders once the stored workspace is read.
    if (workspace == null) {
        return null;
    }

    return (
        <WorkspaceAliasDialogForm
            alias={alias ?? findOwnAlias(workspace, address, chainId)}
            chainId={chainId}
            fixedAddress={address}
            // A new form for another workspace: its checks and its stored name are that workspace's.
            key={workspace.id}
            onClose={handleClose}
            onSaved={handleSaved}
            startName={startName}
            workspace={workspace}
            workspacePicker={workspacePicker}
        />
    );
};

interface IWorkspaceAliasDialogFormProps {
    onClose: () => void;
    onSaved: (savedAddress: string) => void;
    startName?: string;
    workspace: IWorkspace;
    alias?: IWorkspaceAlias;
    fixedAddress?: string;
    chainId?: number;
    workspacePicker?: React.ReactNode;
}

const WorkspaceAliasDialogForm: React.FC<IWorkspaceAliasDialogFormProps> = (
    props,
) => {
    const {
        onClose,
        onSaved,
        startName,
        workspace,
        alias,
        fixedAddress,
        chainId,
        workspacePicker,
    } = props;

    const { t } = useTranslations();
    const queryClient = useQueryClient();
    const { mutateAsync: upsertWorkspaceAlias } = useUpsertWorkspaceAlias();
    const [error, setError] = useState(false);

    const isEdit = alias != null;
    const aliases = workspace.aliases ?? [];
    // The other names of the workspace: the edited one is compared with the rest only.
    const otherAliases = isEdit
        ? workspaceAliasUtils.remove(aliases, alias)
        : aliases;

    const startAddress = alias?.address ?? fixedAddress ?? '';
    // A saved name keeps its network; a new one starts on All networks.
    const startNetwork = alias?.network ?? null;

    const formMethods = useForm<IWorkspaceAliasFormData>({
        mode: 'onChange',
        defaultValues: {
            address: startAddress,
            name: alias?.name ?? startName ?? '',
            network: startNetwork,
        },
    });
    const {
        handleSubmit,
        control,
        formState: { isSubmitting },
    } = formMethods;

    const [address, typedName, network] = useWatch({
        control,
        name: ['address', 'name', 'network'],
    });
    const name = workspaceAliasUtils.tidyName(typedName);

    const addressField = useFormField<IWorkspaceAliasFormData, 'address'>(
        'address',
        {
            label: t(`${namespace}.address`),
            control,
            rules: {
                // An ENS name is held until it resolves to its address: one that does not says so.
                validate: (value) => {
                    if (addressUtils.isAddress(value)) {
                        return true;
                    }

                    return ensUtils.isEnsName(value)
                        ? `${namespace}.error.ensNotFound`
                        : `${namespace}.error.address`;
                },
            },
            sanitizeOnBlur: false,
        },
    );
    const {
        onChange: onAddressChange,
        value: addressValue,
        ...addressInputField
    } = addressField;
    // What the address field shows: an address or an ENS name. The form holds it until a name resolves, so a
    // half-typed address reads as invalid, then the resolved address.
    const [addressInput, setAddressInput] = useState<string | undefined>(
        addressValue,
    );
    const handleAddressChange = (value?: string) => {
        setAddressInput(value);
        onAddressChange(value ?? '');
    };
    // What the field resolved to, once its lookups settle. A late answer for text the field no longer shows (an ENS
    // name changed while it was looked up) is dropped; no answer puts the field's own text back, so a stale address
    // never stays behind a field that reads otherwise.
    const handleAddressAccept = (resolved?: IAddressInputResolvedValue) => {
        const shown = (addressInput ?? '').trim();

        if (resolved?.address == null) {
            // The field also answers on mount: an untouched form is not written to, so it shows no error yet.
            if (shown !== addressValue) {
                onAddressChange(shown);
            }
            return;
        }

        const isShownAddress =
            addressUtils.isAddress(shown) &&
            addressUtils.isAddressEqual(shown, resolved.address);
        const isShownName =
            resolved.name != null &&
            shown.toLowerCase() === resolved.name.toLowerCase();

        if (isShownAddress || isShownName) {
            onAddressChange(resolved.address);
        }
    };
    // The address input keeps the first callback it is given: it calls this one, which calls the latest handler.
    const addressAcceptRef = useRef(handleAddressAccept);
    addressAcceptRef.current = handleAddressAccept;
    const acceptAddress = useCallback(
        (resolved?: IAddressInputResolvedValue) =>
            addressAcceptRef.current(resolved),
        [],
    );
    const isAddressFixed = isEdit || fixedAddress != null;

    const nameField = useFormField<IWorkspaceAliasFormData, 'name'>('name', {
        label: t(`${namespace}.name`),
        control,
        rules: {
            // Spaces at the ends or in a row are tidied on save, not refused while typing.
            validate: (value) => {
                const result = validateName(
                    workspaceAliasUtils.tidyName(value),
                );

                return (
                    result.ok ||
                    `app.workspace.addressBook.nameError.${result.reason}`
                );
            },
        },
    });

    // A new name starts from the first name the address has that is not yours here.
    useNameSuggestion({
        form: formMethods,
        fieldName: 'name',
        address: isEdit ? undefined : address,
        chainId,
    });

    const isValidAddress = addressUtils.isAddress(address);
    // One name per address and network: saving over a saved one replaces it. Names for other networks stay.
    const replacedAlias = isValidAddress
        ? otherAliases.find(
              (stored) =>
                  addressUtils.isAddressEqual(stored.address, address) &&
                  stored.network === network,
          )
        : undefined;
    const otherScopeAlias =
        isValidAddress && !isEdit && replacedAlias == null
            ? otherAliases.find((stored) =>
                  addressUtils.isAddressEqual(stored.address, address),
              )
            : undefined;
    const scopeName = (scope: Network | null) =>
        scope == null
            ? t('app.workspace.addressBook.allNetworks')
            : networkDefinitions[scope].name;
    // A name is compared with the other names of the workspace; an address also with its accounts, by their name.
    const accountNames = useWorkspaceAccountNames(workspace.accounts);
    // The network the name is saved for: none for all networks.
    const aliasChainId =
        network == null ? undefined : networkDefinitions[network].id;
    const sameName =
        isValidAddress && name !== ''
            ? workspaceAliasUtils.findSameName(otherAliases, { address, name })
            : undefined;
    const lookAlike = isValidAddress
        ? workspaceAliasUtils.findLookAlike(
              [
                  ...otherAliases,
                  ...workspace.accounts.map((account, index) => ({
                      address: account.address,
                      network: account.network,
                      name:
                          accountNames[index] ??
                          addressUtils.truncateAddress(account.address),
                  })),
              ],
              address,
          )
        : undefined;
    // The explorer page of the address on the network of the name, else of the screen: none for all networks off a
    // network's screen.
    const explorerChainId = aliasChainId ?? chainId;
    const { buildEntityUrl } = useBlockExplorer();
    const getExplorerUrl = (value: string) =>
        explorerChainId == null
            ? undefined
            : buildEntityUrl({
                  type: ChainEntityType.ADDRESS,
                  id: addressUtils.getChecksum(value),
                  chainId: explorerChainId,
              });
    const nameResult = validateName(name);
    const startsWithHex =
        nameResult.ok && nameResult.warnings.includes('looks-like-address');

    const onFormSubmit = async (values: IWorkspaceAliasFormData) => {
        setError(false);
        const { address, name, network } = values;
        // The form does not edit the description and links, and saving replaces the saved name for the address and
        // network: they come from that name, the edited one or the one replaced. So does the avatar.
        const kept = alias ?? replacedAlias;

        try {
            await upsertWorkspaceAlias({
                urlParams: { id: workspace.id },
                body: {
                    address,
                    name: workspaceAliasUtils.tidyName(name),
                    network,
                    // An edited name moves to its new network: it is not copied.
                    previousNetwork: alias?.network,
                    // The form has no avatar: a saved one is kept.
                    ...(kept?.avatar != null && { avatar: kept.avatar }),
                    ...(kept?.description != null && {
                        description: kept.description,
                    }),
                    ...(kept?.links != null && { links: kept.links }),
                },
            });
            plausibleAnalyticsUtils.track(
                isEdit
                    ? 'address_book_contact_edit'
                    : 'address_book_contact_add',
                { network: network ?? 'all' },
            );
            await Promise.all([
                queryClient.invalidateQueries({
                    queryKey: workspaceServiceKeys.workspace({
                        urlParams: { id: workspace.id },
                    }),
                }),
                // The address book is built from the list, so the names show at once.
                queryClient.invalidateQueries({
                    queryKey: workspaceServiceKeys.workspaceList(),
                }),
            ]);
            onSaved(address);
            onClose();
        } catch {
            setError(true);
        }
    };

    return (
        <FormProvider {...formMethods}>
            <Dialog.Header
                onClose={onClose}
                title={t(`${namespace}.title.${isEdit ? 'edit' : 'add'}`)}
            />
            <Dialog.Content>
                <form
                    className="flex flex-col gap-section py-group"
                    id={formId}
                    onSubmit={handleSubmit(onFormSubmit)}
                >
                    {workspacePicker}
                    {/* A fixed address shows once, in full, read-only, with its copy and explorer buttons. A new one
                     * takes an address or an ENS name; focus goes to it when it starts empty, else to the name. */}
                    {isAddressFixed ? (
                        // The address as text, with copy and explorer: a locked AddressInput would show it as picked, with a
                        // name and a popover whose pencil opens this dialog again. No label target: the label names a box
                        // to read, not a field.
                        <InputContainer
                            label={addressInputField.label}
                            useCustomWrapper={true}
                        >
                            <ValueBox
                                copyLabel={t(`${namespace}.copyAddress`)}
                                href={getExplorerUrl(startAddress)}
                                value={addressUtils.getChecksum(startAddress)}
                            />
                        </InputContainer>
                    ) : (
                        <>
                            <AddressInput
                                autoFocus={startAddress === ''}
                                // Its explorer link follows the name's network: none for all networks (0).
                                chainId={explorerChainId ?? 0}
                                // The address being named: offering saved names here would invite naming a name.
                                hidePicker={true}
                                onAccept={acceptAddress}
                                onChange={handleAddressChange}
                                value={addressInput}
                                {...addressInputField}
                            />
                            {/* The address shows once: when the field shows an ENS name, typed or swapped in for the
                             * address, the address that is saved shows in full under it. */}
                            {isValidAddress &&
                                ensUtils.isEnsName(addressInput ?? '') && (
                                    <ValueBox
                                        copyLabel={t(
                                            `${namespace}.copyAddress`,
                                        )}
                                        href={getExplorerUrl(address)}
                                        value={addressUtils.getChecksum(
                                            address,
                                        )}
                                    />
                                )}
                        </>
                    )}
                    <InputText autoFocus={startAddress !== ''} {...nameField} />
                    {startsWithHex && (
                        <AlertInline
                            message={t(`${namespace}.warning.startsWithHex`)}
                            variant="warning"
                        />
                    )}
                    {sameName != null && (
                        <AlertCard
                            message={t(`${namespace}.warning.sameName`, {
                                address: addressUtils.truncateAddress(
                                    sameName.address,
                                ),
                            })}
                            variant="warning"
                        />
                    )}
                    {lookAlike != null && (
                        <AlertCard
                            message={t(`${namespace}.warning.lookAlike`, {
                                address: addressUtils.truncateAddress(
                                    lookAlike.address,
                                ),
                                name: revealUnsafeCharacters(lookAlike.name),
                            })}
                            variant="warning"
                        >
                            {/* Both addresses in full, each with what it is: the middle is where they differ. */}
                            <div className="flex flex-col gap-related--fixed-8">
                                <div className="flex flex-col gap-tight">
                                    <p className="type-supporting text-surface-secondary">
                                        {t(
                                            `${namespace}.warning.lookAlikeSaved`,
                                            {
                                                name: revealUnsafeCharacters(
                                                    lookAlike.name,
                                                ),
                                            },
                                        )}
                                    </p>
                                    <AddressOutput
                                        address={lookAlike.address}
                                        chainId={
                                            lookAlike.network == null
                                                ? undefined
                                                : networkDefinitions[
                                                      lookAlike.network
                                                  ].id
                                        }
                                        mode="address"
                                        showCompleteAddress={true}
                                    />
                                </div>
                                <div className="flex flex-col gap-tight">
                                    <p className="type-supporting text-surface-secondary">
                                        {t(
                                            `${namespace}.warning.lookAlikeEntered`,
                                        )}
                                    </p>
                                    <AddressOutput
                                        address={address}
                                        chainId={aliasChainId}
                                        mode="address"
                                        showCompleteAddress={true}
                                    />
                                </div>
                            </div>
                        </AlertCard>
                    )}
                    <NetworkInput
                        allNetworksLabel={t(
                            'app.workspace.addressBook.allNetworks',
                        )}
                        defaultValue={startNetwork}
                        label={t(`${namespace}.network`)}
                        name="network"
                    />
                    {replacedAlias != null && (
                        <AlertInline
                            message={t(`${namespace}.note.replaces`, {
                                name: revealUnsafeCharacters(
                                    replacedAlias.name,
                                ),
                                network: scopeName(replacedAlias.network),
                            })}
                            variant="info"
                        />
                    )}
                    {otherScopeAlias != null && (
                        <AlertInline
                            message={t(`${namespace}.note.otherScope`, {
                                name: revealUnsafeCharacters(
                                    otherScopeAlias.name,
                                ),
                                network: scopeName(otherScopeAlias.network),
                            })}
                            variant="info"
                        />
                    )}
                    {error && (
                        <AlertCard
                            message={t(`${namespace}.error.save`)}
                            variant="critical"
                        />
                    )}
                </form>
            </Dialog.Content>
            <Dialog.Footer
                primaryAction={{
                    label: t(`${namespace}.action.save`),
                    type: 'submit',
                    form: formId,
                    isLoading: isSubmitting,
                    disabled:
                        addressField.alert != null || nameField.alert != null,
                }}
                secondaryAction={{
                    label: t(`${namespace}.action.cancel`),
                    onClick: onClose,
                }}
            />
        </FormProvider>
    );
};
