// Opening (0–3 s) styles for DaddyWhy? episodes. All positive and curious; none of them knock down a wrong
// guess ("Nope!", "It can't be", red X), which the owner found negative (2026-12-16).
// Each episode gets one by rotation over the running episode count, so consecutive videos open differently.
export const HOOKS = [
  { key: "mystery", how: "Open on a little mystery you can see: \"Every cloud holds tons of water… so how does it stay up there?\"" },
  { key: "imagine", how: "Put the viewer inside the story: \"Imagine you're a tiny drop of water, floating in a cloud…\"" },
  { key: "secret", how: "Promise a secret that the video reveals: \"Birds have a secret hidden inside their bones.\"" },
  { key: "meet", how: "Introduce the hero character by name, in the middle of an adventure: \"Meet Salty, a grain of salt on a very long trip.\"" },
  { key: "wow-fact", how: "Lead with one true, surprising fact supported by the gist (no invented numbers): \"A cat can flip itself over in mid-air!\"" },
  { key: "quick-guess", how: "Invite a guess, then reveal it warmly, with no \"wrong\" or \"nope\": \"Quick guess: what's hiding inside every popcorn kernel? …A tiny drop of water!\"" },
  { key: "look", how: "Point at something everyday the viewer can check right now: \"Look at your hand in the bath. Why does it go all wrinkly?\"" },
  { key: "superpower", how: "Frame the answer as a superpower or clever trick: \"Cats have a built-in flip trick, and it's super fast.\"" },
];
export const hookFor = (seq) => HOOKS[((Number(seq) % HOOKS.length) + HOOKS.length) % HOOKS.length];
