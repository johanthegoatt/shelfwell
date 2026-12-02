# Shelfwell

[![test](https://github.com/johanthegoatt/shelfwell/actions/workflows/test.yml/badge.svg)](https://github.com/johanthegoatt/shelfwell/actions/workflows/test.yml)

Will the shelf sag? Put in a shelf's size, what it's made of and what goes on it, and Shelfwell works out how many brackets it needs and how far it would dip in the middle, drawn to scale.

## What it does

A shelf is a little beam. Between any two brackets it dips in the middle under the weight on it, and how far it dips comes down to four things: how far apart the brackets are, how heavy the load is, how thick the shelf is, and what it's made of. Shelfwell:

- works out the dip in the middle of a span from the loaded-beam formula,
- adds brackets until that dip is small enough not to show,
- draws the shelf sagging between its brackets against a flat reference line,
- tells you the span between brackets, the overhang past each end, and the true dip in millimetres,
- flags the special cases: a long overhang that can see-saw, and a glass shelf, which is sized by strength, not dip.

## The method

The dip in the middle of one span, for a board carrying a weight spread along it, is the standard result for a uniformly loaded beam on two supports — the same one a woodworker's sagulator uses:

```
dip = 5 · w · span⁴ / (384 · E · I)
```

- `w` is the weight per metre along the shelf,
- `span` is the clear distance between two brackets,
- `E` is the material's stiffness (its modulus of elasticity),
- `I` is the stiffness of the shelf's shape, `depth · thickness³ / 12`.

Thickness is cubed, so it matters far more than depth: stepping an 18 mm board up to 25 mm stiffens it much more than making it deeper. A firm shelf is held to a dip under its span over 600 (the "no visible sag" line, about half a millimetre over a 300 mm span); the everyday setting allows span over 360, the usual building serviceability limit.

The single-span model is on the safe side: a shelf carried on three or more brackets behaves as one continuous beam and dips a little less than each span on its own, and the small overhangs past the end brackets pull the middle up a touch. Material stiffness figures are typical published values and vary with grade and moisture, so the result is a planning guide, not a structural calculation — check anything load-bearing, and any glass shelf, against a proper load table.

## A worked example

A 900 mm pine shelf, 200 mm deep and 18 mm thick, loaded with books (about 30 kg over the metre), dips roughly 1.2 mm in the middle on two brackets — firm, with no dip you'd notice. The same shelf in MDF is far less stiff and dips about 2.9 mm on two brackets, so Shelfwell moves to three, bringing it back under a fifth of a millimetre. Step the pine board up from 18 mm to 25 mm and the dip more than halves, because thickness counts three times over.

## Run it

Open `index.html` in a browser. No build, no server, no accounts.

## Test

```
npm test
```

Pure functions in `src/core.js`, no DOM, run under `node --test`.

## Licence

MIT.
