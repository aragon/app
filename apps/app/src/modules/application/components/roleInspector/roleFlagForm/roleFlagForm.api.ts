import type { IRoleFlag } from '../../../utils/roleFlagUtils';
import type { IElementRoles } from '../../../utils/roleInspectorUtils';

export interface IRoleFlagFormValues {
    /**
     * Role the element should have, per layer; a layer left on "No change" is left out.
     */
    intendedRoles: IRoleFlag['intendedRoles'];
    /**
     * Free-text note, as plain text.
     */
    note: string;
}

export interface IRoleFlagFormProps {
    /**
     * Roles of the flagged element, by layer.
     */
    roles: IElementRoles;
    /**
     * Values of the flag being edited, undefined for a new flag.
     */
    initialValues?: IRoleFlagFormValues;
    /**
     * Called with the form's values when the person saves the flag.
     */
    onSubmit: (values: IRoleFlagFormValues) => void;
    /**
     * Called when the person closes the form without saving.
     */
    onCancel: () => void;
}
