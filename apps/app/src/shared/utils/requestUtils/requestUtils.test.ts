/**
 * @jest-environment node
 */
import { requestUtils } from './requestUtils';

describe('request utils', () => {
    const createStreamRequest = (chunks: Uint8Array[]) => {
        const stream = new ReadableStream<Uint8Array>({
            start: (controller) => {
                for (const chunk of chunks) {
                    controller.enqueue(chunk);
                }
                controller.close();
            },
        });

        // A streamed body has no Content-Length, like a chunked request.
        return new Request('https://app.example.org/api/activity', {
            method: 'POST',
            body: stream,
            duplex: 'half',
        } as RequestInit);
    };

    describe('readText', () => {
        it('returns the body as text', async () => {
            const request = new Request('https://app.example.org/api', {
                method: 'POST',
                body: '{"a":"é"}',
            });

            await expect(requestUtils.readText(request, 100)).resolves.toBe(
                '{"a":"é"}',
            );
        });

        it('returns an empty text for a request without a body', async () => {
            const request = new Request('https://app.example.org/api');

            await expect(requestUtils.readText(request, 100)).resolves.toBe('');
        });

        it('refuses a declared Content-Length above the limit without reading', async () => {
            const request = new Request('https://app.example.org/api', {
                method: 'POST',
                body: 'a'.repeat(10),
                headers: { 'content-length': '101' },
            });
            const textSpy = jest.spyOn(request, 'text');

            await expect(
                requestUtils.readText(request, 100),
            ).resolves.toBeUndefined();
            expect(textSpy).not.toHaveBeenCalled();
        });

        it('stops reading a body without Content-Length once it passes the limit', async () => {
            const chunk = new Uint8Array(60).fill(97);
            const request = createStreamRequest([chunk, chunk, chunk]);

            await expect(
                requestUtils.readText(request, 100),
            ).resolves.toBeUndefined();
            expect(request.bodyUsed).toBe(true);
        });

        it('accepts a streamed body up to the limit', async () => {
            const chunk = new Uint8Array(50).fill(97);
            const request = createStreamRequest([chunk, chunk]);

            await expect(requestUtils.readText(request, 100)).resolves.toBe(
                'a'.repeat(100),
            );
        });

        it('refuses a body that is not valid UTF-8', async () => {
            const request = createStreamRequest([new Uint8Array([0xff, 0xfe])]);

            await expect(
                requestUtils.readText(request, 100),
            ).resolves.toBeUndefined();
        });
    });
});
