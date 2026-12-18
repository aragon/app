import { SegmentedControlItem } from './segmentedControlItem';
import { SegmentedControlRoot } from './segmentedControlRoot';

/**
 * A form input that picks one of 2 to 5 short options with a sliding knob: `SegmentedControl.Root` holds the value and
 * renders the track, each `SegmentedControl.Item` is one option, either a text or an icon.
 */
export const SegmentedControl = {
    Root: SegmentedControlRoot,
    Item: SegmentedControlItem,
};

export * from './segmentedControlItem';
export * from './segmentedControlRoot';
