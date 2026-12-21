import { useEffect } from 'react';
import { useDebugContext } from '@/shared/components/debugProvider';

export const roleInspectorControlName = 'roleInspector:showRoles';

const storageKey = 'aragon.debug.showRoles';

const readStoredValue = (): boolean => {
    try {
        return window.localStorage.getItem(storageKey) === 'true';
    } catch {
        return false;
    }
};

const storeValue = (value: unknown) => {
    try {
        if (value === true) {
            window.localStorage.setItem(storageKey, 'true');
        } else {
            window.localStorage.removeItem(storageKey);
        }
    } catch {
        // Storage blocked: the toggle still works for this page view.
    }
};

/**
 * Registers the "Show roles" switch of the debug panel's "Design system" group, off by default and remembered in this
 * browser, and returns whether it is on.
 */
export const useRoleInspector = (): boolean => {
    const { values, registerControl, unregisterControl } = useDebugContext();

    useEffect(() => {
        registerControl({
            name: roleInspectorControlName,
            type: 'boolean',
            label: 'Show roles',
            group: 'Design system',
            value: readStoredValue(),
            onChange: storeValue,
        });

        return () => unregisterControl(roleInspectorControlName);
    }, [registerControl, unregisterControl]);

    return values[roleInspectorControlName] === true;
};
