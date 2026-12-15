import { renderHook } from '@testing-library/react';
import * as ReactHookForm from 'react-hook-form';
import { useFormField } from './useFormField';

describe('useFormField hook', () => {
    const useControllerSpy = jest.spyOn(ReactHookForm, 'useController');

    // One change handler per field name, as `useController` gives it.
    const onChangeByName = new Map<string, jest.Mock>();
    const onChangeOf = (name: string) => {
        const onChange = onChangeByName.get(name) ?? jest.fn();
        onChangeByName.set(name, onChange);
        return onChange;
    };

    afterEach(() => {
        useControllerSpy.mockReset();
    });

    it('register the form field with the specified name and options and returns the field values', () => {
        const name = 'title';
        const options = { disabled: false, defaultValue: 'My title' };
        const fieldValues = { field: { value: 'My title' }, fieldState: {} };
        useControllerSpy.mockReturnValue(
            fieldValues as unknown as ReactHookForm.UseControllerReturn,
        );
        const { result } = renderHook(() =>
            useFormField<ReactHookForm.FieldValues, string>(name, options),
        );
        expect(useControllerSpy).toHaveBeenCalledWith({ name, ...options });
        expect(result.current).toEqual(
            expect.objectContaining(fieldValues.field),
        );
    });

    // Inputs that report their value when they mount must not validate a field the user has not touched.
    it.each([
        ['the same value', 'abc', 'abc', false],
        [
            'an equal object',
            { address: '0x1' },
            { address: '0x1', name: undefined },
            false,
        ],
        ['undefined for an empty field', undefined, undefined, false],
        ['a new value', 'abc', 'abd', true],
        ['a new object', { address: '0x1' }, { address: '0x2' }, true],
        ['another date', new Date(1), new Date(2), true],
    ])(
        'on %s, passes the change on only when the rendered value changes',
        (_, renderedValue, newValue, isChange) => {
            const onChange = jest.fn();
            useControllerSpy.mockReturnValue({
                field: { onChange, value: renderedValue },
                fieldState: {},
            } as unknown as ReactHookForm.UseControllerReturn);
            const { result } = renderHook(() =>
                useFormField<ReactHookForm.FieldValues, string>('receiver', {
                    fieldPrefix: 'actions.0',
                }),
            );

            result.current.onChange(newValue);

            expect(onChange).toHaveBeenCalledTimes(isChange ? 1 : 0);
        },
    );

    it('compares a handler kept from an older render with the latest rendered value', () => {
        const onChange = jest.fn();
        const mockField = (value: string) =>
            useControllerSpy.mockReturnValue({
                field: { onChange, value },
                fieldState: {},
            } as unknown as ReactHookForm.UseControllerReturn);
        mockField('old');
        const { result, rerender } = renderHook(() =>
            useFormField<ReactHookForm.FieldValues, string>('receiver'),
        );
        const firstHandler = result.current.onChange;

        mockField('new');
        rerender();

        firstHandler('new');
        expect(onChange).not.toHaveBeenCalled();

        firstHandler('old');
        expect(onChange).toHaveBeenCalledTimes(1);
    });

    it("gives react-hook-form the field's element, marked with the field's path for the scroll to errors", () => {
        const fieldRef = jest.fn();
        useControllerSpy.mockReturnValue({
            field: { ref: fieldRef },
            fieldState: {},
        } as unknown as ReactHookForm.UseControllerReturn);
        const { result } = renderHook(() =>
            useFormField<ReactHookForm.FieldValues, string>('gauge', {
                fieldPrefix: 'actions.0',
            }),
        );
        const element = document.createElement('div');

        result.current.ref(element);

        expect(fieldRef).toHaveBeenCalledWith(element);
        expect(element).toHaveAttribute('data-form-field', 'actions.0.gauge');
    });

    it('returns critical variant when field has error', () => {
        const fieldState = { error: 'some-error' };
        const fieldValues = { field: {}, fieldState };
        useControllerSpy.mockReturnValue(
            fieldValues as unknown as ReactHookForm.UseControllerReturn,
        );
        const { result } = renderHook(() =>
            useFormField<ReactHookForm.FieldValues, string>('field'),
        );
        expect(result.current.variant).toEqual('critical');
    });

    it('returns default variant when field has no error', () => {
        const fieldState = { error: undefined };
        const fieldValues = { field: {}, fieldState };
        useControllerSpy.mockReturnValue(
            fieldValues as unknown as ReactHookForm.UseControllerReturn,
        );
        const { result } = renderHook(() =>
            useFormField<ReactHookForm.FieldValues, string>('field'),
        );
        expect(result.current.variant).toEqual('default');
    });

    it('returns correct alert message when field has error', () => {
        const error = { type: 'required' };
        const fieldState = { error };
        const fieldValues = { field: {}, fieldState };
        const label = 'Summary';
        useControllerSpy.mockReturnValue(
            fieldValues as unknown as ReactHookForm.UseControllerReturn,
        );
        const { result } = renderHook(() =>
            useFormField<ReactHookForm.FieldValues, string>('field-name', {
                label,
            }),
        );
        expect(result.current.alert?.message).toMatch(
            /formField.error.required \(name=Summary/,
        );
        expect(result.current.alert?.variant).toEqual('critical');
    });

    it('defaults alert message field name to name property when label is not set', () => {
        const error = { type: 'minLength' };
        const fieldState = { error };
        const fieldValues = { field: {}, fieldState };
        const name = 'field-name';
        useControllerSpy.mockReturnValue(
            fieldValues as unknown as ReactHookForm.UseControllerReturn,
        );
        const { result } = renderHook(() =>
            useFormField<ReactHookForm.FieldValues, string>(name),
        );
        expect(result.current.alert?.message).toMatch(
            /formField.error.minLength \(name=field-name/,
        );
    });

    it('returns alert set to undefined when field has no errors', () => {
        const fieldState = { error: undefined };
        const fieldValues = { field: {}, fieldState };
        useControllerSpy.mockReturnValue(
            fieldValues as unknown as ReactHookForm.UseControllerReturn,
        );
        const { result } = renderHook(() =>
            useFormField<ReactHookForm.FieldValues, string>('field'),
        );
        expect(result.current.alert).toBeUndefined();
    });

    it('appends the fieldPrefix to the field name when specified', () => {
        const name = 'test';
        const fieldPrefix = 'proposalContext';
        const expectedName = `${fieldPrefix}.${name}`;
        const fieldValues = { field: {}, fieldState: {} };
        useControllerSpy.mockReturnValue(
            fieldValues as unknown as ReactHookForm.UseControllerReturn,
        );
        renderHook(() =>
            useFormField<ReactHookForm.FieldValues, string>(name, {
                fieldPrefix,
            }),
        );
        expect(useControllerSpy).toHaveBeenCalledWith(
            expect.objectContaining({ name: expectedName }),
        );
    });

    it('uses the min value set on the rule to generate the alert message', () => {
        const error = { type: 'min' };
        const fieldState = { error };
        const fieldValues = { field: {}, fieldState };
        const fieldName = 'amount';
        useControllerSpy.mockReturnValue(
            fieldValues as unknown as ReactHookForm.UseControllerReturn,
        );
        const rules = { min: 10 };
        const { result } = renderHook(() =>
            useFormField<ReactHookForm.FieldValues, string>(fieldName, {
                rules,
            }),
        );
        expect(result.current.alert?.message).toMatch(
            /formField.error.min \(name=amount,value=10\)/,
        );
    });

    it('uses the max value set on the rule to generate the alert message', () => {
        const error = { type: 'max' };
        const fieldState = { error };
        const fieldValues = { field: {}, fieldState };
        const fieldName = 'tokens';
        useControllerSpy.mockReturnValue(
            fieldValues as unknown as ReactHookForm.UseControllerReturn,
        );
        const rules = { max: 123 };
        const { result } = renderHook(() =>
            useFormField<ReactHookForm.FieldValues, string>(fieldName, {
                rules,
            }),
        );
        expect(result.current.alert?.message).toMatch(
            /formField.error.max \(name=tokens,value=123\)/,
        );
    });

    // NOTE: This behavior is currently disabled by default because automatic sanitization on blur
    // can break inputs that rely on formatted display values (for example numeric inputs with suffixes).
    // Sanitization is still available via explicit `sanitizeOnBlur: true`, but we no longer guarantee
    // that every field sanitizes by default, so this spec is skipped.
    it('sanitizes input value on blur before forwarding onChange', () => {
        const onChange = jest.fn();
        const onBlur = jest.fn();
        const field = {
            onChange,
            onBlur,
        } as unknown as ReactHookForm.UseControllerReturn['field'];
        useControllerSpy.mockReturnValue({
            field,
            fieldState: {},
        } as unknown as ReactHookForm.UseControllerReturn);

        const { result } = renderHook(() =>
            useFormField<ReactHookForm.FieldValues, string>('field', {
                trimOnBlur: true,
                sanitizeOnBlur: true,
            }),
        );

        // call returned onBlur with a synthetic event carrying a value
        (
            result.current.onBlur as unknown as (e: {
                target: { value: string };
            }) => void
        )({
            target: { value: '  \u0000<script>hi</script>  ' },
        });
        expect(onChange).toHaveBeenCalledWith('hi');
        expect(onBlur).toHaveBeenCalled();
    });

    // NOTE: Same as above, multiline sanitization on blur is now an opt-in behavior.
    // Since the default no longer enforces sanitization, this expectation would be misleading,
    // therefore the test is skipped.
    it('supports multiline sanitize mode preserving newlines and tabs', () => {
        const onChange = jest.fn();
        const onBlur = jest.fn();
        const field = {
            onChange,
            onBlur,
        } as unknown as ReactHookForm.UseControllerReturn['field'];
        useControllerSpy.mockReturnValue({
            field,
            fieldState: {},
        } as unknown as ReactHookForm.UseControllerReturn);

        const { result } = renderHook(() =>
            useFormField<ReactHookForm.FieldValues, string>('field', {
                trimOnBlur: false,
                sanitizeMode: 'multiline',
                sanitizeOnBlur: true,
            }),
        );

        (
            result.current.onBlur as unknown as (e: {
                target: { value: string };
            }) => void
        )({
            target: { value: ' line1\r\n\tline2\n\u0000line3 ' },
        });
        expect(onChange).toHaveBeenCalledWith('line1\n\tline2\nline3');
        expect(onBlur).toHaveBeenCalled();
    });

    it('skips sanitization when sanitizeOnBlur is false', () => {
        const onChange = jest.fn();
        const onBlur = jest.fn();
        const field = {
            onChange,
            onBlur,
        } as unknown as ReactHookForm.UseControllerReturn['field'];
        useControllerSpy.mockReturnValue({
            field,
            fieldState: {},
        } as unknown as ReactHookForm.UseControllerReturn);

        const { result } = renderHook(() =>
            useFormField<ReactHookForm.FieldValues, string>('field', {
                sanitizeOnBlur: false,
                trimOnBlur: true,
            }),
        );

        (
            result.current.onBlur as unknown as (e: {
                target: { value: string };
            }) => void
        )({
            target: { value: '  should not change value  ' },
        });
        expect(onChange).not.toHaveBeenCalled();
        expect(onBlur).toHaveBeenCalled();
    });

    it('returns the same change handler across renders of one field, and a new one when the field moves', () => {
        useControllerSpy.mockImplementation(
            ({ name }) =>
                ({
                    field: { onChange: onChangeOf(name) },
                    fieldState: {},
                }) as unknown as ReactHookForm.UseControllerReturn,
        );
        const { result, rerender } = renderHook(
            ({ prefix }) =>
                useFormField<ReactHookForm.FieldValues, string>('receiver', {
                    fieldPrefix: prefix,
                }),
            { initialProps: { prefix: 'actions.0' } },
        );
        const first = result.current.onChange;

        rerender({ prefix: 'actions.0' });
        expect(result.current.onChange).toBe(first);

        rerender({ prefix: 'actions.1' });
        expect(result.current.onChange).not.toBe(first);
    });
});
