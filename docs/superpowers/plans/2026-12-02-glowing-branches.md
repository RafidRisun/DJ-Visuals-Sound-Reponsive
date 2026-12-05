# Glowing branches implementation plan

Build a full-screen browser projection for one acoustic guitarist. The stage reference is a dark backdrop with luminous green branches fanning out from near the instrument. A soft pluck should cause a local pulse. A strong strum should light multiple paths. The light should subside as the guitar rings out.

1. Define microphone controls in `audio.mjs`. Test quiet input, a sharp attack, a decaying note, and low versus high frequency energy using controlled samples. Read the waveform and spectrum from a Web Audio analyser. Provide adjustable sensitivity for rehearsal.
2. Draw the projection in `branches.mjs` using Canvas 2D. Generate a repeatable branching structure that adapts to the viewport. Drive branch selection with frequency balance, pulse count with attack strength, and glow with the amplitude envelope.
3. Wire microphone permission, a silent preview, and full-screen controls in `index.html`, `style.css`, and `main.mjs`. Serve the files over loopback using Node, with no dependency installation. Verify the launch path and exercise microphone input and projection controls in a browser.
