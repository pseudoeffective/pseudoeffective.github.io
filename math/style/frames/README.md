# style/frames — the "frames" design

A talk rewritten as a scrolling page of full-screen frames. Each frame stays pinned while the
reader scrolls through it; its text appears a paragraph ("beat") at a time, and its pictures
and formulas build up as the beats go by. Same colours and fonts as `style/deck/` (the slide
version); shares `style/fonts.css`, `style/designs/homebrew-fonts.css`, `style/katex/` and
`style/js/post.js` (formulas, light/dark switch).

```
frames.css   tokens, frame layout (head, text column, stage, faint back art), applet
             controls, BPD/permutation figures, the rail of frames
frames.js    which beat is current (by scroll position), builds, beat counter, rail,
             keys j / k for next / previous beat
```

One frame:

```html
<section class="frame" id="f4" data-title="4 · Bumpless pipe dreams">
  <div class="backdrop">
    <div class="backart" aria-hidden="true"><span class="glyph">\(\S\)</span></div>   (optional)
    <h2 class="frame-head"><span class="n">4</span>Bumpless pipe dreams</h2>
    <div class="col"><div class="beats">
      <div class="beat" data-beat="1"> text of step 1 </div>
      <div class="beat" data-beat="2"> text of step 2 </div>
    </div></div>
    <div class="stage">
      <div data-b="1"> appears at step 1 and stays </div>
      <div data-b="2-3"> shown at steps 2 and 3 only </div>
    </div>
  </div>
  <div class="track" aria-hidden="true"><i class="tick"></i><i class="tick"></i></div>
</section>
```

One `<i class="tick">` per step: add or remove ticks along with beats. A frame with class
`free` is an ordinary screen (no pinning, no beats), for applets: put the text in `.col` and
the applet in `.stage`. Sizes on the stage are in container units of the frame (`cqw`,
`cqh`; base text `3.2cqh`), so a frame keeps its composition at any window size.

Beat modes: `data-beats="stack"` (the default) keeps the earlier beats of a frame on screen,
dimmed, with the new one below; when the column fills up, the stack slides up and the oldest
text fades out at the top. `data-beats="replace"` shows one beat at a time. Put the attribute
on `<main>` to set it for the whole page, or on a single `<section class="frame">` to
override it there. In stack mode, `data-beat="k-m"` removes a beat after step m.

Applets can sit on a frame's stage like any other build (`<div data-b="1"> … applet … </div>`);
they become clickable once shown. `class="frame free"` gives an ordinary unpinned screen
instead.

A frame with class `text-frame` has no stage and no picture: its beats scroll through in a
centred column, with the same pacing (used for the story after the title). Omit `.stage`
(and `.frame-head`, if you like) in such a frame.

Narrow windows (phones) are not designed yet.
