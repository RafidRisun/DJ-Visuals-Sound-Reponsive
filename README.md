# Disco Guitar Visualizer

A live acoustic-guitar visualizer for a projector. Pick a scene from the menu or use **1–9**, **0**, **B**, **V**, **T**, and **D**, including in full screen. Use **←** and **→** to cycle through the scenes with a one-second fade to black and a one-second fade in. The visuals respond to 24 frequency bands from 65 Hz to 6 kHz. A chord can move several parts of the projection at the same time.

| Key | Scene | Frequency response |
| --- | --- | --- |
| 1 | Glowing Branches | Individual limbs and tips glow with their band. A strum sends light along several paths. |
| 2 | Cut Paper | Fans, triangles, strips, and zigzags expand and rotate. |
| 3 | Prism 3D | The corners of rotating cubes stretch in perspective and edges brighten. |
| 4 | Tidal Waves | The low end drives broad swells. Higher bands lift tighter ripples. |
| 5 | Spiral Galaxy | Stars brighten and shift outward with their assigned bands. |
| 6 | Kaleidoscope | Individual rings stretch and change color. |
| 7 | Refracted Bloom | Each gradient fold opens and brightens with its own frequency band. |
| 8 | Chromatic Signal | Overlapping color layers swell along a steady centerline. |
| 9 | Stage Sun | Individual strips brighten with the spectrum. Strong high frequencies displace the circular outline. |
| 0 | Pixel Flower | Bass stretches the petals, mids extend them, and high frequencies widen their edges and animate the grid. |
| B | Spectral Bloom | Flowers open across six frequency registers. Each outline corresponds to one band, with its center frequency shown when active. |
| V | Prismatic Vortex | Frequency bands brighten and stretch individual rainbow trails as they spiral outward. |
| T | Star Tunnel | Violet beams and individual stars brighten and streak outward with their bands. |
| D | LED Drift | Frequency bands push diagonal waves through a blue dot matrix and spark individual white and pink LEDs. |

In Refracted Bloom, Chromatic Signal, and Pixel Flower, a sustained note keeps the layers moving and sends fragments through the projection. Plucks release small bursts and hard strums scatter many more fragments. Stage Sun reserves scattering for strong high-frequency energy.

## Rehearse

1. Open a terminal in this folder and run `node server.mjs`. Open [the local visualizer](http://127.0.0.1:5173) in Chrome or Edge.
2. Choose **Start microphone** and allow access. Play a soft pluck, a high pluck, then a full strum. Adjust **Sensitivity** until soft notes produce a pulse and the input meter stays low during pauses. The app uses your browser’s default microphone and processes the audio locally.
3. Move the browser window onto the projector display. Choose **Full screen** or press **F**. The controls disappear after a moment and return when you move the pointer. Press **Esc** to exit full screen.

**Preview** cycles through silent simulated plucks and strums so you can frame the projection without a guitar. It releases the microphone if it was active.

## Map the projection

Move the visualizer onto the projector display and enter full screen before mapping. Reveal the controls with the pointer and choose **Edit projection**.

- Choose **Pen** and click for corners or drag for curves. Click the last anchor to remove its outgoing handle and straighten the next segment. Click the first anchor or press **Enter** to close the path.
- Choose **Rectangle** and drag to mark a rectangular area. Use **Points** to select either shape type and drag square anchors or round curve handles.
- Choose **Move / Resize** to drag the entire shape or resize it with the bounding box handles. Choose **Curve** to drag an existing edge into a curve.
- Set **Draw** to **Reveal area** to let visuals through or **Cutout** to black out part of the projection. Overlapping reveal areas join together. Cutouts take priority.
- Choose **Done** to hide the guides. **Mask on** toggles the mask without deleting its shapes. The mask applies to all scenes and is saved in the current browser at this address.

Run the audio response tests with `node --test`.
"# DJ-Visuals-Sound-Reponsive" 
