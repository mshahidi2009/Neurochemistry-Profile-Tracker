Let people upload a Neurochemistry Profile into 1000 Realities and see how their state tilts the map.

The Neurochemistry Profile Tracker (a separate app) now exports a profile card. It is a PNG image with the profile data stored inside it, and there is a .json version with the same data. Both are read by `readProfileFile(file)` in the code at the end of this message. Add that code unchanged as `src/profileFile.js`; both apps must keep the same copy.

## What a profile holds

- `name`, `createdAt`, and `pattern` (`id` is flow, stress, drive, depleted or balanced, plus `label` and `text` to show).
- `state`: eight self-reported sliders, 0 to 100, where 50 is the person's usual. High `cortisol` means more stressed.
- `biases`: eight numbers from -100 to 100, where 0 is how the person usually decides. Positive means: `riskTolerance` plays danger down, `timeHorizon` long view, `bandwidth` more options in mind, `speed` faster, `slips` more execution mistakes, `impulsivity` reacts first, `friction` effort feels heavier, `connection` leans on others.

## The rule that matters most

A profile changes the person, never the world. It must not touch `macro`, `techShock`, `serendipity`, `timing`, `competitor`, `platform`, adversity, the seed or the horizon.

## What to build

1. **Upload.** A "How I'm feeling" area near the Player Stats: choose or drop a .png or .json file. Show the profile's name, pattern and a short list of what it tilts, with Remove. Show the reader's own error message if a file is refused. Render all profile text as text, never as HTML.
2. **Apply it as a lens.** Leave the user's sliders and direction leans exactly as they set them. Add the shifts to a copy of the levers just before the engine runs, clamped to 0 to 100, and skip any lever the scenario has switched off. Suggested starting shifts on the 0 to 100 scale:
   - `energy` += 0.25 × bandwidth − 0.15 × friction
   - `risk` += 0.3 × riskTolerance
   - `speed` += 0.2 × speed + 0.1 × impulsivity
   - `social` += 0.15 × connection
   With no profile, or one whose biases are all 0, the map must be identical to today's.
3. **Show what the person would miss.** Without deleting any reality: fade far-off branches when `timeHorizon` is low, and high-effort or unusual branches when `bandwidth` is low or `friction` is high. Say in plain words why a branch is faded, for example "Harder to see on high alert". Use `slips` to widen or narrow the spread of results on the harder branches only if it fits the engine cleanly; otherwise leave it out and say so.
4. **Compare two profiles.** Let the user load a second profile and switch between A and B, or see them side by side, on the same scenario and the same seed. Show a short summary of what changed, such as the share of futures that end well and how many paths are faded in each.
5. **Save it** with the scenario, so it is still there after a reload.

## Wording

Call these "tendencies" or "decision biases", never a diagnosis or a measurement of brain chemistry. The profile comes from a self check-in. The message is: this is how your current state may tilt the choice, and you can change your state before you decide.

Test with no profile, one profile, two profiles, a screenshot (should be refused) and an unrelated JSON file (should be refused). Show me before pushing to main.

## src/profileFile.js

```js
// Reading and writing the profile file. No imports, so another app
// (1000 Realities) can copy this file as it is.
//
// A profile travels as a PNG card with its data stored in a text chunk inside
// the image, or as a plain .json file holding the same data.

export const PROFILE_FORMAT = 'neurochemistry-profile'
export const PROFILE_VERSION = 1
export const STATE_KEYS = ['oxytocin', 'serotonin', 'dopamine', 'endorphin', 'gaba', 'cortisol', 'focus', 'energy']
export const BIAS_KEYS = ['riskTolerance', 'timeHorizon', 'bandwidth', 'speed', 'slips', 'impulsivity', 'friction', 'connection']

const KEYWORD = 'neurochemistry-profile'
const MAX_BYTES = 10 * 1024 * 1024
const PNG_SIG = [137, 80, 78, 71, 13, 10, 26, 10]
const IHDR_END = 33 // signature (8) + the IHDR chunk (25), always first

function crc32(bytes) {
  let c = 0xffffffff
  for (const b of bytes) {
    c ^= b
    for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1
  }
  return (c ^ 0xffffffff) >>> 0
}

// Put the profile into a PNG, as an uncompressed iTXt chunk after the header.
export function embedInPng(png, profile) {
  const enc = new TextEncoder()
  const body = enc.encode(`iTXt${KEYWORD}\0\0\0\0\0${JSON.stringify(profile)}`)
  const out = new Uint8Array(png.length + body.length + 8)
  const view = new DataView(out.buffer)
  out.set(png.subarray(0, IHDR_END))
  view.setUint32(IHDR_END, body.length - 4)
  out.set(body, IHDR_END + 4)
  view.setUint32(IHDR_END + 4 + body.length, crc32(body))
  out.set(png.subarray(IHDR_END), IHDR_END + 8 + body.length)
  return out
}

function textFromPng(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const dec = new TextDecoder()
  const head = `${KEYWORD}\0\0\0\0\0`
  let at = 8
  while (at + 12 <= bytes.length) {
    const len = view.getUint32(at)
    if (at + 12 + len > bytes.length) break
    if (dec.decode(bytes.subarray(at + 4, at + 8)) === 'iTXt') {
      const text = dec.decode(bytes.subarray(at + 8, at + 8 + len))
      if (text.startsWith(head)) return text.slice(head.length)
    }
    at += 12 + len
  }
  return null
}

const str = (x, max) => (typeof x === 'string' ? x.slice(0, max) : '')
const numbers = (from, keys, lo, hi) =>
  Object.fromEntries(
    keys.map((k) => {
      const n = from?.[k]
      if (typeof n !== 'number' || !Number.isFinite(n)) throw new Error('This profile is missing some of its values.')
      return [k, Math.max(lo, Math.min(hi, Math.round(n)))]
    }),
  )

// Check a parsed profile and keep only the fields we know, within range.
export function checkProfile(p) {
  if (p?.format !== PROFILE_FORMAT) throw new Error('This is not a Neurochemistry Profile.')
  if (p.version !== PROFILE_VERSION) throw new Error('This profile was made by a different version of the tracker.')
  return {
    format: PROFILE_FORMAT,
    version: PROFILE_VERSION,
    name: str(p.name, 40) || 'My profile',
    createdAt: str(p.createdAt, 40),
    pattern: { id: str(p.pattern?.id, 20), label: str(p.pattern?.label, 40), text: str(p.pattern?.text, 240) },
    state: numbers(p.state, STATE_KEYS, 0, 100),
    biases: numbers(p.biases, BIAS_KEYS, -100, 100),
  }
}

// Read an uploaded File (.png card or .json). Throws an Error with a message fit to show.
export async function readProfileFile(file) {
  if (file.size > MAX_BYTES) throw new Error('That file is too large to be a profile.')
  const bytes = new Uint8Array(await file.arrayBuffer())
  let text
  if (PNG_SIG.every((b, i) => bytes[i] === b)) {
    text = textFromPng(bytes)
    if (!text) throw new Error('This image has no profile data in it. It may be a screenshot, or an app may have compressed it. Use the original download or the .json file.')
  } else text = new TextDecoder().decode(bytes)
  let parsed
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('This file could not be read as a profile. Upload the .png card or the .json file.')
  }
  return checkProfile(parsed)
}
```
