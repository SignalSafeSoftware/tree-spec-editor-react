import { expect, it } from 'vitest';
import { OUTCOME_APPEARANCE, getOutcomeAppearance } from '../src/outcomeAppearance';

it('maps outcomes to red, green and orange and rejects missing or inherited names', () => {
    expect(OUTCOME_APPEARANCE.at_risk.color).toBe('#fd7e14');
    expect(OUTCOME_APPEARANCE.safe.color).toBe('#198754');
    expect(OUTCOME_APPEARANCE.compromised.color).toBe('#dc3545');
    expect(getOutcomeAppearance('safe')).toBe(OUTCOME_APPEARANCE.safe);
    for (const outcome of [undefined, '', 'unknown', 'toString']) expect(getOutcomeAppearance(outcome)).toBeUndefined();
});

it('uses catalog definitions while retaining defaults for unspecified keys', () => {
    const custom = { label: 'Needs review', color: '#9933cc', textColor: '#ffffff' };
    expect(getOutcomeAppearance('review', { review: custom })).toBe(custom);
    expect(getOutcomeAppearance('safe', { review: custom })).toBe(OUTCOME_APPEARANCE.safe);
});
