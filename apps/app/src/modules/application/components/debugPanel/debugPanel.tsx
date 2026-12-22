'use client';

import { Button, Heading, IconType } from '@aragon/gov-ui-kit';
import classNames from 'classnames';
import { Fragment, useEffect, useRef, useState } from 'react';
import { useDebugContext } from '@/shared/components/debugProvider/debugProvider';
import { useFeatureFlags } from '@/shared/components/featureFlagsProvider';
import { useTranslations } from '@/shared/components/translationsProvider';
import { useAddressImpersonation } from '../../hooks/useAddressImpersonation';
import {
    roleInspectorControlName,
    useRoleInspector,
} from '../../hooks/useRoleInspector';
import {
    spacingOverlayControlName,
    useSpacingOverlay,
} from '../../hooks/useSpacingOverlay';
import { useTokenPreview } from '../../hooks/useTokenPreview';
import { tokenPreviewUtils } from '../../utils/tokenPreviewUtils';
import { RoleInspectorLazy } from '../roleInspector/lazyRoleInspector';
import { SpacingOverlayLazy } from '../spacingOverlay/lazySpacingOverlay';
import { DebugPanelControl } from './debugPanelControl';
import { RoleFlagList } from './roleFlagList';
import { WorkspaceRegistryControls } from './workspaceRegistryControls';

// Rank of the toggles that lead their group, ahead of every other control.
const toggleRank: Record<string, number> = {
    [roleInspectorControlName]: -2,
    [spacingOverlayControlName]: -1,
};

// Feature flags left out of the panel: the panel's own flag, and the flags of the token modes, whose pickers under
// "Design system" already show and switch what the page renders (the flags set the default of an environment, changed in
// the CMS).
const hiddenFlags = new Set<string>([
    'debugPanel',
    ...tokenPreviewUtils.axes.map(({ featureFlag }) => featureFlag),
]);

const groupOrder: Record<string, number> = {
    Global: 0,
    'Feature flags': 1,
    Simulation: 2,
};

export const DebugPanel: React.FC = () => {
    const [isOpen, setIsOpen] = useState(false);

    const { controls, registerControl } = useDebugContext();
    useAddressImpersonation();
    useTokenPreview();
    const isRoleInspectorOn = useRoleInspector();
    const isSpacingOverlayOn = useSpacingOverlay();
    const { t } = useTranslations();
    const { snapshot: featureFlagsSnapshot, setOverride } = useFeatureFlags();

    const panelRef = useRef<HTMLDivElement>(null);

    const togglePanel = () => setIsOpen((current) => !current);

    useEffect(() => {
        registerControl({
            name: 'highlightSlots',
            type: 'boolean',
            label: 'Highlight slot components',
        });

        featureFlagsSnapshot.forEach((flag) => {
            if (hiddenFlags.has(flag.key)) {
                return;
            }

            registerControl({
                name: `featureFlag:${flag.key}`,
                type: 'boolean',
                label: flag.name,
                value: flag.enabled,
                group: 'Feature flags',
                onChange: (value) => {
                    if (typeof value === 'boolean') {
                        setOverride(flag.key, value);
                    }
                },
            });
        });
    }, [featureFlagsSnapshot, registerControl, setOverride]);

    useEffect(() => {
        const handleMouseDown = (event: MouseEvent) => {
            const isOutsideClick = !panelRef.current?.contains(
                event.target as Node,
            );
            setIsOpen((current) =>
                current && isOutsideClick ? false : current,
            );
        };

        document.addEventListener('mousedown', handleMouseDown);

        return () => document.removeEventListener('mousedown', handleMouseDown);
    }, []);

    const groupedControls = Object.groupBy(
        controls,
        ({ group }) => group ?? 'Global',
    );
    const groupNames = Object.keys(groupedControls).toSorted(
        (left, right) => (groupOrder[left] ?? 3) - (groupOrder[right] ?? 3),
    );

    const renderGroup = (group: string) => (
        // biome-ignore lint/plugin/noPrimitiveSpacing: debug panel, never shown to users
        <section className="flex flex-col gap-2" key={group}>
            <Heading size="h3">{group}</Heading>
            {/* biome-ignore lint/plugin/noPrimitiveSpacing: debug panel, never shown to users */}
            <div className="flex flex-col gap-2">
                {groupedControls[group]
                    ?.map((control, index) => ({
                        control,
                        // The two toggles lead their group: "Show roles", then "Show spacing".
                        rank: toggleRank[control.name] ?? index,
                    }))
                    .toSorted((left, right) => left.rank - right.rank)
                    .map(({ control }, index, sorted) => (
                        <Fragment key={control.name}>
                            <DebugPanelControl control={control} />
                            {/* The role flags follow the toggles. */}
                            {control.name === roleInspectorControlName &&
                                sorted[index + 1]?.control.name !==
                                    spacingOverlayControlName && (
                                    <RoleFlagList />
                                )}
                            {control.name === spacingOverlayControlName &&
                                sorted[index - 1]?.control.name ===
                                    roleInspectorControlName && (
                                    <RoleFlagList />
                                )}
                        </Fragment>
                    ))}
            </div>
        </section>
    );

    // One section per group of options, the workspace registry before "Simulation"; a rule separates them.
    const sections = groupNames.flatMap((group) =>
        group === 'Simulation'
            ? [
                  <WorkspaceRegistryControls key="workspaceRegistry" />,
                  renderGroup(group),
              ]
            : [renderGroup(group)],
    );

    return (
        <>
            {isRoleInspectorOn && <RoleInspectorLazy />}
            {isSpacingOverlayOn && <SpacingOverlayLazy />}
            {/* Halfway up: the support chat launcher owns the bottom-right corner and rests above the page footer. */}
            <Button
                className="fixed top-1/2 right-4.5 -translate-y-1/2"
                data-debug-panel=""
                iconLeft={IconType.SETTINGS}
                onClick={togglePanel}
                size="md"
                variant="secondary"
            />
            <div
                className={classNames(
                    // biome-ignore lint/plugin/noPrimitiveSpacing: debug panel, never shown to users
                    'fixed right-0 z-50 flex h-full w-full flex-col gap-4 border-l border-surface-secondary bg-surface-primary px-4 py-2 screen-sm:w-[480px]',
                    { hidden: !isOpen },
                )}
                data-debug-panel=""
                ref={panelRef}
            >
                <div className="flex flex-row justify-between">
                    <Heading size="h2">
                        {t('app.application.debugPanel.title')}
                    </Heading>
                    <Button
                        iconLeft={IconType.CLOSE}
                        onClick={togglePanel}
                        size="md"
                        variant="ghost"
                    />
                </div>
                {/* biome-ignore lint/plugin/noPrimitiveSpacing: debug panel, never shown to users */}
                <div className="flex flex-col gap-4 overflow-y-auto">
                    {sections.map((section, index) => (
                        <Fragment key={section.key}>
                            {index > 0 && (
                                <hr className="border-surface-secondary" />
                            )}
                            {section}
                        </Fragment>
                    ))}
                </div>
            </div>
        </>
    );
};
