---
layout: post
comments: true
title: Tutorial 11. Interactive tutorial -- Ultraviolet Catastrophe
---

### Learning objectives
* Try the interactive python code to plot the blackbody radiation curve with classical and Planck's formula.
* Learn the history of "ultraviolet catastrophe" and the birth of quantum mechanics

## Background

*"The beauty and clearness of the dynamical theory, which asserts heat and light to be modes of motion, is at present obscured by two clouds"* -- Lord Kelvin

Kelvin explained in his speech in 1900 that the "clouds" were two unexplained phenomena: the inability to detect the luminous ether, and the blackbody radiation.

### How should the blackbody radiation intensity look like as a function of the temperature of the blackbody?

* According to classical physics, an idealized blackbody at temperature $T$ emits radiation with a given energy density $\rho(\nu,T)$, where $\nu$ is the frequency of the light emitted.

$$ \rho(\nu;T)_{\textrm{classical}}d\nu = \frac{8\pi k_B T}{c^3}\nu^2d\nu $$

* In 1900, Max Planck assumed that light could be described as a set of harmonic oscillators, and that each oscillator carried only a discrete amount of energy

$$ E=nh\nu $$

where $n = 0, 1, 2, \ldots$ is a non-negative integer and $h$ is Planck’s constant. Then the blackbody radiation has the following formula

$$\rho(\nu;T)_{\textrm{Planck}}d\nu=\frac{8\pi h}{c^3}\frac{\nu^3 d\nu}{e^{h\nu/k_B T}-1}$$

## Try and learn

Compare the classical and Planck curves at several temperatures. At which frequencies is the classical approximation useful? Try changing the horizontal axis to wavelength in the Python code.

Move the controls to update the live plot and the parameter lines in the Python source. Edit the code and choose **Run Python** to see your own figure. The first run downloads Python packages in your browser. **Save .py** downloads your current code. **Reset** restores the example.

<link rel="stylesheet" href="/tutorial-plots.css" />
<script defer src="/tutorial-plots.js"></script>

<div class="liu-lab tex2jax_ignore" data-lab="11a" markdown="0">
<pre class="lab-source">import numpy as np
import matplotlib.pyplot as plt

T = 298 # @param

# SI units. Spectral energy density per hertz.
h = 6.62607015e-34
k = 1.380649e-23
c = 299792458

def planck(nu, T):
    with np.errstate(over="ignore"):
        return 8*np.pi*h*(nu/c)**3 / np.expm1(h*nu/(k*T))

nu = np.logspace(12, 16, 1201)
rho = planck(nu, T)
classical = 8*np.pi*k*T*nu**2/c**3

fig, ax = plt.subplots(figsize=(7, 4.5))
ax.plot(nu, rho, label="Planck", color="#173e73")
ax.plot(nu, classical, "--", label="Rayleigh–Jeans", color="#b54419")
ax.set(xscale="log", xlim=(1e12, 1e16), ylim=(0, 1.6*rho.max()),
       xlabel="Frequency (Hz)", ylabel="Energy density (J m⁻³ Hz⁻¹)",
       title=f"Blackbody radiation at {T} K")
ax.legend()
ax.grid(alpha=0.2)
plt.show()</pre>
</div>

## Further Reading
Ultraviolet Catastrophe on [Wikipedia](https://en.wikipedia.org/wiki/Ultraviolet_catastrophe)
