'use client';

import {
    useEffect,
    useMemo,
    useReducer,
    useState,
    useSyncExternalStore,
} from 'react';
import { createPortal } from 'react-dom';
import { useRoleFlagElements } from '../../hooks/useRoleFlagElements';
import { type IRoleFlag, roleFlagUtils } from '../../utils/roleFlagUtils';
import { roleInspectorUtils } from '../../utils/roleInspectorUtils';
import { type IRoleFlagFormValues, RoleFlagForm } from './roleFlagForm';
import { RoleFlagMarker } from './roleFlagMarker';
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
    // Re-renders on scroll and resize, so the outline, label and markers follow their elements.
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

    useEffect(() => {
        let frame: number | undefined;
        const scheduleRefresh = () => {
            if (frame == null) {
                frame = window.requestAnimationFrame(() => {
                    frame = undefined;
                    refresh();
                });
            }
        };

        window.addEventListener('scroll', scheduleRefresh, true);
        window.addEventListener('resize', scheduleRefresh);

        return () => {
            window.removeEventListener('scroll', scheduleRefresh, true);
            window.removeEventListener('resize', scheduleRefresh);
            if (frame != null) {
                window.cancelAnimationFrame(frame);
            }
        };
    }, []);

    const roles = useMemo(
        () =>
            inspected == null
                ? undefined
                : roleInspectorUtils.getElementRoles(inspected),
        [inspected],
    );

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

    return createPortal(
        <div data-debug-panel="">
            {flagElements.map(({ flag, element }) => (
                <RoleFlagMarker
                    key={flag.id}
                    rect={element.getBoundingClientRect()}
                />
            ))}
            {inspected != null && roles != null && rect != null && (
                <>
                    <div
                        aria-hidden={true}
                        className="pointer-events-none fixed z-[60] ring-2 ring-accent-focus"
                        style={{
                            top: rect.top,
                            left: rect.left,
                            width: rect.width,
                            height: rect.height,
                        }}
                    />
                    {editing == null ? (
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
                    ) : (
                        <RoleFlagForm
                            initialValues={editing.flag}
                            key={editing.flag?.id ?? 'new'}
                            onCancel={() => setEditing(undefined)}
                            onSubmit={handleSubmit}
                            roles={roles}
                        />
                    )}
                </>
            )}
        </div>,
        document.body,
    );
};
