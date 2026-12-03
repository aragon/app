/**
 * Onboarding state of this browser: `pending` while Getting started is owed to a user whose default workspace the
 * `/workspace` entry route just created, `done` once they went through it. An absent key reads as done, so users who
 * already held a workspace before the app started creating one, or whose default workspace was created on the way to
 * a shared link, are never sent to Getting started.
 *
 * Workspaces live in this browser's storage (see `workspaceStorageKey`), so the onboarding state is kept beside them,
 * like the welcome state (`workspaceWelcomeUtils`).
 */
type OnboardingState = 'pending' | 'done';

/**
 * Tracks whether Getting started is owed. The entry route creating the default workspace marks it pending; going
 * through Getting started marks it done.
 */
class WorkspaceOnboardingUtils {
    private onboardingStorageKey = 'aragon-ftue-getting-started';

    /**
     * Marks Getting started owed, as the entry route just created the default workspace of a new user.
     */
    markOnboardingPending = () => this.writeState('pending');

    /**
     * Records that the user went through Getting started, so it is never shown again.
     */
    markOnboardingDone = () => this.writeState('done');

    /**
     * @returns Whether Getting started is still owed, which only the entry route creating the default workspace makes it.
     */
    isOnboardingPending = () => this.readState() === 'pending';

    private readState = (): OnboardingState | undefined => {
        if (typeof window === 'undefined') {
            return undefined;
        }

        const state = window.localStorage.getItem(this.onboardingStorageKey);

        return state === 'pending' || state === 'done' ? state : undefined;
    };

    private writeState = (state: OnboardingState) => {
        if (typeof window === 'undefined') {
            return;
        }

        window.localStorage.setItem(this.onboardingStorageKey, state);
    };
}

export const workspaceOnboardingUtils = new WorkspaceOnboardingUtils();
