import { act, render, renderHook, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import {
    FormProvider,
    type UseFormReturn,
    useFieldArray,
    useForm,
    useFormContext,
} from 'react-hook-form';
import { useFormField } from '@/shared/hooks/useFormField';
import { formErrorUtils } from '@/shared/utils/formErrorUtils';
import { type IRunIfValidParams, useRunIfValid } from './useRunIfValid';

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

    // Simulate and Download check the actions without a submit: their errors show on fields the user never touched.
    it('shows the errors of the checked fields, as a submit does, and leaves the other fields alone', async () => {
        let runIfValid: (params: IRunIfValidParams<IFormData>) => Promise<void>;
        const Field: React.FC<{ name: 'title' | 'actions.0.receiver' }> = ({
            name,
        }) => {
            const { alert, value, ...field } = useFormField<
                IFormData,
                typeof name
            >(name, { rules: { required: true }, label: name });
            return (
                <div>
                    <input aria-label={name} {...field} value={value} />
                    <p data-testid={`${name}-error`}>{alert?.message ?? ''}</p>
                </div>
            );
        };
        const Page: React.FC = () => {
            const methods = useForm<IFormData>({
                mode: 'onTouched',
                defaultValues: { title: '', actions: [{ receiver: '' }] },
            });
            form = methods;
            return (
                <FormProvider {...methods}>
                    <Runner />
                    <Field name="title" />
                    <Field name="actions.0.receiver" />
                </FormProvider>
            );
        };
        const Runner: React.FC = () => {
            runIfValid = useRunIfValid<IFormData>();
            return null;
        };
        render(<Page />);

        await act(() =>
            runIfValid({ fields: ['actions'], onValid: jest.fn() }),
        );

        expect(
            screen.getByTestId('actions.0.receiver-error'),
        ).not.toBeEmptyDOMElement();
        expect(screen.getByTestId('title-error')).toBeEmptyDOMElement();
    });

    // A list of actions, each with a receiver and a field named `type`, as a node of an error tree can hold.
    interface IListFormData {
        actions: { receiver: string; type: string }[];
    }

    const renderList = (actions: IListFormData['actions']) => {
        let listForm: UseFormReturn<IListFormData> | undefined;
        let ids: string[] = [];
        let isDirty = false;
        let runIfValid: (
            params: IRunIfValidParams<IListFormData>,
        ) => Promise<void> = () => Promise.resolve();

        const Runner: React.FC = () => {
            runIfValid = useRunIfValid<IListFormData>();
            return null;
        };

        const Page: React.FC = () => {
            const methods = useForm<IListFormData>({
                mode: 'onTouched',
                defaultValues: { actions },
            });
            listForm = methods;
            // Read in render, so the form keeps its dirty state up to date.
            isDirty = methods.formState.isDirty;
            const { fields } = useFieldArray({
                control: methods.control,
                name: 'actions',
            });
            ids = fields.map((field) => field.id);

            return (
                <FormProvider {...methods}>
                    <Runner />
                    {fields.map((field, index) => (
                        <div key={field.id}>
                            <input
                                {...methods.register(
                                    `actions.${index}.receiver`,
                                    { required: true },
                                )}
                            />
                            <input
                                {...methods.register(`actions.${index}.type`, {
                                    required: true,
                                })}
                            />
                        </div>
                    ))}
                </FormProvider>
            );
        };
        render(<Page />);

        return {
            getForm: () => listForm!,
            getIds: () => ids,
            getIsDirty: () => isDirty,
            run: () => runIfValid({ fields: ['actions'], onValid: jest.fn() }),
        };
    };

    it('touches only the fields with an error, even one named type', async () => {
        const list = renderList([{ receiver: '0x1', type: '' }]);

        await act(() => list.run());

        const form = list.getForm();
        expect(form.getFieldState('actions.0.type').isTouched).toBe(true);
        expect(form.getFieldState('actions.0.receiver').isTouched).toBe(false);
    });

    it('keeps the values, the dirty state and the list items as they were', async () => {
        const list = renderList([
            { receiver: '', type: 'a' },
            { receiver: '0x1', type: '' },
        ]);
        const form = list.getForm();
        const valuesBefore = structuredClone(form.getValues());
        const idsBefore = list.getIds();

        await act(() => list.run());

        expect(form.getValues()).toEqual(valuesBefore);
        expect(list.getIsDirty()).toBe(false);
        expect(list.getIds()).toEqual(idsBefore);
    });
});
