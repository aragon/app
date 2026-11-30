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
     * Called when the person asks to flag the element.
     */
    onFlag: () => void;
}
