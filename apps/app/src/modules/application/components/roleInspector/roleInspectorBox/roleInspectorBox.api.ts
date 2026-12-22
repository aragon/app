export interface IRoleInspectorBoxProps {
    /**
     * Box of the element in the viewport, in px.
     */
    rect: Pick<DOMRect, 'top' | 'left' | 'width' | 'height'>;
    /**
     * `inspected` outlines the hovered element; `flagged` outlines an element with a saved flag and adds a "Flagged"
     * badge on its top-right corner.
     */
    variant: 'inspected' | 'flagged';
}
