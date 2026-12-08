'use client';

import {
    AddressInput,
    AddressOutput,
    AlertCard,
    AlertInline,
    addressUtils,
    Dialog,
    ensUtils,
    type IAddressInputResolvedValue,
    type IInputFileAvatarValue,
    InputContainer,
    InputText,
    invariant,
    Radio,
    RadioGroup,
    revealUnsafeCharacters,
    ValueBox,
    validateName,
} from '@aragon/gov-ui-kit';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
import { useNameSuggestion } from '@/modules/addressBook/hooks/useNameSuggestion';
import { addressBookUtils } from '@/modules/addressBook/utils/addressBookUtils';
import type { Network } from '@/shared/api/daoService';
import {
    type IDialogComponentProps,
    useDialogContext,
} from '@/shared/components/dialogProvider';
import { AvatarInput } from '@/shared/components/forms/avatarInput';
import { NetworkInput } from '@/shared/components/forms/networkInput';
import { useTranslations } from '@/shared/components/translationsProvider';
import { networkDefinitions } from '@/shared/constants/networkDefinitions';
import { useFormField } from '@/shared/hooks/useFormField';
import { ipfsUtils } from '@/shared/utils/ipfsUtils';
import { networkUtils } from '@/shared/utils/networkUtils';
import {
    type IWorkspace,
    type IWorkspaceAlias,
    useUpsertWorkspaceAlias,
    useWorkspace,
    useWorkspaceList,
    workspaceServiceKeys,
} from '../../api/workspaceService';
import { useResolveWorkspaceAvatar } from '../../hooks/useResolveWorkspaceAvatar';
import { useWorkspaceAccountNames } from '../../hooks/useWorkspaceAccountText';
import { workspaceAliasUtils } from '../../utils/workspaceAliasUtils';
import { useAddressKind } from './useAddressKind';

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
     * Network of the screen the address is on. The Network field starts on it for a contract.
     */
    chainId?: number;
    /**
     * Called instead of closing the dialog, saved or not: the caller closes it and goes on (the next Safe to name).
     */
    onClose?: () => void;
    /**
     * Network the name is bound to, not to be changed: the network of an account just added. It sets `chainId`.
     */
    network?: Network;
    /**
     * Place of this address among several named one after another, shown as "1 of 3".
     */
    position?: { index: number; count: number };
}

export interface IWorkspaceAliasDialogProps
    extends IDialogComponentProps<IWorkspaceAliasDialogParams> {}

interface IWorkspaceAliasFormData {
    address: string;
    name: string;
    network: Network | null;
    avatar?: IInputFileAvatarValue;
}

const formId = 'workspaceAliasForm';
const namespace = 'app.workspace.workspaceAliasDialog';

// Your name for the address in a workspace, as the popover shows it: a name that breaks the rules is not in the address
// book, so the pencil names the address and the dialog adds a name, replacing it. With a fixed network, only the name
// saved for exactly that network: an all-networks name is never moved onto one network, a second name is added instead.
const findOwnAlias = (
    workspace: IWorkspace | undefined,
    address?: string,
    chainId?: number,
    fixedNetwork?: Network,
) =>
    workspaceAliasUtils.find(
        workspace?.aliases?.filter((stored) => validateName(stored.name).ok),
        address,
        fixedNetwork ??
            (chainId == null
                ? undefined
                : networkUtils.getNetworkByChainId(chainId)),
        { exact: fixedNetwork != null },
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
        onClose,
        network,
        position,
    } = location.params;
    // A fixed network is the network of the screen too.
    const chainId =
        network == null
            ? location.params.chainId
            : networkDefinitions[network].id;

    const { t } = useTranslations();
    const { close } = useDialogContext();
    const handleClose = onClose ?? (() => close(location.id));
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
        findOwnAlias(fallbackWorkspace, address, chainId, network) == null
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
            alias={alias ?? findOwnAlias(workspace, address, chainId, network)}
            chainId={chainId}
            fixedAddress={address}
            fixedNetwork={network}
            // A new form for another workspace: its checks and its stored name are that workspace's.
            key={workspace.id}
            onClose={handleClose}
            position={position}
            workspace={workspace}
            workspacePicker={workspacePicker}
        />
    );
};

