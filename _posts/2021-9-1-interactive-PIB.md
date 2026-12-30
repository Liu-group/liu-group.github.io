---
layout: post
comments: true
title: Tutorial 12. Interactive -- Particle in a box in 1D
---

### Learning objectives
* Try the interactive python code to plot the 1D particle in a box wave function.
* Observe the change of the wave function with different box lengths and quantum numbers.

## Background
1D particle in a box problem is almost always the first model system discussed in quantum chemistry courses. We want to solve the time-independent Schrödinger equation 

$$\hat{H}\psi = E\psi$$

for a 1-D particle. The particle moves in 1D, with a potential that models the walls of a box must not allow the particle to get out of the range $0\le x\le L$.

$$V(x) =
\begin{cases}
\infty & x<0 \textrm{ or } x>L\\
0 & 0 \le x \le L
\end{cases}
$$

### Solution
The solution of 1D particle in a box:
$$\psi(x)=
\begin{cases}
0 & x<0 \textrm{ or } x>L\\
\psi_n(x) = \sqrt{2/L}\textrm{sin}(\frac{n\pi x}{L}), \ \ n=1,2,3\dots & 0 \le x \le L
\end{cases}
$$

## Try and learn

The upper panel shows $\psi_n(x)$ and the lower panel shows $\lvert \psi_n(x) \rvert^2$. Vary $n$ from 1 to 100, then change the box length $L$ from 0.1 to 100 bohr. The dashed lines mark the two walls.

Move the controls to update the live plot and the parameter lines in the Python source. Edit the code and choose **Run Python** to see your own figure. The first run downloads Python packages in your browser. **Save .py** downloads your current code. **Reset** restores the example.

<link rel="stylesheet" href="/tutorial-plots.css" />
<script defer src="/tutorial-plots.js"></script>

<div class="liu-lab tex2jax_ignore" data-lab="12a" markdown="0">
<pre class="lab-source">import numpy as np
import matplotlib.pyplot as plt

n = 1 # @param
L = 1.0 # @param

# Sample at least 32 intervals per half wave.
x = np.linspace(0, L, max(601, 32*n + 1))
psi = np.sqrt(2/L) * np.sin(n*np.pi*x/L)
density = np.abs(psi)**2

fig, axes = plt.subplots(2, 1, figsize=(7, 5), sharex=True)
axes[0].plot(x, psi, color="#173e73")
axes[0].set_ylabel("ψ(x)")
axes[1].plot(x, density, color="#067773")
axes[1].fill_between(x, density, color="#067773", alpha=0.14)
axes[1].set(xlabel="Position (bohr)", ylabel="|ψ(x)|²", ylim=(0, 2.2/L))
for ax in axes:
    ax.axhline(0, color="gray", linewidth=0.7)
    for wall in [0, L]:
        ax.axvline(wall, linestyle="--", color="#b54419")
    ax.grid(alpha=0.2)
fig.suptitle(f"Particle in a box, n = {n}, L = {L} bohr")
plt.show()</pre>
</div>

## Question
* The wavefunction is zero at certain points; these points are called nodes. How does the number of nodes change with $n$?
* Where is the maximum of the probability distribution when $n=1$?
* Where are the maxima of the probability distribution when $n$ takes large numbers, say 100? How does that relate to the result of classical mechanics?
