# The 7/8 boundary and zeros on the critical line

Draw two vertical lines. Label the left one 0 and the right one 1. Draw a red line halfway between them at 1/2. Now divide the strip into eight equal parts. The last mark before 1 is 7/8.

Think of each zero as a point on this map. Its horizontal coordinate is the real part, written `Re(s)`. Its vertical coordinate is the height. Here we only need to know how far across the point lies.

## Two different claims

- **The Riemann hypothesis** says every nontrivial zero of the Riemann zeta function lies on `Re(s) = 1/2`.
- **OpenAI/math Family 003** claims that the open half-plane `Re(s) > 7/8` contains no zeros of ζ(s). The strict inequality leaves the boundary line `Re(s) = 7/8` out of the claim.

### Try a point at 3/4

Put a question mark at 3/4, or 6/8. The question mark stands for a hypothetical zero.

- Could the 7/8 bound rule it out? **No.** The mark is to the left of 7/8.
- Would a zero there contradict the Riemann hypothesis? **Yes.** The mark is to the right of 1/2.

So a zero there would contradict the Riemann hypothesis while satisfying the 7/8 bound.

The interval from 7/8 to 1 spans one quarter of the right half of the strip. Its width tells us nothing about how close we are to a proof.

## Where to check the evidence

Three books on the east wall tell separate stories.

- **Family 003** explains the 7/8 boundary.
- **Alpöge’s proof** covers independent work on the full Riemann hypothesis and its external verification records.
- **Family 384** describes OpenAI/math’s claim for Dedekind zeta functions over number fields. In the material reviewed for this snapshot, we found no external verification page for this family.

Each check applies to the work it names. This project has not independently rerun Lean or Comparator.

## What can 100 lamps tell us?

At Stop 03, each lamp marks a height from a table of zeros. The first three are about 14.13, 21.02 and 25.01. Their gaps are about 6.89 and 3.99. Spread the beads to compare the gaps higher up the line.

The function `mpmath.zetazero` locates approximate zeros along `Re(s) = 1/2`. It does not search the whole strip. The sample lets you compare gaps. It cannot prove RH or the 7/8 result.
