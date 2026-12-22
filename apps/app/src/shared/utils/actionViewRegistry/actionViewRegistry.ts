import type { Hex } from 'viem';
import type { TranslationFunction } from '../../components/translationsProvider';
import type {
    ActionViewCreateComponent,
    IActionGroupDescriptor,
    IActionViewDescriptor,
} from './actionViewRegistry.api';

export class ActionViewRegistry {
    private views: IActionViewDescriptor[] = [];
    private groups: IActionGroupDescriptor[] = [];

    register = (descriptor: IActionViewDescriptor): this => {
        if (
            this.views.some((view) => view.actionType === descriptor.actionType)
        ) {
            return this;
        }

        if (
            !(
                descriptor.functionSelector ||
                descriptor.permissionId ||
                descriptor.componentDetails
            )
        ) {
            throw new Error(
                `ActionViewRegistry: action view "${descriptor.actionType}" must provide at least one matching criterion: functionSelector, permissionId, or componentDetails (for actionType-only resolution)`,
            );
        }

        this.views.push(descriptor);

        return this;
    };

    registerGroup(groupDescriptor: IActionGroupDescriptor): this {
        this.groups.push(groupDescriptor);

        return this;
    }

    getViewBySelector = (selector?: Hex): IActionViewDescriptor | undefined => {
        if (!selector) {
            return;
        }

        return this.views.find((view) => view.functionSelector === selector);
    };

    getViewByActionType = (
        actionType?: string,
    ): IActionViewDescriptor | undefined => {
        if (!actionType) {
            return;
        }

        return this.views.find(
            (view) =>
                view.actionType === actionType && view.componentDetails != null,
        );
    };

    /**
     * Resolves the details view of an action for contexts without a DAO, among the views flagged as
     * `isDaoIndependent` only: by action type first, so that such a view is kept even when another view matches the
     * same calldata, then by function selector.
     */
    getDaoIndependentView = (
        actionType?: string,
        selector?: Hex,
    ): IActionViewDescriptor | undefined => {
        const daoIndependentViews = this.views.filter(
            (view) => view.isDaoIndependent && view.componentDetails != null,
        );

        return (
            daoIndependentViews.find(
                (view) => actionType != null && view.actionType === actionType,
            ) ??
            daoIndependentViews.find(
                (view) =>
                    selector != null && view.functionSelector === selector,
            )
        );
    };

    /**
     * Resolves the create component of an action, by its type first. A component found by the function the action calls,
     * for an action imported or built from a contract, must write the calldata itself, as the ones of the
     * `isDaoIndependent` views do: the others prepare it for their own action type, so what the user picks in them
     * would never reach the transaction. Such an action is left to the decoded view.
     */
    getCreateComponent = (
        actionType?: string,
        selector?: Hex,
    ): ActionViewCreateComponent | undefined => {
        const createViews = this.views.filter(
            (view) => view.componentCreate != null,
        );
        const view =
            createViews.find(
                (view) => actionType != null && view.actionType === actionType,
            ) ??
            createViews.find(
                (view) =>
                    view.isDaoIndependent &&
                    selector != null &&
                    view.functionSelector === selector,
            );

        return view?.componentCreate;
    };

    /**
     * Resolves the create component of an action for contexts without a DAO, by the function it calls: among the views
     * flagged as `isDaoIndependent` only, as the others read the DAO of the action and crash without one.
     */
    getDaoIndependentCreateComponent = (
        selector?: Hex,
    ): ActionViewCreateComponent | undefined =>
        this.views.find(
            (view) =>
                selector != null &&
                view.isDaoIndependent &&
                view.componentCreate != null &&
                view.functionSelector === selector,
        )?.componentCreate;

    getViewsByPermissionId = (permissionId: string): IActionViewDescriptor[] =>
        this.views.filter((view) => view.permissionId === permissionId);

    getActionsForPermissionId = (
        permissionId: string,
        contractAddress: string,
        t: TranslationFunction,
    ) => {
        const groupDescriptor = this.groups.find(
            (group) => group.permissionId === permissionId,
        );
        const group = groupDescriptor
            ? groupDescriptor.getGroup({ contractAddress, t })
            : undefined;
        const views = this.getViewsByPermissionId(permissionId);
        const items = views
            .map((view) => view.getItem?.({ contractAddress, t }))
            .filter((view) => view != null);
        const components = views.reduce(
            (acc, cur) =>
                cur.componentCreate
                    ? { ...acc, [cur.actionType]: cur.componentCreate }
                    : acc,
            {},
        );

        return { group, items, components };
    };
}

export const actionViewRegistry = new ActionViewRegistry();
