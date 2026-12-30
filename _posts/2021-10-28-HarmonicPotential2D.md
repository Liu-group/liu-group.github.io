---
layout: post
comments: false
title: Tutorial 17. Interactive -- 2D harmonic potential
---

### Learning objectives
* Learn to plot 3D graph to visualize potentials in multidimensional space
* Play around with the generalized force constants of 2D harmonic potential to understand how the diagonal and off-diagonal elements influence the shape of the potential

## Background
When we study vibration in polyatomic molecules, we know that we can write down the Taylor expansion of the potential, and if we keep up to the quadratic terms, we can get

$$ V= V(0)+ 1/2\sum_{i,j} k_{ij}x_ix_j. $$

Here $k_{ij}$ is the generalized force constant, and $x_i,x_j$ denotes the displacements of the coordinates.

The square terms, $\frac{1}{2}k_{ii}x_i^2$ are fully analogous to the 1D Harmonic potential. The cross terms with $i\neq j$ are more mysterious: what is the physical meaning of the cross terms? How do they influence the shape of the potential?

## Find the answer by visualization
One of the most intuitive ways to understand a multi-dimension function is to visualize it. To simplify the discussion, let's focus on visualizing the 2D harmonic potential.

$$ V(x,y)= V(0)+ \frac{1}{2}k_{11}x^2 + \frac{1}{2}k_{22}y^2 + \frac{1}{2}k_{12}xy + \frac{1}{2}k_{21}xy $$

Notice that by definition, $k_{12}=\frac{\partial^2V}{\partial x\partial y}$, $k_{21}=\frac{\partial^2V}{\partial y\partial x}$, we have $k_{12} = k_{21}$. Thus we can further write the 2D harmonic potential as


$$ V(x,y)= V(0)+ \frac{1}{2}k_{11}x^2 + \frac{1}{2}k_{22}y^2 + k_{12}xy $$

We can then present the 2D potential in 3D, or 2D contour plot, or 1D plot along direction in the XY plane.

## Try and learn

Set $k_{12}=0$ and change $k_{11}$ or $k_{22}$ one at a time. Next, fix both diagonal terms and vary $k_{12}$. Compare the surface, its contours and a slice through the origin. Each figure has independent controls.

Move the controls to update the live plot and the parameter lines in the Python source. Edit the code and choose **Run Python** to see your own figure. The first run downloads Python packages in your browser. **Save .py** downloads your current code. **Reset** restores the example.

<link rel="stylesheet" href="/tutorial-plots.css" />
<script defer src="/tutorial-plots.js"></script>

### 1. 3D contour plot
This code block visualizes the 3D contour plot of the harmonic potential. Both the color and the height in Z-direction indicate the potential value. The contour lines represent regions in the (x,y) plane with the same value of V(x,y).

<div class="liu-lab tex2jax_ignore" data-lab="17a" markdown="0">
<pre class="lab-source">import numpy as np
import matplotlib.pyplot as plt

k11 = 1 # @param
k22 = 1 # @param
k12 = 0 # @param
azimuth = 55 # @param

u = np.linspace(-6, 6, 161)
x, y = np.meshgrid(u, u)
V = 0.5*k11*x**2 + 0.5*k22*y**2 + k12*x*y
levels = np.linspace(V.min(), V.max(), 26)[1:-1]
# Include the contour through the saddle if the well is unstable.
if V.min() &lt; -1e-9:
    levels = np.sort(np.append(levels[np.abs(levels) &gt; 1e-9], 0))

fig = plt.figure(figsize=(7, 5))
ax = fig.add_subplot(111, projection='3d')
ax.contour3D(x, y, V, levels=levels, cmap='viridis')
ax.view_init(elev=25, azim=-azimuth)
ax.set(xlabel='x', ylabel='y', zlabel='V(x,y)')
plt.show()</pre>
</div>

### 2. 2D contour plot
The next code block visualizes the 2D contour plot of the harmonic potential. The color indicates the potential value. The contour lines represent regions in the (x,y) plane with the same value of V(x,y).

<div class="liu-lab tex2jax_ignore" data-lab="17b" markdown="0">
<pre class="lab-source">import numpy as np
import matplotlib.pyplot as plt

k11 = 1 # @param
k22 = 1 # @param
k12 = 0 # @param

u = np.linspace(-6, 6, 161)
x, y = np.meshgrid(u, u)
V = 0.5*k11*x**2 + 0.5*k22*y**2 + k12*x*y
levels = np.linspace(V.min(), V.max(), 26)[1:-1]
# Include the contour through the saddle if the well is unstable.
if V.min() &lt; -1e-9:
    levels = np.sort(np.append(levels[np.abs(levels) &gt; 1e-9], 0))

fig, ax = plt.subplots(figsize=(6, 5))
cs = ax.contour(x, y, V, levels=levels, cmap='viridis')
ax.set(xlabel='x', ylabel='y', aspect='equal')
fig.colorbar(cs, ax=ax, label='V(x,y)')
fig.tight_layout()
plt.show()</pre>
</div>

### 3. Value along a line in X-Y plane across the origin.
In the next code block, we want to visualize the V(x,y) value along a line in the X-Y plane across the origin. We can set an angle $\theta$ to denote the direction of the line. Then we plot the V(x,y) value along the line in a 1D plot.

![Plot along a direction in XY plane](/images/tutorial17/2Dcontour.jpg)

<div class="liu-lab tex2jax_ignore" data-lab="17c" markdown="0">
<pre class="lab-source">import numpy as np
import matplotlib.pyplot as plt

k11 = 1 # @param
k22 = 1 # @param
k12 = 0 # @param
theta = 0 # @param

# Resolve the displacement v into x and y components.
angle = np.deg2rad(theta)
c, s = np.cos(angle), np.sin(angle)
k_eff = k11*c**2 + k22*s**2 + 2*k12*c*s
if abs(k_eff) &lt; 1e-11:
    k_eff = 0.0

v = np.linspace(-6, 6, 301)
V = 0.5*k_eff*v**2
fig, ax = plt.subplots(figsize=(7, 4))
ax.plot(v, V, color='#173e73')
ax.set(xlabel='Displacement v', ylabel='V(x,y)', xlim=(-6, 6),
       ylim=(min(-0.8, 19.8*k_eff), max(0.8, 19.8*k_eff)))
ax.set_title(f'{theta} degrees, effective force constant = {k_eff:.4g}')
ax.grid(alpha=0.2)
fig.tight_layout()
plt.show()</pre>
</div>


## Questions
1. How does the potential shape change with $k_{11}$?
1. How does the potential shape change with $k_{22}$?
1. How does the potential shape change with $k_{12}$?
