import { workspaceOnboardingUtils } from './workspaceOnboardingUtils';

describe('workspaceOnboardingUtils', () => {
    afterEach(() => localStorage.clear());

    describe('isOnboardingPending', () => {
        it('returns false when the app never created a default workspace in this browser', () => {
            expect(workspaceOnboardingUtils.isOnboardingPending()).toBe(false);
        });

        it('returns true while Getting started is owed', () => {
            workspaceOnboardingUtils.markOnboardingPending();

            expect(workspaceOnboardingUtils.isOnboardingPending()).toBe(true);
        });

        it('returns false for an unknown stored value', () => {
            localStorage.setItem('aragon-ftue-getting-started', 'unknown');

            expect(workspaceOnboardingUtils.isOnboardingPending()).toBe(false);
        });
    });

    describe('markOnboardingPending', () => {
        it('owes Getting started', () => {
            workspaceOnboardingUtils.markOnboardingPending();

            expect(workspaceOnboardingUtils.isOnboardingPending()).toBe(true);
        });
    });

    describe('markOnboardingDone', () => {
        it('ends the onboarding', () => {
            workspaceOnboardingUtils.markOnboardingPending();

            workspaceOnboardingUtils.markOnboardingDone();

            expect(workspaceOnboardingUtils.isOnboardingPending()).toBe(false);
        });
    });
});
