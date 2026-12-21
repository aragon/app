import { Button } from '@aragon/gov-ui-kit';
import { type CSSProperties, useLayoutEffect, useRef, useState } from 'react';
import {
    roleInspectorUtils,
    roleLayerLabels,
    roleLayers,
} from '../../../utils/roleInspectorUtils';
import { spacingStepUtils } from '../../../utils/spacingStepUtils';
import type { IRoleInspectorLabelProps } from './roleInspectorLabel.api';

const labelWidth = 320;
// The room the label needs before it is measured.
const roomNeeded = 160;

/**
 * Places the label flush on the top edge of the element, below it when there is no room above, inside it when it
 * fills the viewport: the pointer reaches the label without crossing another element.
 */
const getPosition = (
    targetRect: IRoleInspectorLabelProps['targetRect'],
    room: number,
): CSSProperties => {
    const left = Math.max(
        0,
        Math.min(targetRect.left, window.innerWidth - labelWidth),
    );

    if (targetRect.top >= room) {
        return { left, top: targetRect.top, transform: 'translateY(-100%)' };
    }

    if (targetRect.bottom <= window.innerHeight - room) {
        return { left, top: targetRect.bottom };
    }

    return { left, top: Math.max(0, targetRect.top) };
};

export const RoleInspectorLabel: React.FC<IRoleInspectorLabelProps> = (
    props,
) => {
    const { roles, element, targetRect, flag, onFlag, onRemoveFlag } = props;

    // The label grows with the roles, their descriptions and a flag, so it is placed by its measured height.
    const labelRef = useRef<HTMLElement>(null);
    const [height, setHeight] = useState(roomNeeded);
    useLayoutEffect(() => {
        const measured = labelRef.current?.offsetHeight;
        // Nothing measures until the label is laid out (or in a test DOM): keep the estimate.
        if (measured != null && measured > 0 && measured !== height) {
            setHeight(measured);
        }
    });
    const position = getPosition(targetRect, height);
    const changedLayers = roleLayers.filter(
        (layer) => flag?.intendedRoles[layer] != null,
    );

    // pointer-events-auto: an open dialog makes the body ignore the pointer, and the Flag button must still take it.
    return (
        <section
            aria-label="Roles"
            className="pointer-events-auto fixed z-[60] flex flex-col gap-related rounded-lg border border-surface-secondary bg-surface-primary p-inset-tight shadow-overlay"
            data-debug-panel=""
            ref={labelRef}
            style={{ ...position, width: labelWidth }}
        >
            <dl className="flex flex-col gap-tight">
                {roleLayers.map((layer) => {
                    const lines = roleInspectorUtils.getLayerLines(
                        roles,
                        layer,
                        {
                            stepOf: spacingStepUtils.isPreviewActive()
                                ? (entry) =>
                                      // A height or width is a size, not a space: it keeps its name.
                                      /height|width/.test(entry.property)
                                          ? undefined
                                          : spacingStepUtils.getStep(
                                                entry.role,
                                                spacingStepUtils.getDimension(
                                                    entry.property,
                                                ),
                                            )
                                : undefined,
                            pxOf:
                                element == null
                                    ? undefined
                                    : (entry) =>
                                          roleInspectorUtils.getSpacingPx(
                                              element,
                                              entry,
                                          ),
                        },
                    );

                    return (
                        <div className="flex flex-col" key={layer}>
                            <dt className="type-caption type-strong text-surface-primary">
                                {roleLayerLabels[layer]}
                            </dt>
                            {lines.length === 0 ? (
                                <dd className="type-caption text-surface-tertiary">
                                    None
                                </dd>
                            ) : (
                                lines.map((line) => (
                                    <dd
                                        className="flex flex-col"
                                        key={line.text}
                                    >
                                        <span className="type-caption type-mono text-surface-secondary">
                                            {line.text}
                                        </span>
                                        {line.description != null && (
                                            <span className="type-caption text-surface-tertiary">
                                                {line.description}
                                            </span>
                                        )}
                                    </dd>
                                ))
                            )}
                        </div>
                    );
                })}
            </dl>
            {flag == null ? (
                <div className="flex items-center justify-between gap-related">
                    <span className="type-caption text-surface-tertiary">
                        Tip: Alt-click (⌥) to flag
                    </span>
                    <Button onClick={onFlag} size="sm" variant="secondary">
                        Flag
                    </Button>
                </div>
            ) : (
                <div className="flex flex-col gap-tight rounded-lg bg-warning-subtle-tag p-inset-tight">
                    <span className="type-caption type-strong text-surface-primary">
                        Flagged
                    </span>
                    {changedLayers.length === 0 && (
                        <span className="type-caption text-surface-primary">
                            No role change
                        </span>
                    )}
                    {changedLayers.map((layer) => (
                        <span
                            className="type-caption text-surface-primary"
                            key={layer}
                        >
                            {roleLayerLabels[layer]} should be{' '}
                            {flag.intendedRoles[layer]}
                        </span>
                    ))}
                    {flag.note !== '' && (
                        <span className="type-caption text-surface-secondary">
                            {flag.note}
                        </span>
                    )}
                    <div className="flex justify-end gap-related">
                        <Button
                            onClick={onRemoveFlag}
                            size="sm"
                            variant="tertiary"
                        >
                            Remove
                        </Button>
                        <Button onClick={onFlag} size="sm" variant="secondary">
                            Edit
                        </Button>
                    </div>
                </div>
            )}
        </section>
    );
};
