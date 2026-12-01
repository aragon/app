export interface IRoleFlagMarkerProps {
    /**
     * Box of the flagged element in the viewport, in px.
     */
    rect: Pick<DOMRect, 'top' | 'left' | 'width' | 'height'>;
}
