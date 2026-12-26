// Turns a self-reported check-in into a state pattern and a set of decision
// biases. These are coaching heuristics, not measurements of brain chemistry.
import { PROFILE_FORMAT, PROFILE_VERSION } from './profileFile.js'

// 0–100 each; 50 is "my usual". Cortisol runs the other way: high is more tense.
export const STATE = [
  { key: 'energy', label: 'Energy', science: 'Overall energy', lo: 'Running on empty', hi: 'Fully charged', color: '#fb923c' },
  { key: 'dopamine', label: 'Drive', science: 'Dopamine', lo: 'No motivation', hi: 'Hungry for more', color: '#60a5fa' },
  { key: 'focus', label: 'Focus', science: 'Acetylcholine', lo: 'Scattered', hi: 'Locked in', color: '#38bdf8' },
  { key: 'cortisol', label: 'Stress', science: 'Cortisol', lo: 'Relaxed', hi: 'On edge', color: '#f87171' },
  { key: 'serotonin', label: 'Steadiness', science: 'Serotonin', lo: 'Low or worn down', hi: 'Content and steady', color: '#34d399' },
  { key: 'gaba', label: 'Quiet mind', science: 'GABA', lo: 'Racing thoughts', hi: 'Calm and quiet', color: '#a78bfa' },
  { key: 'oxytocin', label: 'Connection', science: 'Oxytocin', lo: 'Alone in it', hi: 'Supported', color: '#f472b6' },
  { key: 'endorphin', label: 'Lightness', science: 'Endorphins', lo: 'Heavy', hi: 'Playful', color: '#fbbf24' },
]

export const BIASES = [
  { key: 'riskTolerance', label: 'Risk tolerance', lo: 'Sees more danger', hi: 'Plays danger down' },
  { key: 'timeHorizon', label: 'Time horizon', lo: 'Right now', hi: 'Long view' },
  { key: 'bandwidth', label: 'Mental bandwidth', lo: 'Fewer options', hi: 'More options' },
  { key: 'speed', label: 'Pace', lo: 'Slower', hi: 'Faster' },
  { key: 'slips', label: 'Execution slips', lo: 'Fewer slips', hi: 'More slips' },
  { key: 'impulsivity', label: 'Impulsive action', lo: 'Pauses first', hi: 'Reacts first' },
  { key: 'friction', label: 'Effort feels', lo: 'Lighter', hi: 'Heavier' },
  { key: 'connection', label: 'Leaning on others', lo: 'Goes it alone', hi: 'Reaches out' },
]

export const PATTERNS = {
  flow: { label: 'Flow', color: '#38bdf8', text: 'Focused, driven and calm. You are likely to see more options and slip less on hard ones.' },
  stress: { label: 'High alert', color: '#f87171', text: 'Stress narrows the view. Threats look bigger, and long-term or creative options are easier to miss.' },
  drive: { label: 'High drive', color: '#fbbf24', text: 'Motivated and moving fast. Big bets look better than usual, and it is easy to underrate what could go wrong.' },
  depleted: { label: 'Running low', color: '#a78bfa', text: 'Energy is short. Hard options feel heavier than they are, and doing nothing starts to look best.' },
  balanced: { label: 'Balanced', color: '#34d399', text: 'Close to your usual self. No strong pull on how you choose right now.' },
}

export const usualState = () => Object.fromEntries(STATE.map((s) => [s.key, 50]))

// A starting point for the sliders from the "How are you feeling?" answers.
// "morning" and "work" say when, not how, so they move nothing.
const FEELINGS = {
  anxious: { gaba: -30, cortisol: 20 },
  stressed: { cortisol: 30, gaba: -10 },
  overwhelmed: { cortisol: 25, focus: -20, energy: -10 },
  depressed: { serotonin: -30, dopamine: -25, energy: -15, endorphin: -20 },
  'low energy': { energy: -30, dopamine: -10 },
  lonely: { oxytocin: -30 },
  grief: { serotonin: -20, endorphin: -25, energy: -10 },
  scattered: { focus: -30 },
  'sleep issues': { energy: -20, focus: -10, cortisol: 10 },
  disconnected: { oxytocin: -25 },
}

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x))

export function stateFromFeelings(feelings) {
  const out = usualState()
  for (const f of feelings) for (const [k, d] of Object.entries(FEELINGS[f] ?? {})) out[k] += d
  for (const k of Object.keys(out)) out[k] = clamp(out[k], 5, 95)
  return out
}

export function patternOf(s) {
  if (Math.min(s.focus, s.dopamine, s.energy, 100 - s.cortisol) >= 60) return 'flow'
  const scores = [
    ['stress', (2 * s.cortisol + (100 - s.gaba)) / 3],
    ['depleted', (300 - s.energy - s.serotonin - s.dopamine) / 3],
    ['drive', (2 * s.dopamine + s.energy) / 3],
  ].sort((a, b) => b[1] - a[1])
  return scores[0][1] >= 63 ? scores[0][0] : 'balanced'
}

// −100 to 100; 0 is how the person usually decides.
export function biasesOf(state) {
  const d = Object.fromEntries(Object.entries(state).map(([k, x]) => [k, (x - 50) / 50]))
  const raw = {
    riskTolerance: 0.6 * d.dopamine + 0.2 * d.endorphin - 0.5 * d.cortisol,
    timeHorizon: 0.45 * d.serotonin + 0.25 * d.gaba - 0.5 * d.cortisol,
    bandwidth: 0.45 * d.focus + 0.4 * d.energy - 0.35 * d.cortisol,
    speed: 0.55 * d.dopamine + 0.45 * d.energy,
    // Drive only costs precision when it outruns focus.
    slips: 0.35 * d.cortisol - 0.5 * d.focus - 0.15 * d.energy + 0.4 * Math.max(0, d.dopamine - Math.max(0, d.focus)),
    impulsivity: 0.5 * d.cortisol + 0.25 * d.dopamine - 0.3 * d.serotonin - 0.25 * d.gaba,
    friction: -0.5 * d.energy - 0.3 * d.serotonin - 0.3 * d.dopamine,
    connection: 0.8 * d.oxytocin + 0.2 * d.serotonin,
  }
  // "+ 0" turns −0 into 0.
  return Object.fromEntries(Object.entries(raw).map(([k, x]) => [k, Math.round(clamp(x, -1, 1) * 100) + 0]))
}

export function buildProfile({ name, state, createdAt = new Date().toISOString() }) {
  const id = patternOf(state)
  return {
    format: PROFILE_FORMAT,
    version: PROFILE_VERSION,
    name: name.trim() || 'My profile',
    createdAt,
    pattern: { id, label: PATTERNS[id].label, text: PATTERNS[id].text },
    state: { ...state },
    biases: biasesOf(state),
  }
}
