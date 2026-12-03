import { expect, it } from 'vitest';
import { labelLanePath } from '../../src/canvas/labelLanePath';
it('routes both directions through a label lane and handles coincident points', () => {
    expect(labelLanePath({x:0,y:0},{x:200,y:100},50,5)).toContain('Q30,50');
    expect(labelLanePath({x:200,y:100},{x:0,y:0},50,0)).toContain('Q170,50');
    expect(labelLanePath({x:0,y:0},{x:0,y:0},0,5)).toBe('M0,0 L0,0');
    expect(labelLanePath({x:0,y:0},{x:200,y:0},0,5)).not.toContain('NaN');
});
