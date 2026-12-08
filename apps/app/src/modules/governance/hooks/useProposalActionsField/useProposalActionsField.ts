import type { IProposalActionsArrayControls } from '@aragon/gov-ui-kit';
import { useCallback, useEffect } from 'react';
import { useFieldArray, useFormContext, useWatch } from 'react-hook-form';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useWizardAnalytics } from '@/shared/components/wizards/wizard';
import { plausibleAnalyticsUtils } from '@/shared/utils/plausibleAnalyticsUtils';
import type {
    ICreateProposalFormData,
    IProposalActionData,
} from '../../components/createProposalForm';

/**
 * Manages the shared `actions` field array used by the proposal and
 * direct-execute action editors: field-array setup, the watch/merge guard that
 * keeps rendered data in sync with view edits, and the add/remove/reorder
 * handlers. Must be called within a form context holding an `actions` array.
 */
const resolveActionCategory = (action: IProposalActionData) => {
    const actionType = action.type.toLowerCase();

    if (actionType.includes('withdraw')) {
        return 'native_withdraw';
    }

    if (actionType.includes('uninstall')) {
        return 'native_uninstall_plugin';
    }

    if (actionType.includes('install')) {
        return 'native_install_plugin';
    }

    if (actionType.includes('metadata')) {
        return 'native_metadata_update';
    }

    if (actionType.includes('external')) {
        return 'external_contract_call';
    }

    return 'unknown_native';
};

export const useProposalActionsField = () => {
    const { t } = useTranslations();
    // The account of the wizard the actions are composed in, none in a dialog outside one.
    const wizardAnalytics = useWizardAnalytics();

    const { control, subscribe } = useFormContext<ICreateProposalFormData>();

    const {
        fields: actions,
        append,
        remove,
        swap,
    } = useFieldArray({ control, name: 'actions' });

    // RHF carries `errors` along when an action is removed or reordered, but it only does the same
    // for `touchedFields` while something is subscribed to them (see `_setFieldArray`), and no
    // action view reads them. Without this subscription the touched state of a removed action stays
    // on its index and the next action to land there inherits it: in the `onTouched` mode of the
    // wizard that action then validates on its very first change, which for the address input,
    // reporting its empty value on mount, is the moment it is added (a re-added action showed the
    // error of the one removed before it). The callback is a no-op, the subscription itself is the
    // point.
    useEffect(
        () =>
            subscribe({
                name: 'actions',
                formState: { touchedFields: true },
                callback: () => undefined,
            }),
        [subscribe],
    );

    // We need to watch because action views can update data, and it's not reflected otherwise!
    // We merge it with `actions` because of `id` and other internal props which are missing in watched action.
    const watchActions = useWatch<
        Record<string, ICreateProposalFormData['actions']>
    >({ name: 'actions' });
    // Skip stale watch data when lengths diverge after remove() to avoid index corruption.
    const stableWatchActions =
        watchActions?.length === actions.length ? watchActions : undefined;
    // Match each field to its own watched values by `fieldId`, not by index. Right after a
    // reorder the watch lags one render, so pairing by index hands an action another action's
    // values, and an effect can write them into the wrong slot.
    const watchedActionsByFieldId = new Map(
        watchActions?.map((action) => [action.fieldId, action]),
    );
    const actionsMerged = actions.map((field, index) => ({
        ...field,
        ...(field.fieldId != null
            ? watchedActionsByFieldId.get(field.fieldId)
            : stableWatchActions?.[index]),
        // `fieldId` is our own stable id (assigned in handleAddAction) and is the React key for the
        // item. It lives in the form values, so it survives RHF regenerating the field array `id`
        // when the decoder re-encodes calldata on each keystroke. Every action enters the array via
        // handleAddAction (which assigns a `fieldId`), so the `field.id` fallback is purely defensive
        // — it just guarantees a key if some future path adds an action without going through it.
        fieldId: field.fieldId ?? field.id,
    }));

    // Reorder through the field array, never `setValue('actions', ...)`: setValue rewrites only the
    // values, stranding `errors`/`touchedFields` on the index they were recorded at, where they then
    // render against whichever action took that slot (APP-1161). `swap` permutes the registered
    // fields and both of those trees along with the values (`touchedFields` only thanks to the
    // subscription above). The field-array reorder crashes that pushed this code onto `setValue` in
    // the first place (APP-247, against `move()`) no longer reproduce on current RHF — stress-tested
    // against deeply nested action data, sparse `_fields` and repeated reorders — so the field array
    // is safe to reorder through again.
    const handleMoveAction = useCallback(
        (index: number, newIndex: number) => {
            if (newIndex < 0 || newIndex >= actions.length) {
                return;
            }

            swap(index, newIndex);
        },
        [actions.length, swap],
    );

    const handleRemoveAction = (index: number) => {
        remove(index);
    };

    const handleAddAction = (newActions: IProposalActionData[]) => {
        // Assign a stable `fieldId` used as the React key of the rendered action item. Without it
        // the key would fall back to RHF's field array id, which is regenerated whenever the decoder
        // writes re-encoded calldata to `actions.N.data`, remounting the item and dropping focus.
        const actionsWithId = newActions.map((action) => ({
            ...action,
            fieldId: action.fieldId ?? crypto.randomUUID(),
        }));
        const actionCategories = new Set(newActions.map(resolveActionCategory));
        const actionCategory =
            actionCategories.size === 1 ? [...actionCategories][0] : 'mixed';
        plausibleAnalyticsUtils.track(
            newActions.length === 1 ? 'action_added' : 'action_added_batch',
            {
                source: 'form',
                actionCategory,
                count: newActions.length === 1 ? undefined : newActions.length,
            },
            wizardAnalytics?.privateProps,
        );
        append(actionsWithId);
    };

    const handleRemoveAllActions = useCallback(() => {
        remove();
    }, [remove]);

    const getArrayControls = (
        index: number,
    ): IProposalActionsArrayControls<IProposalActionData> => ({
        moveUp: {
            label: t('app.governance.createProposalForm.actions.editAction.up'),
            onClick: (index) => handleMoveAction(index, index - 1),
            disabled: actions.length < 2 || index === 0,
        },
        moveDown: {
            label: t(
                'app.governance.createProposalForm.actions.editAction.down',
            ),
            onClick: (index) => handleMoveAction(index, index + 1),
            disabled: actions.length < 2 || index === actions.length - 1,
        },
        remove: {
            label: t(
                'app.governance.createProposalForm.actions.editAction.remove',
            ),
            onClick: handleRemoveAction,
            disabled: false,
        },
    });

    return {
        /**
         * Field entries merged with their watched form values, ready for
         * rendering. Use its `length` for emptiness checks.
         */
        actionsMerged,
        /**
         * Appends new actions to the array.
         */
        handleAddAction,
        /**
         * Removes all actions from the array.
         */
        handleRemoveAllActions,
        /**
         * Builds the move/remove controls for the action at the given index.
         */
        getArrayControls,
    };
};
