'use client';

import {
    AddressOutput,
    AlertCard,
    AlertInline,
    addressUtils,
    Dialog,
    InputText,
    invariant,
    Radio,
    RadioGroup,
    validateName,
} from '@aragon/gov-ui-kit';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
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

// Your name for the address in a workspace, as the popover shows it: the one for the network, else for all networks.
const findOwnAlias = (
    workspace: IWorkspace | undefined,
    address?: string,
    chainId?: number,
) => {
    const network =
        chainId == null ? undefined : networkUtils.getNetworkByChainId(chainId);
    const aliases = (workspace?.aliases ?? []).filter(
        (stored) =>
            address != null &&
            addressUtils.isAddressEqual(stored.address, address),
    );

    return (
        aliases.find((stored) => stored.network === network) ??
        aliases.find((stored) => stored.network == null)
    );
};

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
    } = location.params;

    const { t } = useTranslations();
    const { close } = useDialogContext();
    // With several workspaces and none given, the user picks one: nothing is saved where they did not choose.
    const [pickedWorkspaceId, setPickedWorkspaceId] = useState<string>();
    const { data: workspaces } = useWorkspaceList({
        enabled: givenWorkspaceId == null,
    });
    const onlyWorkspaceId =
        workspaces?.length === 1 ? workspaces[0].id : undefined;
    // Off a workspace route, the names shown as yours are the fallback workspace's: renaming one starts there.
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
                    onClose={() => close(location.id)}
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
                        onClick: () => close(location.id),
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
            dialogId={location.id}
            fixedAddress={address}
            // A new form for another workspace: its checks and its stored name are that workspace's.
            key={workspace.id}
            workspace={workspace}
            workspacePicker={workspacePicker}
        />
    );
};

interface IWorkspaceAliasDialogFormProps {
    dialogId: string;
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
        dialogId,
        workspace,
        alias,
        fixedAddress,
        chainId,
        workspacePicker,
    } = props;

    const { t } = useTranslations();
    const { close } = useDialogContext();
    const queryClient = useQueryClient();
    const { mutateAsync: upsertWorkspaceAlias } = useUpsertWorkspaceAlias();
    const [hasError, setHasError] = useState(false);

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
    // Saved name: its network. Known account: its own network. Else the screen's network, or All networks on none.
    const startNetwork =
        alias != null
            ? alias.network
            : (findAccount(startAddress)?.network ?? contextNetwork ?? null);

    const formMethods = useForm<IWorkspaceAliasFormData>({
        mode: 'onChange',
        defaultValues: {
            address: startAddress,
            // A workspace account's name, which the popover shows as yours, starts the alias that renames it.
            name:
                alias?.name ?? findAccount(startAddress)?.metadata?.name ?? '',
            network: startNetwork,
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
        if (isEdit || isNetworkTouched) {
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

    const handleClose = () => close(dialogId);

    const onFormSubmit = async (values: IWorkspaceAliasFormData) => {
        setHasError(false);

        try {
            await upsertWorkspaceAlias({
                urlParams: { id: workspace.id },
                // An edited name moves to its new network: it is not copied.
                body: { ...values, previousNetwork: alias?.network },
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
            handleClose();
        } catch {
            setHasError(true);
        }
    };

    return (
        <FormProvider {...formMethods}>
            <Dialog.Header
                onClose={handleClose}
                title={t(`${namespace}.title.${isEdit ? 'edit' : 'add'}`)}
            />
            <Dialog.Content>
                <form
                    className="flex flex-col gap-section py-group"
                    id={formId}
                    onSubmit={handleSubmit(onFormSubmit)}
                >
                    {workspacePicker}
                    <InputText
                        disabled={isEdit || fixedAddress != null}
                        placeholder="0x…"
                        {...addressField}
                    />
                    <InputText {...nameField} />
                    {startsWithHex && (
                        <AlertInline
                            message={t(`${namespace}.warning.startsWithHex`)}
                            variant="warning"
                        />
                    )}
                    <NetworkInput
                        allNetworksLabel={t(
                            'app.workspace.addressBook.allNetworks',
                        )}
                        defaultValue={startNetwork}
                        label={t(`${namespace}.network`)}
                        name="network"
                        onValueChange={() => setIsNetworkTouched(true)}
                    />
                    {/* Announced, so a field the check changes is not changed silently. */}
                    <p
                        aria-live="polite"
                        className="type-body-compact--component-note text-surface-secondary"
                    >
                        {networkHint}
                    </p>
                    {replacedAlias != null && (
                        <AlertInline
                            message={t(`${namespace}.note.replaces`, {
                                name: replacedAlias.name,
                                network: scopeName(replacedAlias.network),
                            })}
                            variant="info"
                        />
                    )}
                    {otherScopeAlias != null && (
                        <AlertInline
                            message={t(`${namespace}.note.otherScope`, {
                                name: otherScopeAlias.name,
                                network: scopeName(otherScopeAlias.network),
                            })}
                            variant="info"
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
                                name: lookAlike.name,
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
                                                name: lookAlike.name,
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
                    {hasError && (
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
                    onClick: handleClose,
                }}
            />
        </FormProvider>
    );
};
