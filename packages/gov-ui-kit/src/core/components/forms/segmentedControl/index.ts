import { SegmentedControlItem } from './segmentedControlItem';
import { SegmentedControlRoot } from './segmentedControlRoot';

/**
 * Usage notes:
 *
 * - Picks one value out of 2 to 5 short options that apply at once, such as a theme or a chart range. Exactly one
 *   item is always selected: clicking the selected item keeps it, and an uncontrolled control starts on its first
 *   item unless `defaultValue` says otherwise.
 * - `SegmentedControl.Root` places its sliding knob from the rendered items, so the items may be wrapped in other
 *   components. Items are equal width, and every item is either an icon or a text, never both.
 * - A form input like `Switch` and `RadioGroup`: it takes a `label`, `helpText` and a `name`. Use a `RadioGroup` for
 *   options that need a description, `Tabs` to switch views, and a `Switch` for an on/off setting.
 */
export const SegmentedControl = {
    Root: SegmentedControlRoot,
    Item: SegmentedControlItem,
};

export * from './segmentedControlItem';
export * from './segmentedControlRoot';
