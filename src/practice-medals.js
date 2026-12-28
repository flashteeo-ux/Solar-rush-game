import goldTimes from './practice-targets.json' with { type: 'json' }

// Calibrated in tests/pace.mjs. Store only the best time so the displayed
// medal and next target always agree, even after a slower attempt.
export function trainingMedal(key, ms) {
  const gold = goldTimes[key]
  const silver = Math.ceil((gold * 110) / 10000) * 100
  const bronze = Math.ceil((gold * 125) / 10000) * 100
  if (ms <= gold) return { name: 'Gold', goal: 'Gold', target: gold }
  if (ms <= silver) return { name: 'Silber', goal: 'Gold', target: gold }
  if (ms <= bronze) return { name: 'Bronze', goal: 'Silber', target: silver }
  return { name: '', goal: 'Bronze', target: bronze }
}
