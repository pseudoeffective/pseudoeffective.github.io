# style/deck — the "slate" design for talks

A layout for turning a slide deck into a scrolling page. It is separate from the paper
layout (`style/css/`, `tools/tex2post.py`): pages using it are written by hand. It shares
`style/fonts.css` (Charter), `style/designs/homebrew-fonts.css` (IBM Plex Mono),
`style/katex/` and `style/js/post.js` (which typesets the formulas and runs the light/dark
switch).

```
deck.css   tokens (dark slate by default, light = whiteboard), title screen, contents,
           scenes (board + cards), interludes, applet controls, BPD/permutation figures
deck.js    shows build k of a slide when card k reaches the middle of the window;
           the pill in the top-left corner naming the current slide
```

Markup of one slide (a "scene"):

```html
<section class="scene" id="s-name" data-num="04" data-title="Bumpless pipe dreams">
  <div class="board"><div class="slide">
    <h2 class="slide-title">Bumpless pipe dreams</h2>
    <div class="slide-body">
      <p data-b="1">shown from click 1 on</p>
      <p data-b="2-3" class="fade">shown at clicks 2 and 3 only (class fade: no wipe)</p>
    </div>
  </div></div>
  <div class="steps">
    <div class="step" data-step="1"><div class="card"> text for click 1 </div></div>
    <div class="step" data-step="2"><div class="card"> text for click 2 </div></div>
  </div>
</section>
```

Inside `.slide-body`, size things in container units of the slide (`cqw`, `cqh`); the base
text size is `4cqh`. Between scenes, `<section class="interlude">` is an ordinary column
(for applets). Wide screens: cards on the left, board pinned on the right. Narrow screens:
board pinned on top, cards beneath (still to be tuned).

The first post using it is `schubert-sim/`.

## The article layout

`article.css` + `article.js` (loaded after `deck.css`) give the same design as a continuous
article: a sticky contents column that marks the section being read, the text, and margin
notes (`<span class="side">`); figures and applets with class `wide` reach into the margin.
Theorem-like blocks: `<div class="thm">` (also `thm defn`, `thm conj`) with a
`<span class="thm-head">`. A figure with class `build` reveals its parts `data-b="1"`,
`"2"`, … in order when it comes into view, with step/replay buttons; `data-cap` on a part
gives the caption for that step. The first post using it is `computing-schubert/`.
