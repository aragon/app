import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import {
    FormProvider,
    type UseFormReturn,
    useForm,
    useFormContext,
} from 'react-hook-form';
import { formErrorUtils } from '@/shared/utils/formErrorUtils';
import { useRunIfValid } from './useRunIfValid';

describe('useRunIfValid hook', () => {
    const focusFirstErrorSpy = jest.spyOn(formErrorUtils, 'focusFirstError');
    const requestFrameSpy = jest.spyOn(window, 'requestAnimationFrame');

    beforeEach(() => {
        focusFirstErrorSpy.mockImplementation(() => undefined);
        requestFrameSpy.mockImplementation((callback) => {
            callback(0);
            return 0;
        });
    });

    afterEach(() => {
        focusFirstErrorSpy.mockReset();
        requestFrameSpy.mockReset();
    });

    interface IFormData {
        title: string;
        actions: { receiver: string }[];
    }

    let form: UseFormReturn<IFormData>;

    // A form with a field outside the actions (the title) and a field of an action, both required.
    const createWrapper = (values: IFormData) => {
        const Wrapper: React.FC<{ children?: ReactNode }> = (props) => {
            form = useForm<IFormData>({ defaultValues: values });

            return (
                <FormProvider {...form}>
                    <input {...form.register('title', { required: true })} />
                    <input
                        {...form.register('actions.0.receiver', {
                            required: true,
                        })}
                    />
                    {props.children}
                </FormProvider>
            );
        };

        return Wrapper;
    };

    const renderTestHook = (values: IFormData) =>
        renderHook(() => useRunIfValid(), { wrapper: createWrapper(values) });

    it('runs the action when the given fields are valid, whatever the other fields hold', async () => {
        const onValid = jest.fn();
        const { result } = renderTestHook({
            title: '',
            actions: [{ receiver: '0x1' }],
        });

        await act(() => result.current({ fields: ['actions'], onValid }));

        expect(onValid).toHaveBeenCalled();
        expect(form.getFieldState('title').error).toBeUndefined();
        expect(focusFirstErrorSpy).not.toHaveBeenCalled();
    });

    it('runs nothing, shows the errors of the given fields and takes the user to the first one when one is invalid', async () => {
        const onValid = jest.fn();
        const { result } = renderTestHook({
            title: '',
            actions: [{ receiver: '' }],
        });

        await act(() => result.current({ fields: ['actions'], onValid }));

        expect(onValid).not.toHaveBeenCalled();
        expect(form.getFieldState('actions.0.receiver').error).toBeDefined();
        expect(form.getFieldState('title').error).toBeUndefined();
        expect(focusFirstErrorSpy).toHaveBeenCalledWith(
            {
                actions: [
                    { receiver: expect.objectContaining({ type: 'required' }) },
                ],
            },
            document,
        );
    });

    // `actions` is a list: the errors of all its items must reach the focus, not only the first item's.
    it('takes the user to an error in the second action', async () => {
        const onValid = jest.fn();
        const SecondAction = () => {
            const { register } = useFormContext<IFormData>();
            return (
                <input
                    {...register('actions.1.receiver', { required: true })}
                />
            );
        };
        const { result } = renderHook(() => useRunIfValid(), {
            wrapper: ({ children }) => {
                const Wrapper = createWrapper({
                    title: 'Title',
                    actions: [{ receiver: '0x1' }, { receiver: '' }],
                });
                return (
                    <Wrapper>
                        <SecondAction />
                        {children}
                    </Wrapper>
                );
            },
        });

        await act(() => result.current({ fields: ['actions'], onValid }));

        expect(onValid).not.toHaveBeenCalled();
        const [[errors]] = focusFirstErrorSpy.mock.calls;
        expect(
            formErrorUtils.getErrorEntries(errors).map((entry) => entry.path),
        ).toEqual(['actions.1.receiver']);
    });

    it('validates the whole form, as a submit, when no fields are given', async () => {
        const onValid = jest.fn();
        const onInvalid = jest.fn();
        const container = document.createElement('form');
        const { result } = renderTestHook({
            title: '',
            actions: [{ receiver: '0x1' }],
        });

        await act(() => result.current({ onValid, onInvalid, container }));

        expect(onValid).not.toHaveBeenCalled();
        expect(onInvalid).toHaveBeenCalledWith(
            expect.objectContaining({ title: expect.anything() }),
        );
        expect(focusFirstErrorSpy).toHaveBeenCalledWith(
            expect.objectContaining({ title: expect.anything() }),
            container,
        );
    });

    it('runs the action with the form values when the whole form is valid', async () => {
        const onValid = jest.fn();
        const { result } = renderTestHook({
            title: 'Title',
            actions: [{ receiver: '0x1' }],
        });

        await act(() => result.current({ onValid }));

        expect(onValid.mock.calls[0][0]).toEqual(
            expect.objectContaining({ title: 'Title' }),
        );
    });
});
