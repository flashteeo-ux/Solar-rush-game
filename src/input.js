// Steering, acceleration modifiers and menu navigation for one local pilot.
const keys = {
  ArrowLeft: 'left',
  KeyA: 'left',
  Digit1: 'mod1',
  Digit2: 'mod2',
  Digit3: 'mod3',
  KeyE: 'fire',
  KeyQ: 'shield',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowDown: 'brake',
  KeyS: 'brake',
  Space: 'drift',
  ShiftLeft: 'boost',
  ShiftRight: 'boost'
}

function navigate(delta) {
  // Scope focus to an open dialog, even when the menu behind it remains visible.
  const root = document.querySelector('#modal:not([hidden])') || document
  const buttons = [...root.querySelectorAll('button:enabled:not([data-hold])')].filter(
    (b) => b.getClientRects().length && !b.closest('[inert]')
  )
  if (!buttons.length) return
  const current = buttons.indexOf(document.activeElement)
  if (!delta) {
    const target = buttons[current] || buttons.find((b) => b.classList.contains('primary')) || buttons[0]
    target.click()
    return
  }
  const index =
    current < 0
      ? delta > 0
        ? 0
        : buttons.length - 1
      : (current + delta + buttons.length) % buttons.length
  buttons[index].focus({ preventScroll: true })
  buttons[index].scrollIntoView({ block: 'nearest' })
  buttons[index].classList.add('pad-focus')
}

export function setupInput(action, isDriving) {
  const taps = new Set()
  const pressed = new Set()
  const pointers = new Map()
  const controls = document.querySelectorAll('[data-hold]')
  let previous = [],
    canPoll = !!navigator.getGamepads

  function clearFocus() {
    document.querySelector('.pad-focus')?.classList.remove('pad-focus')
  }
  document.addEventListener('focusout', clearFocus)
  document.addEventListener('pointerdown', clearFocus)
  window.addEventListener('keydown', (e) => {
    if (
      !isDriving() ||
      e.target.closest?.('[role=dialog]') ||
      !keys[e.code] ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey
    )
      return
    e.preventDefault()
    if (!e.repeat) taps.add(keys[e.code])
    pressed.add(e.code)
  })
  window.addEventListener('keyup', (e) => pressed.delete(e.code))

  // Retarget a captured touch within the same control group. The other thumb
  // can keep boosting, and sliding across weapons never fires a shot.
  function slide(e) {
    const button = pointers.get(e.pointerId)
    if (!button || e.pointerType !== 'touch' || !button.closest('#driving')) return
    // Capture keeps events on the original button. Use the actual hit target
    // so crossing a gap doesn't brake, and a fast swipe can skip a button.
    const other = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-hold]')
    if (!other || other === button || other.parentElement !== button.parentElement) return
    release(e)
    taps.delete(button.dataset.hold)
    pointers.set(e.pointerId, other)
    other.classList.add('held')
  }
  function release(e) {
    const button = pointers.get(e.pointerId)
    if (!button) return
    pointers.delete(e.pointerId)
    for (const other of pointers.values()) if (other === button) return
    button.classList.remove('held')
  }
  for (const button of controls) {
    button.style.touchAction = 'none'
    button.addEventListener('contextmenu', (e) => e.preventDefault())
    button.addEventListener('pointerdown', (e) => {
      if (!isDriving() || e.button !== 0) return
      e.preventDefault()
      button.setPointerCapture(e.pointerId)
      taps.add(button.dataset.hold)
      pointers.set(e.pointerId, button)
      button.classList.add('held')
    })
    button.addEventListener('pointermove', slide)
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      button.addEventListener(event, release)
    }
  }

  function reset() {
    taps.clear()
    pressed.clear()
    pointers.clear()
    controls.forEach((button) => button.classList.remove('held'))
    // Keep the previous pad buttons so holding A across a screen change
    // cannot activate the next dialog or restart a finished race.
  }

  function pollPad(input, driving) {
    let pad
    try {
      pad = navigator.getGamepads().find((p) => p?.connected)
    } catch {
      // Some embedded frames prohibit Gamepad access via Permissions Policy.
      canPoll = false
      return
    }
    if (!pad) {
      previous = []
      return
    }
    const down = pad.buttons.map((b) => b.pressed || b.value > 0.48)
    const tapped = (index) => down[index] && !previous[index]
    if (driving) {
      if (tapped(9)) action('pause')
      const stick = pad.axes[0] || 0
      const digital = Number(!!down[15]) - Number(!!down[14])
      input.steer = digital || Math.sign(stick) * Math.max(0, (Math.abs(stick) - 0.15) / 0.85)
      if (tapped(10)) taps.add('mod1')
      if (tapped(11)) taps.add('mod2')
      if (tapped(12)) taps.add('mod3')
      if (down[13] || pad.axes[3] > 0.55) input.drift = true
      input.fire = !!(down[2] || down[5])
      input.shield = !!(down[3] || down[4])
      input.boost = !!(down[0] || down[7])
      input.brake = !!(down[1] || down[6])
    } else {
      const lobby = !document.getElementById('lobby').hidden && document.getElementById('modal').hidden
      if (tapped(1)) action('back')
      else if (tapped(0)) {
        if (lobby && !document.activeElement.matches('button')) action('start')
        else navigate(0)
      } else if (tapped(4) && lobby) action('prev')
      else if (tapped(5) && lobby) action('next')
      else if (tapped(12) || tapped(14)) navigate(-1)
      else if (tapped(13) || tapped(15)) navigate(1)
    }
    previous = down
  }

  function read() {
    const driving = isDriving() && document.getElementById('modal').hidden
    const input = { steer: 0, boost: false, brake: false }
    if (canPoll && !document.hidden) pollPad(input, driving)
    if (!driving) return input
    const held = { left: false, right: false }
    for (const key of pressed) held[keys[key]] = true
    for (const button of pointers.values()) held[button.dataset.hold] = true
    if (held.left || held.right) input.steer = Number(held.right) - Number(held.left)
    else if (taps.has('left') || taps.has('right'))
      input.steer = Number(taps.has('right')) - Number(taps.has('left'))
    for (let i = 1; i <= 3; i++) if (taps.has('mod' + i)) input.module = i
    if (held.drift || taps.has('drift')) input.drift = true
    if (held.fire || taps.has('fire')) input.fire = true
    if (held.shield || taps.has('shield')) input.shield = true
    if (held.boost || (!held.brake && taps.has('boost'))) input.boost = true
    if (held.brake || (!held.boost && taps.has('brake'))) input.brake = true
    return input
  }
  return { read, reset, consume: () => taps.clear() }
}
