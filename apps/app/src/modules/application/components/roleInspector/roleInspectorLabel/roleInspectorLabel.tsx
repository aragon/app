import { Button } from '@aragon/gov-ui-kit';
import type { CSSProperties } from 'react';
import { roleInspectorUtils } from '../../../utils/roleInspectorUtils';
import {
    roleInspectorLayerLabels,
    roleInspectorLayers,
} from '../roleInspectorLayers';
import type { IRoleInspectorLabelProps } from './roleInspectorLabel.api';

const labelWidth = 320;
const roomNeeded = 160;

/**
 * Places the label flush on the top edge of the element, below it when there is no room above, inside it when it
 * fills the viewport: the pointer reaches the label without crossing another element.
 */
const getPosition = (
    targetRect: IRoleInspectorLabelProps['targetRect'],
): CSSProperties => {
    const left = Math.max(
        0,
        Math.min(targetRect.left, window.innerWidth - labelWidth),
    );

    if (targetRect.top >= roomNeeded) {
        return { left, top: targetRect.top, transform: 'translateY(-100%)' };
    }

    if (targetRect.bottom <= window.innerHeight - roomNeeded) {
        return { left, top: targetRect.bottom };
    }

    return { left, top: Math.max(0, targetRect.top) };
};

export const RoleInspectorLabel: React.FC<IRoleInspectorLabelProps> = (
    props,
) => {
    const { roles, targetRect, onFlag } = props;

    return (
        <section
            aria-label="Element roles"
            className="fixed z-[60] flex flex-col gap-related rounded-lg border border-surface-secondary bg-surface-primary p-inset-tight shadow-surface-md"
            data-debug-panel=""
            style={{ ...getPosition(targetRect), width: labelWidth }}
        >
            <dl className="flex flex-col gap-tight">
                {roleInspectorLayers.map((layer) => {
                    const lines = roleInspectorUtils.formatLayer(roles, layer);

                    return (
                        <div className="flex flex-col" key={layer}>
                            <dt className="type-caption type-strong text-surface-primary">
                                {roleInspectorLayerLabels[layer]}
                            </dt>
                            {lines.length === 0 ? (
                                <dd className="type-caption text-surface-tertiary">
                                    no role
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
            <div className="flex items-center justify-between gap-related">
                <span className="type-caption text-surface-tertiary">
                    Option/Alt + click to flag
                </span>
                <Button onClick={onFlag} size="sm" variant="secondary">
                    Flag
                </Button>
            </div>
        </section>
    );
};
