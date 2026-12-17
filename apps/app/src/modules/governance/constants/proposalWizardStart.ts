/**
 * Query parameter naming the step the proposal wizard starts on, e.g. `?start=actions`. Any other value starts it on
 * the metadata.
 */
export const proposalWizardStartParam = 'start';

/**
 * Steps a URL can start the proposal wizard on.
 */
export type ProposalWizardStart = 'actions';
