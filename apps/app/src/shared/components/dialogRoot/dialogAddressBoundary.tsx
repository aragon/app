import { AddressDisplayBoundary } from '@aragon/gov-ui-kit';
import type { ReactNode } from 'react';
import type { IDialogComponentDefinitions } from '../dialogProvider';

export interface IDialogAddressBoundaryProps {
    /**
     * Definition of the dialog: its `addressDisplayBoundary` flag decides the wrapper.
     */
    definition: Pick<IDialogComponentDefinitions, 'addressDisplayBoundary'>;
    /**
     * The dialog component.
     */
    children: ReactNode;
}

/**
 * Renders the dialog inside `AddressDisplayBoundary` when its definition sets `addressDisplayBoundary`, and as is
 * otherwise.
 */
export const DialogAddressBoundary: React.FC<IDialogAddressBoundaryProps> = (
    props,
) => {
    const { definition, children } = props;

    return definition.addressDisplayBoundary ? (
        <AddressDisplayBoundary>{children}</AddressDisplayBoundary>
    ) : (
        children
    );
};
