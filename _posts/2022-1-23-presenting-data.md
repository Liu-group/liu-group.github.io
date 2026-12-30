---
layout: post
comments: true
title: Tutorial 20. Interactive tutorial -- Making/reading scientific plots with less ambiguity 
---

### Learning objectives
* Recognize how the axis scale type, axis range, and other parameters can influence the appearance of a scientific plot.
* Tips for reading figures/ plotting figures with less ambiguity.

## Background

Making scientific plots and reading scientific plots are essential skills for chemistry students. It is important to realize that we should pay attention to some subtleties of a plot to avoid being misguided by its appearance.

For example, a student in my class found a paradox for the appearance of the blackbody radiation curve.

We have learned about plotting the blackbody radiation equation in an earlier tutorial ([Tutorial 11](/interactive-ultraviolet)).

We can either plot the energy density function $$\rho(\nu,T)$$ as a function of frequency $$\nu$$, or as a function of wavelength $$\lambda$$.

## Try and learn

First compare the two plots with their default settings. Then match the temperatures and switch the frequency axis from logarithmic to linear. What happens to each peak?

Move the controls to update the live plot and the parameter lines in the Python source. Edit the code and choose **Run Python** to see your own figure. The first run downloads Python packages in your browser. **Save .py** downloads your current code. **Reset** restores the example.

<link rel="stylesheet" href="/tutorial-plots.css" />
<script defer src="/tutorial-plots.js"></script>

<div class="liu-lab tex2jax_ignore" data-lab="20a" markdown="0">
<pre class="lab-source">import numpy as np
import matplotlib.pyplot as plt

T_freq = 298 # @param
T_wave = 5000 # @param
scale = "Log" # @param

# SI units. Spectral energy density per hertz.
h = 6.62607015e-34
k = 1.380649e-23
c = 299792458

def planck(nu, T):
    with np.errstate(over="ignore"):
        return 8*np.pi*h*(nu/c)**3 / np.expm1(h*nu/(k*T))

nu = np.logspace(12, 16, 1201)
nm = np.linspace(100, 10000, 1601)
fig, axes = plt.subplots(2, 1, figsize=(7, 6.5))
axes[0].plot(nu, planck(nu, T_freq), color="#173e73")
axes[0].set(xscale=scale.lower(), xlim=(1e12, 1e16),
            xlabel="Frequency (Hz)", title=f"Frequency at {T_freq} K")

# Same quantity per Hz, now evaluated at nu = c / wavelength.
axes[1].plot(nm, planck(c / (nm * 1e-9), T_wave), color="#067773")
axes[1].set(xlim=(100, 10000), xlabel="Wavelength (nm)",
            title=f"Wavelength at {T_wave} K")
for ax in axes:
    ax.set_ylabel("Energy density (J m⁻³ Hz⁻¹)")
    ax.set_ylim(bottom=0)
    ax.grid(alpha=0.2)
fig.tight_layout()
plt.show()</pre>
</div>


## Paradox

Since $\lambda=c/\nu$, you might expect the peaks to appear on opposite sides of the two panels. Why do both peaks appear toward the left at the default settings?

## Answer

1. The temperatures differ. The frequency plot starts at 298 K and the wavelength plot at 5000 K.
2. The intervals differ. The upper plot spans $10^{12}$ to $10^{16}$ Hz. Wavelengths from 100 to 10,000 nm in the lower plot correspond to about $3\times10^{15}$ down to $3\times10^{13}$ Hz.
3. The upper axis starts on a logarithmic scale. The lower axis is linear. The peak position on the page depends on both the scale and the endpoints.

Both vertical axes show spectral energy density **per hertz**. The lower panel simply evaluates the same function at $\nu=c/\lambda$. To obtain a density **per unit wavelength**, one must also include the factor $\lvert d\nu/d\lambda \rvert=c/\lambda^2$ with $\lambda$ in meters.

## Take home messages

It's easy to get confused when reading plots, or confuse the readers when making plots. Ask yourself the following questions when reading/making a plot:
1. What is the range of the axes?
2. What scale are the axes? Linear or log scale?
3. Are there additional parameters that control the plot other than the variables shown on the axis?

When reading the plots in publications, carefully read the captions and axis labels to avoid misunderstanding the plot.

When making plots for your homework, or research projects, make sure that we provide all the information clearly to make the reader understand what you mean to present.
