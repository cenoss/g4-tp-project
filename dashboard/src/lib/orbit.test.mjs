import test from 'node:test';
import assert from 'node:assert/strict';
import { orbitActors } from './model.js';

const v = (platform, coop, comp, status = 'approved', rated_date = '2026-12-01') => ({ platform, cooperation_value: coop, competition_pressure: comp, verdict: coop === comp ? 'both' : coop === 'high' ? 'partner' : 'rival', rated_date, status });
const o = (outlet, rated_date = '2026-12-01') => ({ outlet, market_commonality: 'high', resource_similarity: 'moderate', monitoring_priority: 'priority', rated_date, status: 'approved' });

test('Port orbit: platforms by the verdict in effect that week, then the rival outlets as rivals; ETtoday is the centre, not a satellite', () => {
  const verdicts = [v('Google', 'high', 'low'), v('Google', 'low', 'high', 'approved', '2026-12-10'), v('LINE', 'moderate', 'moderate', 'draft')];
  const outlets = [o('ETtoday'), o('TVBS')];
  assert.deepEqual(orbitActors(verdicts, outlets, '2026-12-06').map((a) => [a.name, a.stance, a.draft]),
    [['Google', 'partner', false], ['LINE', 'both', true], ['TVBS', 'rival', false]]);
  assert.equal(orbitActors(verdicts, outlets, '2026-12-13')[0].stance, 'rival'); // a later week reads the later rating
  assert.deepEqual(orbitActors(undefined, undefined, '2026-12-06'), []);
});
