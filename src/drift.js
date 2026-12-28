// Both local drivers and server simulations keep charge on the pilot.
export const minimumCharge = 0.1
export const burstDuration = (power) => 0.28 + power * 1.32

export function chargeSlide(p, dt) {
  p.driftCharge = Math.min(1, (p.driftCharge || 0) + dt / 1.5)
}
export function releaseSlide(p) {
  const power = p.driftCharge || 0
  p.driftCharge = 0
  if (power + 1e-9 < minimumCharge || p.driftTime > 0) return false
  p.driftTime = burstDuration(power)
  p.driftPower = power
  return true
}
export function cancelSlide(p) {
  p.drifting = false
  p.driftCharge = p.driftTime = p.driftPower = 0
}
export const burstSpeed = (p, turbo) => turbo + 18 * p.driftPower
