# The Inkwell Isles

A handwriting adventure for iPad and Apple Pencil, made for a 3rd grade class.
Kids rewrite the letters a storm washed off the islands: trace, follow dots,
start from a dot, then write on their own, and beat The Smudge in a boss fight.

**Play:** https://ryanjmaia.github.io/inkwell-isles/
On an iPad, open it in Safari and use Share > Add to Home Screen.

## What's in this prototype
- Profile picker for shared iPads; teacher settings behind a code (default 1234)
- Reading levels per student: Listen (no text, all audio), Read along, Read
- Print (Handwriting Without Tears style Magic c letters: c o a d g q) and a
  cursive campaign (undercurve letters: i t u w e l); students can start in either
- Grading of start spot, direction, shape and staying on the lines
- Every attempt is saved on the iPad for future teacher reports

## Files
- `js/letters.js` letter models (line units: 0 top, 1 midline, 2 baseline)
- `js/grader.js` scoring
- `js/pad.js` Apple Pencil writing surface
- `js/app.js` screens, saving, audio
