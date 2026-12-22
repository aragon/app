import type { FeatureFlagDefinition } from './featureFlags.api';

export const FEATURE_FLAGS_OVERRIDES_COOKIE_NAME =
    'aragon.featureFlags.overrides';

/**
 * Feature flags definitions.
 *
 * Each feature flag must include:
 * - key: Unique identifier (must be added to FeatureFlagKey type)
 * - name: Human-readable name for UI
 * - description: What the flag controls
 * - defaultValue: Default value when no environment override is set
 * - environments: Optional environment-specific values
 *
 * @example
 * {
 *   key: 'myFeature',
 *   name: 'My Feature',
 *   description: 'Enables my new feature.',
 *   defaultValue: false,
 *   environments: {
 *     local: true,
 *     preview: true,
 *     production: false
 *   }
 * }
 *
 * @see {@link FeatureFlagDefinition} for detailed structure
 * @see {@link ICmsFeatureFlagsResponse} for CMS override format
 */
export const FEATURE_FLAG_DEFINITIONS: FeatureFlagDefinition[] = [
    {
        key: 'debugPanel',
        name: 'Debug panel',
        description: 'Enables the in-app debug panel for developers.',
        defaultValue: false,
        environments: {
            local: true,
            development: true,
            preview: true,
        },
    },
    {
        key: 'linkedAccount',
        name: 'Linked account support',
        description: 'Enables linked account-related features and navigation.',
        defaultValue: false,
        environments: {
            local: true,
        },
    },
    {
        key: 'capitalFlowAutomation',
        name: 'Capital Flow Automation',
        description:
            'Enables automation section in settings and dispatch panel in transactions.',
        defaultValue: false,
        environments: {
            local: true,
        },
    },
    {
        key: 'governanceDesigner',
        name: 'Governance designer',
        description: 'Enables governance designer and admin member features',
        defaultValue: false,
        environments: {
            local: true,
            development: true,
            preview: true,
            staging: true,
            production: true,
        },
    },
    {
        key: 'gateAdvancedGovernance',
        name: 'Gate advanced governance',
        description:
            'Gates advanced governance setup behind a DAO creation cutoff timestamp',
        defaultValue: false,
        environments: {
            production: true,
        },
    },
    {
        key: 'osxUpdates',
        name: 'OSX updates',
        description: 'Enables DAO contract upgrade functionality',
        defaultValue: false,
        environments: {
            local: true,
            development: true,
            preview: true,
            staging: true,
            production: true,
        },
    },
    {
        key: 'useMocks',
        name: 'Use mocks',
        description:
            'Enables API mocking via fetch interceptor for development',
        defaultValue: false,
        environments: {
            local: true,
            development: true,
            preview: true,
        },
    },
    {
        key: 'existingProposalCreationCondition',
        name: 'Existing proposal creation condition',
        description:
            'Allows adding existing condition contracts to the SPP proposal creation rule in the governance designer.',
        defaultValue: false,
        environments: {
            local: true,
            development: true,
            preview: true,
        },
    },
    {
        key: 'aragonProfiles',
        name: 'Aragon Profiles',
        description:
            'Enables Aragon Profile creation/edit flow (ENS subdomain claim via memberRegistry, primary ENS, profile records).',
        defaultValue: false,
        environments: {
            local: true,
            development: true,
            preview: true,
            staging: true,
            production: true,
        },
    },
    {
        key: 'supportChat',
        name: 'Support chat',
        description:
            'Enables the in-app support chat: a side panel toggled from the navigation bar.',
        defaultValue: false,
        environments: {
            local: true,
            development: true,
            preview: true,
        },
    },
    {
        key: 'supportChatDocs',
        name: 'Support chat documentation answers',
        description:
            'Lets the support chat answer product questions from the documentation; off, it only collects tickets.',
        defaultValue: false,
        environments: {
            local: true,
            development: true,
            preview: true,
        },
    },
    {
        key: 'helpCenter',
        name: 'Help center',
        description:
            'Serves the knowledge-base site at /help (the proxy rewrites it to the site deployment) and lets the support chat link to its pages.',
        defaultValue: false,
        environments: {
            local: true,
            development: true,
            preview: true,
        },
    },
    {
        key: 'telegramSubscription',
        name: 'Telegram subscription',
        description:
            'Enables the Telegram subscription card on the DAO dashboard aside, linking to the notification bot.',
        defaultValue: false,
        environments: {
            local: true,
            development: true,
            preview: true,
        },
    },
    {
        key: 'domainMemberList',
        name: 'Aragon domain member list',
        description:
            'Lets the membership BFF serve token-voting member lists from the aragon-domain (Envio indexer) instead of the legacy backend on indexed networks. Resolved server-side only. Off everywhere by default; enable per environment through the CMS override or the local override cookie.',
        defaultValue: false,
    },
    {
        key: 'workspaces',
        name: 'Workspaces',
        description:
            'Enables the workspace feature: the Add workspace dialog, the workspace pages and the explore call to action. Workspaces are kept in a local-storage registry. On locally and on OCC, the soft-launch environment (new.app.aragon.org); off everywhere else.',
        defaultValue: false,
        environments: {
            local: true,
            occ: true,
        },
    },
    {
        key: 'sioColour',
        name: 'Sio colours',
        description:
            'Makes the Sio – Light colour theme the default instead of the current one. On PR previews, the development environment (dev.app.aragon.org) and OCC (new.app.aragon.org); off locally, on staging and in production. With the debug panel, a colour theme picked there wins.',
        defaultValue: false,
        environments: {
            preview: true,
            development: true,
            occ: true,
        },
    },
    {
        key: 'sioTypography',
        name: 'Sio typography',
        description:
            'Makes the Sio typography the default instead of the current one. On PR previews, the development environment (dev.app.aragon.org) and OCC (new.app.aragon.org); off locally, on staging and in production. With the debug panel, a typography picked there wins.',
        defaultValue: false,
        environments: {
            preview: true,
            development: true,
            occ: true,
        },
    },
    {
        key: 'sioSpacing',
        name: 'Sio spacing',
        description:
            'Makes the Sio spacing the default instead of the current one. On PR previews, the development environment (dev.app.aragon.org) and OCC (new.app.aragon.org); off locally, on staging and in production. With the debug panel, a spacing picked there wins.',
        defaultValue: false,
        environments: {
            preview: true,
            development: true,
            occ: true,
        },
    },
];
