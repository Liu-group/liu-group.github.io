---
layout: post
comments: true
title: Tutorial 13. Interactive -- Harmonic Oscillator in 1D
---

### Learning objectives
* Try the interactive python code to plot the wave function of Harmonic Oscillator (1D).
* Play with the different parameters and try answering the questions asked at the end of this tutorial.

## Background
1D harmonic oscillator is a simple, but very important model for chemists, because its relation with diatomic molecule vibration. The potential of the 1D harmonic oscillator is a quadratic function with respect to the position $x$:

$$ V(x) = \frac{1}{2} m\omega^2 x^2 $$

where $m$ is the mass of the harmonic oscillator, $\omega=\sqrt{\frac{k}{m}}$ is the angular frequency, and $k$ is the force constant.

### Solution
The eigenvalues of the Hamiltonian of 1D Harmonic oscillator are very simple:

$$ E_v = \hbar \omega (v+\frac{1}{2}),\ \ v=0,1,2,\dots $$,
where $v$ is an integer quantum number.

However, the corresponding eigenfunctions are relatively complicated:

$$\psi_v(x) = \frac{1}{(2^vv!)^{\frac{1}{2}}}(\alpha/\pi)^{\frac{1}{4}}H_v(\sqrt{\alpha}\,x)e^{-\frac{1}{2}\alpha x^2}, \ \ v=0,1,2,\dots$$

where $\alpha$ is defined as

$$ \alpha = \frac{m\omega}{\hbar}$$

and $H_v(x)$ are Hermite polynomials, for which we don't have an intuition about the shapes.

Because of the complexity of the formula, visualization is important to deepen the students' understanding of the Harmonic Oscillator wave functions.

## Try and learn

Choose a vibrational state $v$ from 0 to 20. The panels show a scaled Hermite polynomial, the wave function, and the probability density. Vary $m$ and $\omega$ independently from 0.01 to 10 in atomic units.

Move the controls to update the live plot and the parameter lines in the Python source. Edit the code and choose **Run Python** to see your own figure. The first run downloads Python packages in your browser. **Save .py** downloads your current code. **Reset** restores the example.

<link rel="stylesheet" href="/tutorial-plots.css" />
<script defer src="/tutorial-plots.js"></script>

<div class="liu-lab tex2jax_ignore" data-lab="13a" markdown="0">
<pre class="lab-source">import numpy as np
import matplotlib.pyplot as plt

v = 0 # @param
m = 0.5 # @param
omega = 2 # @param

from math import factorial

# Atomic units, hbar = 1. Use the physicists' Hermite polynomials.
alpha = m * omega
turn = np.sqrt((2*v + 1) / alpha)
radius = turn + 3 / np.sqrt(alpha)
x = np.linspace(-radius, radius, 901)
z = np.sqrt(alpha) * x
H = np.polynomial.hermite.hermval(z, [0]*v + [1])
scaled_H = H / np.sqrt(2.0**v * factorial(v))
psi = (alpha/np.pi)**0.25 * scaled_H * np.exp(-z**2/2)

fig, ax = plt.subplots(3, 1, sharex=True, figsize=(7, 7))
ax[0].plot(x, scaled_H, color='#173e73')
ax[0].set_ylim(-1.65, 1.65)  # Focus on the zeros.
ax[0].set_ylabel(r'$H_v(z)/\sqrt{2^v v!}$')
ax[1].plot(x, psi, color='#173e73')
ax[1].set_ylabel(r'$\psi_v(x)$')
ax[2].plot(x, psi**2, color='#b54419')
ax[2].fill_between(x, 0, psi**2, color='#b54419', alpha=0.2)
ax[2].set_ylabel(r'$|\psi_v(x)|^2$')
ax[2].set_xlabel('x (bohr)')
ax[2].set_ylim(bottom=0)
for panel in ax:
    panel.grid(alpha=0.2)
    panel.set_xlim(-radius, radius)
for panel in ax[1:]:
    for t in [-turn, turn]:
        panel.axvline(t, ls='--', color='#067773')
fig.tight_layout()
plt.show()</pre>
</div>

### Plot the probability distribution together with the energy levels and the potential
After visualizing the individual states, we can do something even more exciting. You might have seen some textbook figures plotting the wave functions (or probability distributions) of multiple states and the harmonic potential together, clearly showing how the wave functions extend into the classically forbidden region. We can do the same thing here!

Change the highest state to see how the densities compare at different energies.

<div class="liu-lab tex2jax_ignore" data-lab="13b" markdown="0">
<pre class="lab-source">import numpy as np
import matplotlib.pyplot as plt

vmax = 4 # @param
m = 0.5 # @param
omega = 2 # @param

from math import factorial

# Atomic units. Use one display scale for every density.
alpha = m * omega
radius = (np.sqrt(2*vmax + 1) + 2.3) / np.sqrt(alpha)
x = np.linspace(-radius, radius, 641)
z = np.sqrt(alpha) * x
scale = 0.76 * omega / np.sqrt(alpha/np.pi)

fig, ax = plt.subplots(figsize=(7, 5))
for v in range(vmax + 1):
    E = omega * (v + 0.5)
    turn = np.sqrt((2*v + 1) / alpha)
    H = np.polynomial.hermite.hermval(z, [0]*v + [1])
    psi = (alpha/np.pi)**0.25 * H * np.exp(-z**2/2)
    psi /= np.sqrt(2.0**v * factorial(v))
    curve = E + scale * psi**2
    ax.plot(x, curve, color='#b54419')
    ax.fill_between(x, E, curve, color='#b54419', alpha=0.2)
    ax.plot([-turn, turn], [E, E], color='#067773')
ax.plot(x, 0.5*m*omega**2*x**2, color='#173e73')
ax.set(xlim=(-radius, radius), ylim=(0, omega*(vmax+1.5)),
       xlabel='x (bohr)', ylabel='Energy (hartree)')
fig.tight_layout()
plt.show()</pre>
</div>
## Question
* Did you observe certain symmetry in the eigenfunctions?
* Where is the maximum of the probability distribution when $v=0$ or other small numbers?
* Where are the maxima of the probability distribution when $v$ takes large numbers, say 15? How does that relate to the result of classical mechanics?
* As $v$ increases, do you see more probability outside the classical region? Or less?
* Do you know how this analytical solution is obtained?
* Apart from the analytical solution, can you solve this problem numerically with the Numerov method?
