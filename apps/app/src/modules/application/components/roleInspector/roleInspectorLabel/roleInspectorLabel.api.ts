import type { IRoleFlag } from '../../../utils/roleFlagUtils';
import type { IElementRoles } from '../../../utils/roleInspectorUtils';

export interface IRoleInspectorLabelProps {
    /**
     * Roles of the hovered element, by layer.
     */
    roles: IElementRoles;
    /**
     * Box of the hovered element in the viewport, in px.
     */
    targetRect: Pick<DOMRect, 'top' | 'bottom' | 'left'>;
    /**
     * Saved flag of the hovered element, undefined when it has none.
     */
    flag?: IRoleFlag;
    /**
     * Called when the person asks to flag the element, or to edit its flag.
     */
    onFlag: () => void;
    /**
     * Called when the person removes the element's flag.
     */
    onRemoveFlag: () => void;
}
