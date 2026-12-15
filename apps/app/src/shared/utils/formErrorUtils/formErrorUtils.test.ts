import { screen } from '@testing-library/react';
import type { FieldErrors } from 'react-hook-form';
import { formErrorUtils } from './formErrorUtils';

describe('formErrorUtils', () => {
    describe('normalisePath', () => {
        it.each([
            ['actions.[0].amount', 'actions.0.amount'],
            ['actions[0].amount', 'actions.0.amount'],
            ['actions.0.amount', 'actions.0.amount'],
            ['a.[1].b.[22].c', 'a.1.b.22.c'],
        ])('writes %s as %s', (path, expected) => {
            expect(formErrorUtils.normalisePath(path)).toBe(expected);
        });
    });

    describe('getErrorEntries', () => {
        it('returns the path of every field with an error, in nested objects and lists, with its registered element', () => {
            const ref = document.createElement('input');
            const errors = {
                title: { type: 'required', message: '', ref },
                actions: [
                    undefined,
                    {
                        amount: { type: 'min', message: '' },
                        receiver: { type: 'validate', message: '' },
                    },
                ],
            } as unknown as FieldErrors;

            expect(formErrorUtils.getErrorEntries(errors)).toEqual([
                { path: 'title', ref },
                { path: 'actions.1.amount', ref: undefined },
                { path: 'actions.1.receiver', ref: undefined },
            ]);
        });

        it('names the error of a whole list <list>.root', () => {
            const errors = {
                actions: {
                    root: { type: 'minLength', message: '' },
                    0: { amount: { type: 'required', message: '' } },
                },
            } as unknown as FieldErrors;

            expect(
                formErrorUtils.getErrorEntries(errors).map(({ path }) => path),
            ).toEqual(['actions.0.amount', 'actions.root']);
        });
    });

    describe('focusFirstError', () => {
        const scrollIntoView = jest.fn();
        const originalMatchMedia = window.matchMedia;
        const originalGetClientRects = Element.prototype.getClientRects;

        beforeEach(() => {
            Element.prototype.scrollIntoView = scrollIntoView;
            // jsdom has no layout: every element gets a box here, unless a test says otherwise.
            Element.prototype.getClientRects = () =>
                [{}] as unknown as DOMRectList;
        });

        afterEach(() => {
            scrollIntoView.mockReset();
            window.matchMedia = originalMatchMedia;
            Element.prototype.getClientRects = originalGetClientRects;
            document.body.innerHTML = '';
        });

        const error = { type: 'required', message: '' };

        it('scrolls to the first field with an error in page order, not in error order, and focuses it', () => {
            document.body.innerHTML = `
                <form>
                    <input name="title" />
                    <textarea name="actions.0.receiver"></textarea>
                    <input name="actions.0.amount" />
                </form>`;
            const errors = {
                actions: [{ amount: error, receiver: error }],
            } as unknown as FieldErrors;

            formErrorUtils.focusFirstError(errors);

            const receiver = document.querySelector(
                '[name="actions.0.receiver"]',
            );
            expect(receiver).toHaveFocus();
            expect(scrollIntoView.mock.contexts).toEqual([receiver]);
            expect(scrollIntoView).toHaveBeenCalledWith({
                block: 'center',
                behavior: 'smooth',
            });
        });

        it('finds a field by the element react-hook-form registered for it, when it has no name', () => {
            document.body.innerHTML = `
                <form>
                    <div id="custom" tabindex="0">Pick a date</div>
                    <input name="title" />
                </form>`;
            const custom = document.getElementById('custom')!;
            const errors = {
                date: { ...error, ref: custom },
                title: error,
            } as unknown as FieldErrors;

            formErrorUtils.focusFirstError(errors);

            expect(custom).toHaveFocus();
            expect(scrollIntoView.mock.contexts).toEqual([custom]);
        });

        it('finds the error of a whole list by the element named after the list', () => {
            document.body.innerHTML = `
                <form>
                    <div name="permissionSelectors"><button type="button">Remove</button></div>
                    <input name="title" />
                </form>`;
            const errors = {
                permissionSelectors: { root: error },
                title: error,
            } as unknown as FieldErrors;

            formErrorUtils.focusFirstError(errors);

            expect(screen.getByRole('button')).toHaveFocus();
            expect(scrollIntoView.mock.contexts).toEqual([
                document.querySelector('[name="permissionSelectors"]'),
            ]);
        });

        it('finds a field by the element useFormField marked with its path', () => {
            document.body.innerHTML = `
                <form>
                    <div data-form-field="actions.0.gauge"><button type="button">Select gauge</button></div>
                    <input name="title" />
                </form>`;
            // react-hook-form keeps a proxy, not the element, as the ref of a `useController` field.
            const errors = {
                actions: [{ gauge: { ...error, ref: { focus: jest.fn() } } }],
                title: error,
            } as unknown as FieldErrors;

            formErrorUtils.focusFirstError(errors);

            expect(screen.getByRole('button')).toHaveFocus();
        });

        it('skips a control with no box, such as a hidden file input, for the next shown one', () => {
            document.body.innerHTML = `
                <div name="upload">
                    <input type="file" id="file" />
                    <button type="button">Upload</button>
                </div>`;
            const file = document.getElementById('file');
            Element.prototype.getClientRects = function (this: Element) {
                return (this === file ? [] : [{}]) as unknown as DOMRectList;
            };

            formErrorUtils.focusFirstError({
                upload: error,
            } as unknown as FieldErrors);

            expect(screen.getByRole('button')).toHaveFocus();
        });

        it('focuses a field element set to tabindex -1 itself, not the destructive control inside it', () => {
            document.body.innerHTML = `
                <form>
                    <fieldset name="permissionSelectors" tabindex="-1">
                        <button type="button">Remove</button>
                    </fieldset>
                </form>`;

            formErrorUtils.focusFirstError({
                permissionSelectors: { root: error },
            } as unknown as FieldErrors);

            const list = document.querySelector('fieldset');
            expect(list).toHaveFocus();
            expect(screen.getByRole('button')).not.toHaveFocus();
            expect(scrollIntoView.mock.contexts).toEqual([list]);
        });

        it('finds a field named with a bracketed index, as the action forms name theirs', () => {
            document.body.innerHTML = `
                <form>
                    <div data-form-field="actions.[0].amount"><input id="amount" /></div>
                    <input name="actions[1].receiver" />
                </form>`;
            const errors = {
                actions: [{ amount: error }, { receiver: error }],
            } as unknown as FieldErrors;

            formErrorUtils.focusFirstError(errors);

            expect(document.getElementById('amount')).toHaveFocus();
        });

        it('ignores a registered element outside the container', () => {
            document.body.innerHTML = `
                <input id="outside" />
                <form id="form"><input name="title" /></form>`;
            const errors = {
                other: {
                    ...error,
                    ref: document.getElementById('outside'),
                },
                title: error,
            } as unknown as FieldErrors;

            formErrorUtils.focusFirstError(
                errors,
                document.getElementById('form')!,
            );

            expect(document.querySelector('[name="title"]')).toHaveFocus();
        });

        it('focuses the enabled control inside a named wrapper, else its first focusable element', () => {
            document.body.innerHTML = `
                <div name="amount">
                    <button type="button">Select</button>
                    <input id="amount-input" disabled />
                </div>`;
            const errors = { amount: error } as unknown as FieldErrors;

            formErrorUtils.focusFirstError(errors);
            expect(screen.getByRole('button')).toHaveFocus();

            document
                .getElementById('amount-input')
                ?.removeAttribute('disabled');
            formErrorUtils.focusFirstError(errors);
            expect(document.getElementById('amount-input')).toHaveFocus();
        });

        it('stands a hidden bubble input, as Radix renders for a checkbox, for its parent field', () => {
            document.body.innerHTML = `
                <div id="field">
                    <button type="button" role="checkbox" aria-checked="false">Agree</button>
                    <input type="checkbox" name="agree" aria-hidden="true" tabindex="-1" />
                </div>`;

            formErrorUtils.focusFirstError({
                agree: error,
            } as unknown as FieldErrors);

            expect(screen.getByRole('checkbox')).toHaveFocus();
            expect(scrollIntoView.mock.contexts).toEqual([
                document.getElementById('field'),
            ]);
        });

        it('stands an element with no box for its parent field', () => {
            document.body.innerHTML = `
                <div id="field">
                    <input type="hidden" name="token" />
                    <button type="button">Pick a token</button>
                </div>`;
            const hidden = document.querySelector('[name="token"]')!;
            Element.prototype.getClientRects = function (this: Element) {
                return (this === hidden ? [] : [{}]) as unknown as DOMRectList;
            };

            formErrorUtils.focusFirstError({
                token: error,
            } as unknown as FieldErrors);

            expect(screen.getByRole('button')).toHaveFocus();
            expect(scrollIntoView.mock.contexts).toEqual([
                document.getElementById('field'),
            ]);
        });

        it('jumps without a smooth scroll for reduced motion', () => {
            window.matchMedia = jest.fn(
                () => ({ matches: true }) as MediaQueryList,
            );
            document.body.innerHTML = '<input name="title" />';

            formErrorUtils.focusFirstError({
                title: error,
            } as unknown as FieldErrors);

            expect(scrollIntoView).toHaveBeenCalledWith({
                block: 'center',
                behavior: 'auto',
            });
        });

        it('scrolls to the first error message when no field with an error has an element', () => {
            document.body.innerHTML = `
                <div role="alert" data-variant="info">A note</div>
                <div role="alert" data-variant="critical">The date is invalid</div>`;

            formErrorUtils.focusFirstError({
                startTime: error,
            } as unknown as FieldErrors);

            expect(scrollIntoView.mock.contexts).toEqual([
                document.querySelector('[data-variant="critical"]'),
            ]);
        });

        it('looks only inside the given container, and does nothing when no field with an error is there', () => {
            document.body.innerHTML = `
                <input name="title" />
                <form id="other"></form>`;

            formErrorUtils.focusFirstError(
                { title: error } as unknown as FieldErrors,
                document.getElementById('other')!,
            );

            expect(scrollIntoView).not.toHaveBeenCalled();
            expect(document.body).toHaveFocus();
        });
    });
});
