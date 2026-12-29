/**
 * Poll cadence of the Safe reads while the Safe queue holds a live transaction. An idle body card
 * does not poll at all — it refreshes on window focus, and polling pauses on an unfocused tab.
 *
 * Two queries poll at this cadence, so every active viewer of a live queue costs
 * `2 * 3600 / (interval / 1000)` upstream calls per hour against one shared, rate-limited API key.
 * Nothing depends on the exact value; it trades how fast an owner sees a co-signer's signature
 * against quota spend.
 */
export const safeBodyPollInterval = 30_000;

/**
 * How much of the queue a pre-signing read asks for in one request.
 *
 * The queue endpoint cannot filter by nonce, so a transaction the read does not see is either
 * absent or merely past the page. This is set deep enough that a real queue fits in one request;
 * when it does not, the caller reads `next` and declines to treat absence as a fact.
 */
export const safeQueueReadLimit = 100;
