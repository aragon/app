import { screen } from '@testing-library/react';
import type { FieldErrors } from 'react-hook-form';
import { formErrorUtils } from './formErrorUtils';

describe('formErrorUtils', () => {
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

        it('leaves out the error of a whole list', () => {
            const errors = {
                actions: {
                    root: { type: 'minLength', message: '' },
                    0: { amount: { type: 'required', message: '' } },
                },
            } as unknown as FieldErrors;

            expect(
                formErrorUtils.getErrorEntries(errors).map(({ path }) => path),
            ).toEqual(['actions.0.amount']);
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
