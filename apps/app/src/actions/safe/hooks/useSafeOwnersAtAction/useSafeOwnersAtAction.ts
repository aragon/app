import { invariant } from '@aragon/gov-ui-kit';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useFormContext, useFormState, useWatch } from 'react-hook-form';
import type { IProposalAction } from '@/modules/governance/api/governanceService';
import { useSafeInfo } from '@/shared/api/safeService';
import { networkUtils } from '@/shared/utils/networkUtils';
import {
    type ISafeOwnerState,
    safeOwnerActionUtils,
} from '../../utils/safeOwnerActionUtils';

export interface IUseSafeOwnersAtActionParams {
    /**
     * Index of the action in the `actions` field of the form.
     */
    index: number;
    /**
     * Name of the action in the form, e.g. `actions.[0]`.
     */
    fieldPrefix: string;
    /**
     * Names of the fields of the action checked against the owners it starts from, validated again when they change.
     * Must be a stable reference.
     */
    fieldNames: readonly string[];
    /**
     * Address of the Safe the action runs on.
     */
    safeAddress: string;
    /**
     * Chain ID of the Safe.
     */
    chainId: number;
}

export interface IUseSafeOwnersAtActionResult {
    /**
     * Owners and threshold the Safe has now, undefined while loading.
     */
    initialState?: ISafeOwnerState;
    /**
     * Owners and threshold the action starts from: the current ones after the Safe owner actions preceding it.
     * Undefined while loading, or when one of these actions cannot run.
     */
    stateBefore?: ISafeOwnerState;
    /**
     * Index of the first Safe owner action preceding the action that the Safe would reject. The owners the action
     * starts from are not known until it is fixed.
     */
    invalidActionIndex?: number;
    /**
     * Whether the owners of the Safe could not be read.
     */
    isError: boolean;
    /**
     * Returns the state the action starts from, read from the current form values. For validation rules, which the
     * form keeps from the render they were registered in.
     */
    getStateBefore: () => ISafeOwnerState | undefined;
}

const hasValue = (value: unknown) => value != null && value !== '';

/**
 * Reads the owners and threshold of the Safe and replays the Safe owner actions preceding the given one on them. When
 * that changes, e.g. after an action is moved, removed or edited, it validates the fields of the action again: the
 * ones set, or all of them once the form was submitted.
 */
export const useSafeOwnersAtAction = (
    params: IUseSafeOwnersAtActionParams,
): IUseSafeOwnersAtActionResult => {
    const { index, fieldPrefix, fieldNames, safeAddress, chainId } = params;

    const network = networkUtils.getNetworkByChainId(chainId);
    invariant(
        network != null,
        `useSafeOwnersAtAction: chain ${chainId.toString()} is not supported.`,
    );

    const { data: safeInfo, isError } = useSafeInfo({
        urlParams: { network, address: safeAddress },
    });

    const actions = useWatch<Record<string, IProposalAction[]>>({
        name: 'actions',
    });

    const initialState = useMemo(
        () =>
            safeInfo == null
                ? undefined
                : { owners: safeInfo.owners, threshold: safeInfo.threshold },
        [safeInfo],
    );

    const replay = useMemo(
        () =>
            initialState == null
                ? undefined
                : safeOwnerActionUtils.getStateBefore(
                      initialState,
                      actions ?? [],
                      index,
                      safeAddress,
                  ),
        [initialState, actions, index, safeAddress],
    );

    const { getValues, trigger } = useFormContext();
    const { isSubmitted } = useFormState();
    const latestRef = useRef({ initialState, index });

    // Declared before the validation below: effects run in order, and the rules read the index through this ref.
    useEffect(() => {
        latestRef.current = { initialState, index };
    }, [initialState, index]);

    const getStateBefore = useCallback(() => {
        const { initialState: latestState, index: latestIndex } =
            latestRef.current;

        if (latestState == null) {
            return undefined;
        }

        const { state, invalidAction } = safeOwnerActionUtils.getStateBefore(
            latestState,
            getValues('actions') ?? [],
            latestIndex,
            safeAddress,
        );

        return invalidAction == null ? state : undefined;
    }, [getValues, safeAddress]);

    // Compared by content: the watched actions change on every edit of any action.
    const replayKey = replay == null ? undefined : JSON.stringify(replay);

    useEffect(() => {
        if (replayKey == null) {
            return;
        }

        const names = fieldNames
            .map((name) => `${fieldPrefix}.${name}`)
            .filter((name) => isSubmitted || hasValue(getValues(name)));

        if (names.length > 0) {
            void trigger(names);
        }
    }, [replayKey, fieldNames, fieldPrefix, isSubmitted, getValues, trigger]);

    const invalidActionIndex = replay?.invalidAction?.index;
    const stateBefore = invalidActionIndex == null ? replay?.state : undefined;

    return {
        initialState,
        stateBefore,
        invalidActionIndex,
        isError,
        getStateBefore,
    };
};
