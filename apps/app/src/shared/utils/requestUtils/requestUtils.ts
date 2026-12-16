class RequestUtils {
    /**
     * Reads the body of a request as UTF-8 text, stopping as soon as it grows past `maxBytes`, so a body sent without
     * a Content-Length is never read whole.
     * @param request - Incoming request.
     * @param maxBytes - Largest body accepted, in bytes.
     * @returns The text, or undefined when the body is larger than `maxBytes` or is not valid UTF-8.
     */
    readText = async (
        request: Request,
        maxBytes: number,
    ): Promise<string | undefined> => {
        if (Number(request.headers.get('content-length')) > maxBytes) {
            return undefined;
        }

        if (request.body == null) {
            return '';
        }

        const reader = request.body.getReader();
        const bytes = new Uint8Array(maxBytes);
        let size = 0;

        while (true) {
            const { done, value } = await reader.read();

            if (done) {
                break;
            }

            if (size + value.byteLength > maxBytes) {
                await reader.cancel();
                return undefined;
            }

            bytes.set(value, size);
            size += value.byteLength;
        }

        try {
            return new TextDecoder('utf-8', { fatal: true }).decode(
                bytes.subarray(0, size),
            );
        } catch {
            return undefined;
        }
    };
}

export const requestUtils = new RequestUtils();
