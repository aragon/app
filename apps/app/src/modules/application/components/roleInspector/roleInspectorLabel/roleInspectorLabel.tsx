import { Button } from '@aragon/gov-ui-kit';
import type { CSSProperties } from 'react';
import { roleInspectorUtils } from '../../../utils/roleInspectorUtils';
import { spacingStepUtils } from '../../../utils/spacingStepUtils';
import {
    roleInspectorLayerLabels,
    roleInspectorLayers,
} from '../roleInspectorLayers';
import type { IRoleInspectorLabelProps } from './roleInspectorLabel.api';

const labelWidth = 320;
const roomNeeded = 160;
const roomNeededWithFlag = 260;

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

    const position = getPosition(
        targetRect,
        flag == null ? roomNeeded : roomNeededWithFlag,
    );
    const changedLayers = roleInspectorLayers.filter(
        (layer) => flag?.intendedRoles[layer] != null,
    );

    return (
        <section
            aria-label="Roles"
            className="fixed z-[60] flex flex-col gap-related rounded-lg border border-surface-secondary bg-surface-primary p-inset-tight shadow-surface-md"
            data-debug-panel=""
            style={{ ...position, width: labelWidth }}
        >
            <dl className="flex flex-col gap-tight">
                {roleInspectorLayers.map((layer) => {
                    const lines = roleInspectorUtils.formatLayer(roles, layer, {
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
                    });

                    return (
                        <div className="flex flex-col" key={layer}>
                            <dt className="type-caption type-strong text-surface-primary">
                                {roleInspectorLayerLabels[layer]}
                            </dt>
                            {lines.length === 0 ? (
                                <dd className="type-caption text-surface-tertiary">
                                    None
                                </dd>
                            ) : (
                                lines.map((line) => (
                                    <dd
                                        className="type-caption type-mono text-surface-secondary"
                                        key={line}
                                    >
                                        {line}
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
                            {roleInspectorLayerLabels[layer]} should be{' '}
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
