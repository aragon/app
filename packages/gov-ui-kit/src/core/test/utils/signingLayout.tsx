import type { ReactNode } from 'react';
import { AddressDisplayBoundaryContext } from '../../components/addressOutput/addressDisplayBoundary';

/**
 * The layout of a decision surface, which `AddressDisplayBoundary` turns off for now: tests render it directly, so it
 * stays ready to be turned back on.
 */
export const SigningLayout: React.FC<{ children: ReactNode }> = ({ children }) => (
    <AddressDisplayBoundaryContext.Provider value={true}>{children}</AddressDisplayBoundaryContext.Provider>
);
