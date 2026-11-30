'use client';

import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { roleFlagUtils } from '../../utils/roleFlagUtils';
import { roleInspectorUtils } from '../../utils/roleInspectorUtils';
import { type IRoleFlagFormValues, RoleFlagForm } from './roleFlagForm';
import { RoleInspectorLabel } from './roleInspectorLabel';

/**
 * Elements the inspector leaves alone: the debug panel and the inspector's own label and form.
 */
const ignoredSelector = '[data-debug-panel]';

const getInspectableTarget = (event: Event): Element | undefined => {
    const { target } = event;

    return target instanceof Element && target.closest(ignoredSelector) == null
        ? target
        : undefined;
};

/**
 * Shows the design-token roles of the hovered element and flags an element on Option/Alt + click. Mounted by the
 * debug panel only while "Show roles" is on, so its document listeners exist only then.
 */
export const RoleInspector: React.FC = () => {
    const [hovered, setHovered] = useState<Element>();
    const [flagged, setFlagged] = useState<Element>();
    const [rect, setRect] = useState<DOMRect>();

    const inspected = flagged ?? hovered;

    useEffect(() => {
        // The form keeps the flagged element: hovering and Option + click pause while it is open.
        if (flagged != null) {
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
            setFlagged(target);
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
    }, [flagged]);

    useEffect(() => {
        if (inspected == null) {
            return;
        }

        const updateRect = () => setRect(inspected.getBoundingClientRect());
        updateRect();

        window.addEventListener('scroll', updateRect, true);
        window.addEventListener('resize', updateRect);

        return () => {
            window.removeEventListener('scroll', updateRect, true);
            window.removeEventListener('resize', updateRect);
        };
    }, [inspected]);

    const roles = useMemo(
        () =>
            inspected == null
                ? undefined
                : roleInspectorUtils.getElementRoles(inspected),
        [inspected],
    );

    if (inspected == null || roles == null || rect == null) {
        return null;
    }

    const handleSubmit = ({ intendedRoles, note }: IRoleFlagFormValues) => {
        roleFlagUtils.addFlag(
            roleInspectorUtils.createFlag({
                element: inspected,
                roles,
                intendedRoles,
                note,
            }),
        );
        setFlagged(undefined);
    };

    return createPortal(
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
            {flagged == null ? (
                <RoleInspectorLabel
                    onFlag={() => setFlagged(inspected)}
                    roles={roles}
                    targetRect={rect}
                />
            ) : (
                <RoleFlagForm
                    cssPath={roleInspectorUtils.getCssPath(flagged)}
                    onCancel={() => setFlagged(undefined)}
                    onSubmit={handleSubmit}
                    roles={roles}
                />
            )}
        </>,
        document.body,
    );
};
