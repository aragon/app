import type { ISafeActionAddOwner } from './safeActionAddOwner';
import type { ISafeActionRemoveOwner } from './safeActionRemoveOwner';
import type { ISafeActionSwapOwner } from './safeActionSwapOwner';

/**
 * Any of the Safe owner actions.
 */
export type SafeOwnerAction =
    | ISafeActionAddOwner
    | ISafeActionRemoveOwner
    | ISafeActionSwapOwner;
