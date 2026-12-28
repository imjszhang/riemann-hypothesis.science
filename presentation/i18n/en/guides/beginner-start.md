# First steps and tour map

There are four primes up to 10. They’re 2, 3, 5 and 7. At 11 the count jumps to five. Draw the count as you go and you get a staircase. Mathematicians write this count as π(x). Riemann wanted to know how often the steps come.

## What to look for

### Why is there a step at 4?

There’s a second staircase in this classroom. It rises at every prime and every power of a prime. The steps at 2, 4 and 8 are the same size because all three are powers of 2. Try 12. It has two different prime factors, 2 and 3, so there’s no step there.

This weighted count is called Chebyshev’s function, ψ(x). Each prime power pᵏ, with k at least 1, adds ln p, the natural logarithm of p. The waves in **02 Waves** approximate this second staircase.

### What does a lamp mark?

Think of a function as a rule that turns an input into an output. For example, subtract 3 from whatever number you put in. When you put in 3, you get 0. We say **3 is a zero** of that function.

The Riemann zeta function, ζ(s), takes an input with two coordinates. Imagine a map. The first coordinate, the real part, tells you how far across to go. The second, the imaginary part, tells you how high to go. A lamp marks an input where the output is zero.

### What did Riemann conjecture?

Look between 0 and 1 on the horizontal scale. This region is the **critical strip**, `0 < Re(s) < 1`. The zeros inside it are called nontrivial zeros. The red line halfway across is the **critical line**, `Re(s) = 1/2`.

**The Riemann hypothesis says that every nontrivial zero lies on the red line.**

### How far apart are the lamps?

In **03 Lamps**, select lamp 2. Its height is about 21.0220. Subtract the first lamp’s height, 14.1347, to get a gap of about 6.8873. Now select lamp 3. Is the next gap wider or narrower?

The next gap is narrower, about 3.9888. Did you get 3.9889? Subtracting the displayed heights, 25.0109 − 21.0220, gives that answer. The classroom calculates the gap first, then rounds it to four decimal places.

Each lamp and its mirror image below the real axis contribute one wave. The higher the lamp, the faster the wave oscillates when you plot it against ln x.

We found these 100 heights with `mpmath.zetazero`. It searches along the red line. That makes the sample useful for studying gaps, but it can’t tell us whether there are zeros off the line.

## Five stops

| Stop | Try this |
|---|---|
| **01 Steps** | Start at 19. Go back one step. How far apart are the two primes? |
| **02 Waves** | Compare 0, 50 and 100 waves. Where does the curve still miss the steps? |
| **03 Lamps** | Compare the gaps at lamps 2 and 3. Open “Go deeper” to see the spacing as beads. |
| **04 Red line** | Move the first lamp off the line, then put it back. Only the model changes. |
| **05 Classroom** | Look at the six boards, open a book on the east wall or watch a short film at the back. |

## Where to start in the classroom

- **Curious about 7/8?** Open “7/8 and 1/2”. Try putting a zero three quarters of the way across. Which claim would it contradict?
- **Checking a proof?** Read Family 003, Alpöge’s proof and Family 384 separately. What does each claim? Who checked it?
- **Want to try a calculation?** Start with the first five zeros in the Python guide. A finite sample can’t prove the hypothesis. This project has not rerun Lean or Comparator.
- **Looking for a book?** Open Reading paths. You’ll need internet access for external resources.
