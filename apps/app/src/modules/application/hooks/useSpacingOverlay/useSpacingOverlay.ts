import { useEffect } from 'react';
import { useDebugContext } from '@/shared/components/debugProvider';

export const spacingOverlayControlName = 'spacingOverlay:show';

const storageKey = 'aragon.debug.showSpacing';

const readStoredValue = (): boolean => {
    try {
        return window.localStorage.getItem(storageKey) === 'true';
    } catch {
        return false;
    }
};

export const storeSpacingOverlayValue = (value: unknown) => {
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
 * Registers the "Show spacing" switch of the debug panel's "Design system" group, off by default and remembered in this
 * browser, and returns whether it is on.
 */
export const useSpacingOverlay = (): boolean => {
    const { values, registerControl, unregisterControl } = useDebugContext();

    useEffect(() => {
        registerControl({
            name: spacingOverlayControlName,
            type: 'boolean',
            label: 'Show spacing',
            group: 'Design system',
            value: readStoredValue(),
            onChange: storeSpacingOverlayValue,
        });

        return () => unregisterControl(spacingOverlayControlName);
    }, [registerControl, unregisterControl]);

    return values[spacingOverlayControlName] === true;
};
