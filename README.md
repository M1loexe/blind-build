# Blind Build

One model can see the car. The other one writes the code. They only talk in words.

This repo has the prompts for that setup, and a Mercedes-Maybach S 680 (2026 facelift) built in three.js with no downloaded model and no texture files.

![Boxes, wireframe, clay, paint](media/steps.jpg)

[Watch the video](media/blind_build_720.mp4)

## What's inside

- `prompts/1-eyes.md`: for the model that gets the photos. It measures, compares and corrects.
- `prompts/2-hands.md`: for the model that writes the code and gets no photos.
- `prompts/3-loop.md`: how the messages travel between the two.
- `src/spec.js`: the car as numbers: dimensions, counts and six curves.
- `src/car.js`: turns those numbers into a body, wheels, grille, lamps and badges.
- `src/stage.js`: the light strips and the wet floor.
- `index.html`: a viewer with the four steps: boxes, wireframe, clay, paint.

## Run it

Browsers don't load modules from a double-clicked file, so start any local server in this folder:

```
python -m http.server 8000
```

Then open <http://localhost:8000>. Drag to look around.

## Change the car

Everything is in `src/spec.js`. A lower roof, a longer wheelbase or 12 spokes is one number. The paint is the `paint` value of `buildCar()` in `src/car.js`.

## How the body works

The body is one lofted skin of 111,200 triangles. Each cross-section comes from the curves in `spec.js`. Glass, chrome strips, lamps and door gaps are not separate meshes: the shader draws them as distance shapes on that skin, so the edges stay sharp when you zoom in. Wheels, grille bars, handles, mirrors and badges are real geometry, placed with raycasts.

## What is real and what is staged

- **Real:** the code in `src/`. Claude Opus 5.6 wrote it in Claude Code. The small viewport and the code on the right side of the video come from this repo, with some lines shortened to fit.
- **Staged:** the conversation between Astra 6.3 and Opus 5.6 in the video is a script. Astra did not take part in this build, and there is no such built-in feature.
- **Not blind this time:** Opus had seen frames of the clip before writing the model, and looked at its own renders to fix mistakes.
- **The big car in the middle of the video is a separate clip.** It is not a render of this code.
- The prompts describe a setup you can run with any two models. The full two-model loop has not been tested end to end yet.

## Numbers

Length (5,484 mm) and wheelbase (133.7 in, 3,396 mm) come from press reports on the 2026 facelift: [Evo India](https://www.evoindia.com/article/mercedes-maybach-s-class-587397), [HiConsumption](https://hiconsumption.com/motors/2027-mercedes-maybach-s-class/). Width, height, overhangs and all the curves are approximations, so don't use this as a technical drawing.

## License

MIT for the code and the prompts. The video in `media/` is not covered by it.

A fan project. Not affiliated with Mercedes-Benz, OpenAI or Anthropic.
