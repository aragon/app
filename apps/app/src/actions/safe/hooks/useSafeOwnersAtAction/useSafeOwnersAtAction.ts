import { invariant } from '@aragon/gov-ui-kit';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { useSafeInfo } from '@/shared/api/safeService';
import { networkUtils } from '@/shared/utils/networkUtils';
import {
    type ISafeOwnerActionInput,
    type ISafeOwnerState,
    safeOwnerActionUtils,
} from '../../utils/safeOwnerActionUtils';

export interface IUseSafeOwnersAtActionParams {
    /**
     * Index of the action in the `actions` field of the form.
     */
    index: number;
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
     * Undefined while loading.
     */
    stateBefore?: ISafeOwnerState;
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

/**
 * Reads the owners and threshold of the Safe and replays the Safe owner actions preceding the given one on them.
 */
export const useSafeOwnersAtAction = (
    params: IUseSafeOwnersAtActionParams,
): IUseSafeOwnersAtActionResult => {
    const { index, safeAddress, chainId } = params;

    const network = networkUtils.getNetworkByChainId(chainId);
    invariant(
        network != null,
        `useSafeOwnersAtAction: chain ${chainId.toString()} is not supported.`,
    );

    const { data: safeInfo, isError } = useSafeInfo({
        urlParams: { network, address: safeAddress },
    });

    const actions = useWatch<Record<string, ISafeOwnerActionInput[]>>({
        name: 'actions',
    });

    const initialState = useMemo(
        () =>
            safeInfo == null
                ? undefined
                : { owners: safeInfo.owners, threshold: safeInfo.threshold },
        [safeInfo],
    );

    const stateBefore = useMemo(
        () =>
            initialState == null
                ? undefined
                : safeOwnerActionUtils.getStateBefore(
                      initialState,
                      actions ?? [],
                      index,
                  ),
        [initialState, actions, index],
    );

    const { getValues } = useFormContext();
    const latestRef = useRef({ initialState, index });

    useEffect(() => {
        latestRef.current = { initialState, index };
    }, [initialState, index]);

    const getStateBefore = useCallback(() => {
        const { initialState: latestState, index: latestIndex } =
            latestRef.current;

        return latestState == null
            ? undefined
            : safeOwnerActionUtils.getStateBefore(
                  latestState,
                  getValues('actions') ?? [],
                  latestIndex,
              );
    }, [getValues]);

    return { initialState, stateBefore, isError, getStateBefore };
};
