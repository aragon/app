// Setup testing-library DOM element matchers (e.g. toBeInTheDocument)
// See full list of matchers here (https://github.com/testing-library/jest-dom?tab=readme-ov-file#custom-matchers)
import '@testing-library/jest-dom';
import 'jest-canvas-mock';
import { TextDecoder, TextEncoder } from 'node:util';
import { mockFetch, mockTranslations, testLogger, timeUtils } from './utils';

// Setup test logger
testLogger.setup();

// Mock global fetch
mockFetch();

// Setup test translations
mockTranslations.setup();

// Setup test times
timeUtils.setup();

// Globally setup TextEncoder/TextDecoder needed by viem
Object.assign(global, { TextDecoder, TextEncoder });

// jsdom does not implement structuredClone, which @dagrejs/dagre relies on when
// laying out the permissions graph.
if (globalThis.structuredClone == null) {
    Object.defineProperty(globalThis, 'structuredClone', {
        value: <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T,
    });
}

// jsdom does not implement Blob.arrayBuffer, which the IPFS service relies on
// when checking the content of a pinned file.
if (typeof Blob !== 'undefined' && Blob.prototype.arrayBuffer == null) {
    Blob.prototype.arrayBuffer = function (this: Blob) {
        return new Promise<ArrayBuffer>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as ArrayBuffer);
            reader.onerror = () => reject(reader.error);
            reader.readAsArrayBuffer(this);
        });
    };
}

// jsdom does not implement scrollIntoView, which the wizards call to bring the first field with an error into view.
// A test that checks the scroll sets its own mock.
if (
    typeof Element !== 'undefined' &&
    typeof Element.prototype.scrollIntoView !== 'function'
) {
    Element.prototype.scrollIntoView = () => undefined;
}

// Mock ResizeObserver functionality
global.ResizeObserver = jest.fn().mockImplementation(() => ({
    observe: jest.fn(),
    unobserve: jest.fn(),
    disconnect: jest.fn(),
}));

// jsdom does not implement elementFromPoint, which TipTap's placeholder viewport
// tracking relies on when mounting the editor.
if (
    typeof document !== 'undefined' &&
    typeof document.elementFromPoint !== 'function'
) {
    document.elementFromPoint = () => null;
}

// Allow spying on library functions
jest.mock('react-hook-form', () => ({
    __esModule: true,
    ...jest.requireActual<object>('react-hook-form'),
}));
jest.mock('viem', () => ({
    __esModule: true,
    ...jest.requireActual<object>('viem'),
}));
jest.mock('next/font/local', () => ({
    __esModule: true,
    default: () => ({ className: '' }),
}));
