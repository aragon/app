import type { RoleLayer } from '../../utils/roleInspectorUtils';

/**
 * The layers of the role inspector, in the order it shows them.
 */
export const roleInspectorLayers: RoleLayer[] = ['colour', 'text', 'spacing'];

/**
 * The name a person reads for each layer.
 */
export const roleInspectorLayerLabels: Record<RoleLayer, string> = {
    colour: 'Colour',
    text: 'Text',
    spacing: 'Spacing',
};
