import { SegmentedControlItem } from './segmentedControlItem';
import { SegmentedControlRoot } from './segmentedControlRoot';

/**
 * Usage notes:
 *
 * - Picks one value out of 2 to 5 short options that apply at once, such as a theme or a chart range. Exactly one
 *   item is always selected: clicking the selected item keeps it, and an uncontrolled control starts on its first
 *   item unless `defaultValue` says otherwise.
 * - `SegmentedControl.Item` components must be direct children of `SegmentedControl.Root`, which reads their values
 *   to place the sliding knob.
 * - Use it for a setting that takes effect immediately; use a `RadioGroup` for a choice inside a form, `Tabs` to
 *   switch views, and a `Switch` for an on/off setting.
 */
export const SegmentedControl = {
    Root: SegmentedControlRoot,
    Item: SegmentedControlItem,
};

export * from './segmentedControlItem';
export * from './segmentedControlRoot';
