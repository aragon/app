'use client';

import { useEffect, useRef } from 'react';
import {
    type PlausibleAnalyticsEventName,
    type PlausibleAnalyticsProps,
    plausibleAnalyticsUtils,
} from '@/shared/utils/plausibleAnalyticsUtils';

/**
 * Tracks the event once per showing of the component, also when strict mode runs its effects twice.
 */
export const useTrackShown = (
    eventName: PlausibleAnalyticsEventName,
    props?: PlausibleAnalyticsProps,
) => {
    const isTrackedRef = useRef(false);

    useEffect(() => {
        if (isTrackedRef.current) {
            return;
        }

        isTrackedRef.current = true;
        plausibleAnalyticsUtils.track(eventName, props);
    }, [eventName, props]);
};
