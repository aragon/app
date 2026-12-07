import { Tag } from '@aragon/gov-ui-kit';
import type { IRoleFlagMarkerProps } from './roleFlagMarker.api';

/**
 * Outlines an element that has a saved flag, with a "Flagged" badge on its top-right corner.
 */
export const RoleFlagMarker: React.FC<IRoleFlagMarkerProps> = (props) => {
    const { rect } = props;

    return (
        <div
            className="pointer-events-none fixed z-[59] ring-2 ring-warning-focus"
            style={{
                top: rect.top,
                left: rect.left,
                width: rect.width,
                height: rect.height,
            }}
        >
            <Tag
                className="absolute top-0 right-0 -translate-y-1/2"
                label="Flagged"
                variant="warning"
            />
        </div>
    );
};
