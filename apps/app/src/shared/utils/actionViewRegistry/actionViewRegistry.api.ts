import type { ProposalActionComponent } from '@aragon/gov-ui-kit';
import type { Hex } from 'viem';
import type { IActionComposerInputItem } from '@/modules/governance/components/actionComposer';
import type { IProposalActionData } from '@/modules/governance/components/createProposalForm';
import type { ActionComposerPluginComponent } from '@/modules/governance/types/actionComposerPluginData';
import type { IAutocompleteInputGroup } from '../../components/forms/autocompleteInput';
import type { TranslationFunction } from '../../components/translationsProvider';

/**
 * Custom action component type for action views in create/edit mode.
 */
export type ActionViewCreateComponent = ActionComposerPluginComponent<unknown>;

/**
 * Custom action component type for action views in create/edit mode.
 */
export type ActionViewDetailsComponent =
    ProposalActionComponent<IProposalActionData>;

/**
 * Descriptor for registering a custom action view. Each view has 3 key components:
 *   - getItem() - callback returning ActionComposer input item
 *   - componentCreate - custom component for rendering action in create/edit mode
 *   - componentDetails - custom component for rendering action in read mode
 *
 * Views are uniquely identified by `functionSelector` and/or `actionType`, and could be
 * grouped by `permissionId`.
 */
export interface IActionViewDescriptor {
    /**
     * Type of proposal action.
     */
    actionType: string;
    /**
     * Function selector to match against (e.g., "0xa9059cbb").
     */
    functionSelector?: Hex;
    /**
     * Permission ID to match against (alternative matching criteria).
     */
    permissionId?: string;
    /**
     * Custom React component to render the action in create/edit mode, i.e. create proposal page.
     */
    componentCreate?: ActionViewCreateComponent;
    /**
     * Custom React component to render the action in read mode, i.e. proposal details page.
     */
    componentDetails?: ActionViewDetailsComponent;
    /**
     * Whether both `componentCreate` and `componentDetails`, those set, render correctly without a `daoId`. Only such
     * views are used where no DAO applies to the action, e.g. actions forwarded to another chain or run by a Safe.
     * Views that do not set it are assumed to require the DAO.
     * The `componentCreate` of such a view is used for any action calling `functionSelector`, whatever its type, so it
     * must write the calldata of the action itself, not through a prepare function.
     */
    isDaoIndependent?: boolean;
    /**
     *  Action composer item.
     */
    getItem?: (params: {
        contractAddress: string;
        t: TranslationFunction;
    }) => IActionComposerInputItem;
}

export interface IActionGroupDescriptor {
    /**
     * Permission ID to match against (alternative matching criteria).
     */
    permissionId: string;
    /**
     *  Action composer item.
     */
    getGroup: (params: {
        contractAddress: string;
        t: TranslationFunction;
    }) => IAutocompleteInputGroup;
}
