'use client';

import { DismissableLayerBranch } from '@radix-ui/react-dismissable-layer';
import {
    useEffect,
    useReducer,
    useRef,
    useState,
    useSyncExternalStore,
} from 'react';
import { createPortal } from 'react-dom';
import { useRoleFlagElements } from '../../hooks/useRoleFlagElements';
import { type IRoleFlag, roleFlagUtils } from '../../utils/roleFlagUtils';
import { roleInspectorUtils } from '../../utils/roleInspectorUtils';
import { type IRoleFlagFormValues, RoleFlagForm } from './roleFlagForm';
import { RoleInspectorBox } from './roleInspectorBox';
import { RoleInspectorLabel } from './roleInspectorLabel';

/**
 * Elements the inspector leaves alone: the debug panel and the inspector's own label, form and markers.
 */
const ignoredSelector = '[data-debug-panel]';

const getInspectableTarget = (event: Event): Element | undefined => {
    const { target } = event;

    return target instanceof Element && target.closest(ignoredSelector) == null
        ? target
        : undefined;
};

/**
 * Box and classes of each element the inspector draws over, to tell when one moves, resizes, hides, leaves the page or
 * changes its classes.
 */
const describeElements = (elements: Element[]): string =>
    elements
        .map((element) => {
            const { top, left, width, height } =
                element.getBoundingClientRect();

            return `${top},${left},${width},${height} ${element.getAttribute('class') ?? ''}`;
        })
        .join('\n');

/**
 * Whether an element has a box to draw: one that is hidden (`display: none`) or detached from the page has an empty box
 * at the top-left corner of the viewport, and is skipped.
 */
const hasBox = (rect: DOMRect) => rect.width > 0 || rect.height > 0;

interface IEditing {
    /**
     * Element the form is open for.
     */
    element: Element;
    /**
     * Saved flag of the element, undefined for a new flag.
     */
    flag?: IRoleFlag;
}

/**
 * Shows the design-token roles of the hovered element, marks the elements of the page that have a saved flag, and
 * opens the flag form from the label's Flag button or on Alt + click. Mounted by the debug panel only while "Show
 * roles" is on, so its document listeners and observer exist only then.
 */
export const RoleInspector: React.FC = () => {
    const [hovered, setHovered] = useState<Element>();
    const [editing, setEditing] = useState<IEditing>();
    // Re-renders when a drawn element moves or changes, so the outline, label and markers follow it.
    const [, refresh] = useReducer((count: number) => count + 1, 0);

    const flags = useSyncExternalStore(
        roleFlagUtils.subscribe,
        roleFlagUtils.getFlags,
        roleFlagUtils.getServerFlags,
    );
    const flagElements = useRoleFlagElements(flags);

    const inspected = editing?.element ?? hovered;

    const findFlag = (element: Element) =>
        flagElements.find((item) => item.element === element)?.flag;

    useEffect(() => {
        // The form keeps its element: hovering and Alt + click pause while it is open.
        if (editing != null) {
            return;
        }

        const handlePointerMove = (event: PointerEvent) => {
            const target = getInspectableTarget(event);
            if (target != null) {
                setHovered(target);
            }
        };

        const handleClick = (event: MouseEvent) => {
            const target = event.altKey
                ? getInspectableTarget(event)
                : undefined;
            if (target == null) {
                return;
            }

            event.preventDefault();
            event.stopPropagation();
            setEditing({
                element: target,
                flag: flagElements.find((item) => item.element === target)
                    ?.flag,
            });
        };

        document.addEventListener('pointermove', handlePointerMove, true);
        document.addEventListener('click', handleClick, true);

        return () => {
            document.removeEventListener(
                'pointermove',
                handlePointerMove,
                true,
            );
            document.removeEventListener('click', handleClick, true);
        };
    }, [editing, flagElements]);

    // The elements drawn now, read by the measuring loop below.
    const drawnRef = useRef<Element[]>([]);
    useEffect(() => {
        drawnRef.current = [
            ...flagElements.map(({ element }) => element),
            ...(inspected == null ? [] : [inspected]),
        ];
    });

    useEffect(() => {
        // One loop while the inspector is on. Scrolling, resizing, layout shifts, hiding, removal and class changes do
        // not all fire an event: compare the drawn elements once a frame and re-render on a change, so the outline,
        // label, markers and roles follow them.
        let last = '';
        let frame: number;
        const check = () => {
            const next = describeElements(drawnRef.current);
            if (next !== last) {
                last = next;
                refresh();
            }
            frame = window.requestAnimationFrame(check);
        };
        frame = window.requestAnimationFrame(check);

        return () => window.cancelAnimationFrame(frame);
    }, []);

    // Read on every render, not memoised: the element's classes may have changed since it was first hovered.
    const roles =
        inspected == null
            ? undefined
            : roleInspectorUtils.getElementRoles(inspected);

    const handleSubmit = ({ intendedRoles, note }: IRoleFlagFormValues) => {
        if (editing == null || roles == null) {
            return;
        }

        if (editing.flag == null) {
            roleFlagUtils.addFlag(
                roleInspectorUtils.createFlag({
                    element: editing.element,
                    roles,
                    intendedRoles,
                    note,
                }),
            );
        } else {
            roleFlagUtils.updateFlag(editing.flag.id, { intendedRoles, note });
        }

        setEditing(undefined);
    };

    const inspectedFlag = inspected == null ? undefined : findFlag(inspected);
    const rect = inspected?.getBoundingClientRect();

    // A branch of any open Radix dialog: a click or focus here does not close the dialog.
    return createPortal(
        <DismissableLayerBranch data-debug-panel="">
            {flagElements.map(({ flag, element }) => {
                const flagRect = element.getBoundingClientRect();

                return hasBox(flagRect) ? (
                    <RoleInspectorBox
                        key={flag.id}
                        rect={flagRect}
                        variant="flagged"
                    />
                ) : null;
            })}
            {inspected != null &&
                roles != null &&
                rect != null &&
                hasBox(rect) && (
                    <>
                        <RoleInspectorBox rect={rect} variant="inspected" />
                        {editing == null && (
                            <RoleInspectorLabel
                                element={inspected}
                                flag={inspectedFlag}
                                onFlag={() =>
                                    setEditing({
                                        element: inspected,
                                        flag: inspectedFlag,
                                    })
                                }
                                onRemoveFlag={() =>
                                    inspectedFlag != null &&
                                    roleFlagUtils.removeFlag(inspectedFlag.id)
                                }
                                roles={roles}
                                targetRect={rect}
                            />
                        )}
                    </>
                )}
            {/* The form stays open when its element hides or leaves the page, so a note being written is not lost. */}
            {editing != null && roles != null && (
                <RoleFlagForm
                    initialValues={editing.flag}
                    key={editing.flag?.id ?? 'new'}
                    onCancel={() => setEditing(undefined)}
                    onSubmit={handleSubmit}
                    roles={roles}
                />
            )}
        </DismissableLayerBranch>,
        document.body,
    );
};
