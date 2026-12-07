import { renderHook } from '@testing-library/react';
import type {
    IDebugContext,
    IDebugContextControl,
} from '@/shared/components/debugProvider';
import * as debugProvider from '@/shared/components/debugProvider';
import { roleInspectorControlName, useRoleInspector } from './useRoleInspector';

describe('useRoleInspector', () => {
    const mockRegisterControl = jest.fn();
    const mockUnregisterControl = jest.fn();
    const useDebugContextSpy = jest.spyOn(debugProvider, 'useDebugContext');

    const mockContext = (values: Record<string, unknown> = {}) =>
        useDebugContextSpy.mockReturnValue({
            values,
            registerControl: mockRegisterControl,
            unregisterControl: mockUnregisterControl,
            controls: [],
            updateValue: jest.fn(),
        } as IDebugContext);

    const getControl = () =>
        mockRegisterControl.mock.calls[0][0] as IDebugContextControl;

    afterEach(() => {
        mockRegisterControl.mockReset();
        mockUnregisterControl.mockReset();
        useDebugContextSpy.mockReset();
        window.localStorage.clear();
    });

    it('registers an off "Show roles" switch in the Design system group', () => {
        mockContext();
        renderHook(() => useRoleInspector());

        expect(getControl()).toEqual(
            expect.objectContaining({
                name: roleInspectorControlName,
                type: 'boolean',
                label: 'Show roles',
                group: 'Design system',
                value: false,
            }),
        );
    });

    it('starts on when the switch was left on in this browser', () => {
        window.localStorage.setItem('aragon.debug.showRoles', 'true');
        mockContext();
        renderHook(() => useRoleInspector());

        expect(getControl().value).toBe(true);
    });

    it('remembers the switch when it changes', () => {
        mockContext();
        renderHook(() => useRoleInspector());

        getControl().onChange?.(true);
        expect(window.localStorage.getItem('aragon.debug.showRoles')).toBe(
            'true',
        );

        getControl().onChange?.(false);
        expect(
            window.localStorage.getItem('aragon.debug.showRoles'),
        ).toBeNull();
    });

    it('returns whether the switch is on', () => {
        mockContext({ [roleInspectorControlName]: true });
        const { result } = renderHook(() => useRoleInspector());

        expect(result.current).toBe(true);
    });

    it('unregisters the switch on unmount', () => {
        mockContext();
        const { unmount } = renderHook(() => useRoleInspector());
        unmount();

        expect(mockUnregisterControl).toHaveBeenCalledWith(
            roleInspectorControlName,
        );
    });
});
