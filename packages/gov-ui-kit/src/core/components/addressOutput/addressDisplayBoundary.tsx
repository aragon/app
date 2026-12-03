import { createContext, type ReactNode } from 'react';

/**
 * Whether the widgets below render the layout of a decision surface. Read by `AddressOutput` and `HashOutput`.
 */
export const AddressDisplayBoundaryContext = createContext<boolean>(false);

// The layout of decision surfaces is turned off for now: every address shows as it does anywhere else. Set it to true
// to turn the layout back on.
const isDecisionSurfaceLayoutOn = false;

export interface IAddressDisplayBoundaryProps {
    children: ReactNode;
}

/**
 * Marks a decision surface, where the user approves or signs something. When its layout is on, every `AddressOutput`
 * below it shows the name and the full address together, with no popover and no edit button, and an `href` links the
 * full address. The layout is off for now: the addresses below show as they do anywhere else.
 */
export const AddressDisplayBoundary: React.FC<IAddressDisplayBoundaryProps> = (props) => (
    <AddressDisplayBoundaryContext.Provider value={isDecisionSurfaceLayoutOn}>
        {props.children}
    </AddressDisplayBoundaryContext.Provider>
);
