import type { TerminalOutcome } from '@signalsafe/tree-spec';

/** Shared presentation for terminal outcomes; independent of the wire format. */
export const OUTCOME_APPEARANCE = {
    at_risk: { label: 'At risk', color: '#fd7e14', textColor: '#000000' },
    safe: { label: 'Safe', color: '#198754', textColor: '#ffffff' },
    compromised: { label: 'Compromised', color: '#dc3545', textColor: '#ffffff' },
} as const satisfies Record<TerminalOutcome, { label: string; color: string; textColor: string }>;

export type OutcomeAppearanceTable = Readonly<Record<string, { label: string; color: string; textColor: string }>>;

export function getOutcomeAppearance(outcome: string | undefined, catalog?: OutcomeAppearanceTable) {
    if (outcome !== undefined && catalog && Object.hasOwn(catalog, outcome)) return catalog[outcome];
    return outcome !== undefined && Object.hasOwn(OUTCOME_APPEARANCE, outcome)
        ? OUTCOME_APPEARANCE[outcome as TerminalOutcome]
        : undefined;
}