interface IWorkspaceAliasDialogFormProps {
    onClose: () => void;
    workspace: IWorkspace;
    alias?: IWorkspaceAlias;
    fixedAddress?: string;
    chainId?: number;
    workspacePicker?: React.ReactNode;
    fixedNetwork?: Network;
    position?: IWorkspaceAliasDialogParams['position'];
}

const WorkspaceAliasDialogForm: React.FC<IWorkspaceAliasDialogFormProps> = (
    props,
) => {
    const {
        onClose,
        workspace,
        alias,
        fixedAddress,
        chainId,
        workspacePicker,
        fixedNetwork,
        position,
    } = props;

    const { t } = useTranslations();
    const queryClient = useQueryClient();
    const { mutateAsync: upsertWorkspaceAlias } = useUpsertWorkspaceAlias();
    const resolveAvatarUri = useResolveWorkspaceAvatar();
    const [error, setError] = useState(false);

    const isEdit = alias != null;
    const aliases = workspace.aliases ?? [];
    // The other names of the workspace: the edited one is compared with the rest only.
    const otherAliases = isEdit
        ? workspaceAliasUtils.remove(aliases, alias)
        : aliases;

    const contextNetwork =
        chainId == null ? undefined : networkUtils.getNetworkByChainId(chainId);
    const findAccount = (value: string) =>
        workspace.accounts.find((account) =>
            addressUtils.isAddressEqual(account.address, value),
        );
    const startAddress = alias?.address ?? fixedAddress ?? '';
    // Saved name: its network. An account of the workspace: its own network. Else the screen's network, or All
    // networks on none.
    const startNetwork =
        fixedNetwork ??
        (alias != null
            ? alias.network
            : (findAccount(startAddress)?.network ?? contextNetwork ?? null));

    const formMethods = useForm<IWorkspaceAliasFormData>({
        mode: 'onChange',
        defaultValues: {
            address: startAddress,
            name: alias?.name ?? '',
            network: startNetwork,
            // A URL with no file: the stored avatar is kept, not pinned again.
            avatar:
                alias?.avatar == null
                    ? undefined
                    : { url: ipfsUtils.cidToSrc(alias.avatar) },
        },
    });
    const {
        handleSubmit,
        control,
        trigger,
        getValues,
        setValue,
        formState: { isSubmitting },
    } = formMethods;

    const [address, typedName, network] = useWatch({
        control,
        name: ['address', 'name', 'network'],
    });
    const name = workspaceAliasUtils.tidyName(typedName);

    // A network the user picked is never overwritten.
    const [isNetworkTouched, setIsNetworkTouched] = useState(false);
    const account = addressUtils.isAddress(address)
        ? findAccount(address)
        : undefined;
    // One read of the address code on the screen's network, while the dialog is open: a wallet is named for all
    // networks, a contract for this one.
    const kind = useAddressKind({
        address,
        chainId,
        enabled:
            !isEdit &&
            account == null &&
            contextNetwork != null &&
            addressUtils.isAddress(address),
    });

    useEffect(() => {
        if (isEdit || isNetworkTouched || fixedNetwork != null) {
            return;
        }

        const target =
            account?.network ??
            (kind === 'wallet' ? null : (contextNetwork ?? null));

        if (getValues('network') !== target) {
            setValue('network', target);
        }
    }, [
        isEdit,
        isNetworkTouched,
        fixedNetwork,
        account,
        kind,
        contextNetwork,
        getValues,
        setValue,
    ]);

    const networkHint = (() => {
        if (isEdit) {
            return t(`${namespace}.networkHelp`);
        }

        if (account != null) {
            return t(`${namespace}.networkHint.account`, {
                network: networkDefinitions[account.network].name,
            });
        }

        if (contextNetwork == null || !addressUtils.isAddress(address)) {
            return t(`${namespace}.networkHelp`);
        }

        return t(`${namespace}.networkHint.${kind}`, {
            network: networkDefinitions[contextNetwork].name,
        });
    })();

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
    const handleAddressAccept = (resolved?: IAddressInputResolvedValue) => {
        if (resolved?.address != null) {
            onAddressChange(resolved.address);
        }
    };
    // A name bound to its account's network says which, with no network to choose.
    const addressHelpText =
        fixedNetwork == null
            ? undefined
            : t(`${namespace}.onNetwork`, {
                  network: networkDefinitions[fixedNetwork].name,
              });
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

    // A saved name that breaks the rules opens with its reason shown.
    useEffect(() => {
        if (isEdit) {
            void trigger('name');
        }
    }, [isEdit, trigger]);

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
    const nameResult = validateName(name);
    const startsWithHex =
        nameResult.ok && nameResult.warnings.includes('looks-like-address');

    const onFormSubmit = async (values: IWorkspaceAliasFormData) => {
        setError(false);
        const { address, name, network } = values;
        // The form does not edit the description and links, and saving replaces the saved name for the address and
        // network: they come from that name, the edited one or the one replaced.
        const kept = alias ?? replacedAlias;

        try {
            const avatar = await resolveAvatarUri(values.avatar);

            await upsertWorkspaceAlias({
                urlParams: { id: workspace.id },
                body: {
                    address,
                    name: workspaceAliasUtils.tidyName(name),
                    network,
                    // An edited name moves to its new network: it is not copied.
                    previousNetwork: alias?.network,
                    ...(avatar != null && { avatar }),
                    ...(kept?.description != null && {
                        description: kept.description,
                    }),
                    ...(kept?.links != null && { links: kept.links }),
                },
            });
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
            onClose();
        } catch {
            setError(true);
        }
    };

    return (
        <FormProvider {...formMethods}>
            <Dialog.Header
                description={
                    position != null && position.count > 1
                        ? t(`${namespace}.position`, position)
                        : undefined
                }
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
                    {/* A fixed address shows in full, read-only, with its copy button. A new one takes an address or an
                     * ENS name; focus goes to it when it starts empty, else to the name. */}
                    {isAddressFixed ? (
                        // No label target: the label names a box to read, not a field.
                        <InputContainer
                            helpText={addressHelpText}
                            label={addressInputField.label}
                            useCustomWrapper={true}
                        >
                            <ValueBox
                                copyLabel={t(`${namespace}.copyAddress`)}
                                value={addressUtils.getChecksum(startAddress)}
                            />
                        </InputContainer>
                    ) : (
                        <>
                            <AddressInput
                                autoFocus={startAddress === ''}
                                helpText={addressHelpText}
                                onAccept={handleAddressAccept}
                                onChange={handleAddressChange}
                                value={addressInput}
                                {...addressInputField}
                            />
                            {/* The address that is saved, in full: the field may show an ENS name instead, typed or
                             * swapped in for the address. */}
                            {isValidAddress && (
                                <ValueBox
                                    copyLabel={t(`${namespace}.copyAddress`)}
                                    value={addressUtils.getChecksum(address)}
                                />
                            )}
                        </>
                    )}
                    {fixedNetwork == null && (
                        <NetworkInput
                            allNetworksLabel={t(
                                'app.workspace.addressBook.allNetworks',
                            )}
                            defaultValue={startNetwork}
                            label={t(`${namespace}.network`)}
                            name="network"
                            onValueChange={() => setIsNetworkTouched(true)}
                        />
                    )}
                    {fixedNetwork == null && (
                        // Announced, so a field the check changes is not changed silently.
                        <p
                            aria-live="polite"
                            className="type-body-compact--component-note text-surface-secondary"
                        >
                            {networkHint}
                        </p>
                    )}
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
                    <AvatarInput name="avatar" />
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
