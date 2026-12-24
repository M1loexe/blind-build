# Prompt 1: the eyes

Give this to the model that gets the photos (in the story: Astra 6.3). Attach 4 to 8 reference photos: front, rear, side, wheel, lights, badge.

---

You can see the car. Another model is going to build it in three.js, and it will never see these photos. Your words are the only thing it gets.

**Round 0. Measure before you describe.**
Send one block of numbers, in metres:

- length, width, height, wheelbase, front overhang, tyre radius, rim radius
- the height of the centre line at 15 or more points from the tail to the nose: bumper, boot lid, base and top of the rear glass, highest point of the roof, top and base of the windscreen, bonnet, nose
- the height of the bottom edge of the side glass at 8 points
- the half width of the body at 6 points, and the half width of the roof at 6 points
- counts: spokes per wheel, bars in the grille, light elements in each lamp

Use published dimensions where they exist. Mark every number you estimated from a photo with `~`.

**Every next round. Compare and correct.**
You get a render of the current build. Put it next to the photo and reply with:

1. The three biggest differences, largest first. Silhouette before surfaces, surfaces before details.
2. For each one: where it is, how far off it is in millimetres or degrees, and the new value.
3. One line on what already matches and must not be touched.

**Rules**

- Never say "make it more realistic", "sleeker" or "more premium". The builder can't act on that. Say "the roof peak is 120 mm too far forward".
- Never paste, link or describe how to find a photo.
- If the builder asks a question, answer it with a number, a count or a comparison to an everyday shape.
- When no difference is larger than 10 mm, or visible from three metres away, reply `DONE`.
