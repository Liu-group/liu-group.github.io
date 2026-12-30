---
layout: post
comments: true
title: Tutorial 15. Interactive -- Solve Schrödinger Eq Numerically with Numerov method
---
### Learning objectives
* Learn the basics about Numerov method
* Try the interactive python code to solve particle in a box problem numerically
* Understand how grid size can influence the accuracy of grid-based methods.

## Background

Analytical solution to the Schrödinger equation is only available for a few model systems. Most systems need to be solved with numerical methods. One type of numerical method is the grid-based method.


There is an excellent introduction to grid-based methods in the online open-source textbook [<span style="color:blue">**LibreTexts**</span>](https://chem.libretexts.org/Bookshelves/Physical_and_Theoretical_Chemistry_Textbook_Maps/Time_Dependent_Quantum_Mechanics_and_Spectroscopy_(Tokmakoff)/01%3A_Overview_of_Time-Independent_Quantum_Mechanics/1.05%3A_Numerically_Solving_the_Schrodinger_Equation). The [<span style="color:blue">**article**</span>](https://chem.libretexts.org/Bookshelves/Physical_and_Theoretical_Chemistry_Textbook_Maps/Time_Dependent_Quantum_Mechanics_and_Spectroscopy_(Tokmakoff)/01%3A_Overview_of_Time-Independent_Quantum_Mechanics/1.05%3A_Numerically_Solving_the_Schrodinger_Equation) by Prof. Andrei Tokmakoff of the University of Chicago summarized the basic concepts about two grid-based methods: the Numerov method and the Discrete Variable Representation (DVR). Please read that online article to learn about the basic equations used in Numerov method.

Intuitively, the Numerov method is based on finite difference approximation, like other grid-based methods for solving PDE and ODE. It gives us an equation that relates the function value at three neighboring grid points. Given the function value at two initial points, we can propagate and get the function values at the rest grid points one-by-one. We can propagate from the left boundary or the right boundary and get two numerical solutions (let's call them $\psi_\mathrm{left}$ and $\psi_\mathrm{right}$), as shown in the videos below.

* Run Numerov method from left:
<iframe width="425" src="/images/tutorial15/numerov_left.mp4" frameborder="0" loop ></iframe>


* Run Numerov method from right:
<iframe width="425" src="/images/tutorial15/numerov_right.mp4" frameborder="0" loop ></iframe>


This interactive tutorial will use the Numerov method to solve the particle-in-a-box problem in 1 dimension.

### Solution
In this example, we use atomic units. Then $\hbar=1$. Mass unit is electron mass $m_e$=1. The energy unit is Hartree $E_h$=1. The length unit is bohr.

For simplicity, we assume that we work on a particle in a box problem where the particle mass $m=1$ ($m_e$), box length L=1 (bohr), and the range inside the box is $x\in [0,1]$. Hence, we have

$$-\frac{\hbar^2}{2m}\psi''=E\psi$$

for $x\in [0,1]$.

Boundary conditions:

$$\psi(0)=0$$

$$\psi(1)=0$$

**For simplicity**, assume we already know the energy of the first eigenstate is

$$\frac{n^2h^2}{8mL^2}=\frac{(2\pi\hbar)^2n^2}{8mL^2}=\frac{\pi^2}{2}$$

(in hartree, for $n=1$). We will use this energy to solve for the ground-state wave function.

The Schrödinger equation can be simplified as

$$ \psi''=-\pi^2 \psi$$

The Schrödinger equation

$$\psi''=-k^2(x) \psi$$

has the second-order finite difference approximation

$$\psi(x_{n+1}) = 2\psi(x_n)-\psi(x_{n-1})-\delta^2k^2(x_n)\psi(x_n)$$

For constant $k^2=\pi^2$, write $q=(\pi\delta)^2$. The three-point formula above has coefficient $2-q$ on $\psi(x_n)$. Numerov replaces it with $2(1-5q/12)/(1+q/12)$. Compare both methods below.

Writing the code is straightforward, except for one immediate problem:


**Q:** Whether we start the propagation from the left or the right boundary, we only know $\psi(x_0)$, but the propagation needs two known points $\psi(x_0)$ and $\psi(x_1)$ to get the 3rd point $\psi(x_2)$.
**A:** We can choose an arbitrary positive value for $\psi(x_1)$, and later we can normalize the wave function.

## Try and learn

Compare Numerov with the three-point finite difference method on the same grid.

1. Do the solutions propagated from opposite walls agree with three grid points? What changes above 50 points?
2. Why does the vertical scale change when the value at the second grid point is fixed? How could you remove this dependence?
3. How does propagation time vary with grid size? Compare several runs.

Move the controls to update the live plot and the parameter lines in the Python source. Edit the code and choose **Run Python** to see your own figure. The first run downloads Python packages in your browser. **Save .py** downloads your current code. **Reset** restores the example.

<link rel="stylesheet" href="/tutorial-plots.css" />
<script defer src="/tutorial-plots.js"></script>

<div class="liu-lab tex2jax_ignore" data-lab="15a" markdown="0">
<pre class="lab-source">import numpy as np
import matplotlib.pyplot as plt

npoints = 10 # @param
method = 'Numerov' # @param

# Atomic units. Ground state in a unit box at E = pi^2 / 2.
x = np.linspace(0, 1, npoints)
h = x[1] - x[0]
q = (np.pi * h)**2
if method == 'Numerov':
    c = 2 * (1 - 5*q/12) / (1 + q/12)
else:
    c = 2 - q

def propagate():
    left, right = np.zeros_like(x), np.zeros_like(x)
    left[1] = right[-2] = 0.01
    for j in range(1, npoints - 1):
        left[j+1] = c * left[j] - left[j-1]
        right[-j-2] = c * right[-j-1] - right[-j]
    return left, right

from time import perf_counter
trials = 100
start = perf_counter()
for _ in range(trials):
    left, right = propagate()
us = (perf_counter() - start) * 1e6 / trials
title = f"{npoints} points, {us:.3g} µs per pair of sweeps"

fig, ax = plt.subplots(figsize=(7, 4), constrained_layout=True)
marker = "o" if npoints &lt;= 35 else None
ax.plot(x, left, color="#113e74", marker=marker, label="From left")
ax.plot(x, right, "--", color="#bd4c1b", marker=marker, label="From right")
ax.set(xlim=(0, 1), xlabel="Position x (bohr)",
       ylabel=r"$\psi(x)$ (arbitrary units)", title=title)
ax.legend()
plt.show()</pre>
</div>

### Integrate the probability density

The code uses the trapezoidal rule to estimate the integral of $\lvert \psi \rvert^2$. Vary the grid size. Is the result equal to one?

<div class="liu-lab tex2jax_ignore" data-lab="15b" markdown="0">
<pre class="lab-source">import numpy as np
import matplotlib.pyplot as plt

npoints = 10 # @param
method = 'Numerov' # @param

# Atomic units. Ground state in a unit box at E = pi^2 / 2.
x = np.linspace(0, 1, npoints)
h = x[1] - x[0]
q = (np.pi * h)**2
if method == 'Numerov':
    c = 2 * (1 - 5*q/12) / (1 + q/12)
else:
    c = 2 - q

def propagate():
    left, right = np.zeros_like(x), np.zeros_like(x)
    left[1] = right[-2] = 0.01
    for j in range(1, npoints - 1):
        left[j+1] = c * left[j] - left[j-1]
        right[-j-2] = c * right[-j-1] - right[-j]
    return left, right

left, right = propagate()

# Integrate |psi|^2 by the trapezoidal rule.
def probability(psi):
    density = np.abs(psi)**2
    return h * np.sum((density[1:] + density[:-1]) / 2)

title = (r"$\int |\psi|^2\,dx$"
         f"   Left {probability(left):.5g}   Right {probability(right):.5g}")

fig, ax = plt.subplots(figsize=(7, 4), constrained_layout=True)
marker = "o" if npoints &lt;= 35 else None
ax.plot(x, left, color="#113e74", marker=marker, label="From left")
ax.plot(x, right, "--", color="#bd4c1b", marker=marker, label="From right")
ax.set(xlim=(0, 1), xlabel="Position x (bohr)",
       ylabel=r"$\psi(x)$ (arbitrary units)", title=title)
ax.legend()
plt.show()</pre>
</div>

### Normalize and compare with the exact solution

Find the normalization step in the source. Start with three grid points, then refine the grid. What happens to the integral and to the difference between the computed solution and the exact curve?

<div class="liu-lab tex2jax_ignore" data-lab="15c" markdown="0">
<pre class="lab-source">import numpy as np
import matplotlib.pyplot as plt

npoints = 10 # @param
method = 'Numerov' # @param

# Atomic units. Ground state in a unit box at E = pi^2 / 2.
x = np.linspace(0, 1, npoints)
h = x[1] - x[0]
q = (np.pi * h)**2
if method == 'Numerov':
    c = 2 * (1 - 5*q/12) / (1 + q/12)
else:
    c = 2 - q

def propagate():
    left, right = np.zeros_like(x), np.zeros_like(x)
    left[1] = right[-2] = 0.01
    for j in range(1, npoints - 1):
        left[j+1] = c * left[j] - left[j-1]
        right[-j-2] = c * right[-j-1] - right[-j]
    return left, right

left, right = propagate()

# Integrate |psi|^2 by the trapezoidal rule.
def probability(psi):
    density = np.abs(psi)**2
    return h * np.sum((density[1:] + density[:-1]) / 2)

left /= np.sqrt(probability(left))
right /= np.sqrt(probability(right))

title = (r"$\int |\psi|^2\,dx$"
         f"   Left {probability(left):.5g}   Right {probability(right):.5g}")

fig, ax = plt.subplots(figsize=(7, 4), constrained_layout=True)
xx = np.linspace(0, 1, 401)
ax.plot(xx, np.sqrt(2)*np.sin(np.pi*xx), color="#007872", label="Exact")
marker = "o" if npoints &lt;= 35 else None
ax.plot(x, left, color="#113e74", marker=marker, label="From left")
ax.plot(x, right, "--", color="#bd4c1b", marker=marker, label="From right")
ax.set(xlim=(0, 1), xlabel="Position x (bohr)",
       ylabel=r"$\psi(x)$ (bohr$^{-1/2}$)", title=title)
ax.legend()
plt.show()</pre>
</div>

## Take home messages
* "Rome wasn't built in a day." Even for this simple example of Numerov solution to PIB, we identify problems and solve them one by one to get a good numerical solution.
* For grid-based numerical methods, the grid size matters!
* There is a trade-off between the accuracy and computational costs for choosing grid size.
