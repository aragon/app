'use client';

import {
    AddressOutput,
    AlertCard,
    AlertInline,
    addressUtils,
    Dialog,
    type IInputFileAvatarValue,
    InputText,
    invariant,
    Radio,
    RadioGroup,
    revealUnsafeCharacters,
    TextArea,
    validateName,
} from '@aragon/gov-ui-kit';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
import { useNameSuggestion } from '@/modules/addressBook/hooks/useNameSuggestion';
import { addressBookUtils } from '@/modules/addressBook/utils/addressBookUtils';
import type { IResource, Network } from '@/shared/api/daoService';
import {
    type IDialogComponentProps,
    useDialogContext,
} from '@/shared/components/dialogProvider';
import { AvatarInput } from '@/shared/components/forms/avatarInput';
import { NetworkInput } from '@/shared/components/forms/networkInput';
import { ResourcesInput } from '@/shared/components/forms/resourcesInput';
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
import { workspaceUtils } from '../../utils/workspaceUtils';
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
    description: string;
    avatar?: IInputFileAvatarValue;
    resources: IResource[];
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
    const [error, setError] = useState<'save' | 'links'>();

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
            description: alias?.description ?? '',
            // A URL with no file: the stored avatar is kept, not pinned again.
            avatar:
                alias?.avatar == null
                    ? undefined
                    : { url: ipfsUtils.cidToSrc(alias.avatar) },
            resources: alias?.links ?? [],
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

    const [address, name, network] = useWatch({
        control,
        name: ['address', 'name', 'network'],
    });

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
                validate: (value) =>
                    addressUtils.isAddress(value) ||
                    `${namespace}.error.address`,
            },
        },
    );

    const nameField = useFormField<IWorkspaceAliasFormData, 'name'>('name', {
        label: t(`${namespace}.name`),
        control,
        rules: {
            validate: (value) => {
                const result = validateName(value);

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

    const descriptionField = useFormField<
        IWorkspaceAliasFormData,
        'description'
    >('description', {
        label: t(`${namespace}.description`),
        control,
        rules: { maxLength: workspaceAliasUtils.maxDescriptionLength },
        sanitizeMode: 'multiline',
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

    const { maxLinks, maxLinkNameLength, maxLinkUrlLength } =
        workspaceAliasUtils;

    const onFormSubmit = async (values: IWorkspaceAliasFormData) => {
        setError(undefined);
        const { address, name, network, description, resources } = values;
        const links = resources.map((link) => ({
            name: link.name,
            url: workspaceUtils.ensureUrlProtocol(link.url),
        }));
        // The store's limits, said before anything is pinned or saved.
        if (workspaceAliasUtils.exceedsLinkLimits(links)) {
            setError('links');
            return;
        }

        try {
            const avatar = await resolveAvatarUri(values.avatar);

            await upsertWorkspaceAlias({
                urlParams: { id: workspace.id },
                body: {
                    address,
                    name,
                    network,
                    // An edited name moves to its new network: it is not copied.
                    previousNetwork: alias?.network,
                    ...(description.trim() !== '' && { description }),
                    ...(avatar != null && { avatar }),
                    ...(links.length > 0 && { links }),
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
            setError('save');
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
                    {/* Focus goes to the address when it starts empty, else to the name. */}
                    <InputText
                        autoFocus={startAddress === ''}
                        disabled={isEdit || fixedAddress != null}
                        // A name bound to its account's network says which, with no network to choose.
                        helpText={
                            fixedNetwork == null
                                ? undefined
                                : t(`${namespace}.onNetwork`, {
                                      network:
                                          networkDefinitions[fixedNetwork].name,
                                  })
                        }
                        placeholder="0x…"
                        {...addressField}
                    />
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
                    <TextArea
                        // One line, growing as the user writes more.
                        inputClassName="min-h-0! field-sizing-content"
                        isOptional={true}
                        maxLength={workspaceAliasUtils.maxDescriptionLength}
                        {...descriptionField}
                    />
                    <AvatarInput name="avatar" />
                    <ResourcesInput
                        helpText={t(`${namespace}.linksHelp`)}
                        name="resources"
                    />
                    {error != null && (
                        <AlertCard
                            message={t(`${namespace}.error.${error}`, {
                                count: maxLinks,
                                nameLength: maxLinkNameLength,
                                urlLength: maxLinkUrlLength,
                            })}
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
