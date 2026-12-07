/** The Fermi paradox: a short article that uses every markdown element. */
export const FERMI_PARADOX_MDX = `---
title: The Fermi Paradox
# Slides skip everything between these lines. Keep notes to yourself here.
# Size an image by adding |400 (pixels) or |60% to its alt text: ![Dish|60%](url)
---

# The Fermi Paradox

The **Fermi paradox** is the gap between high estimates for how many alien civilisations should exist and the lack of any evidence that they do. It is also called the *Fermi–Hart paradox*.

![The Milky Way over the Atacama Desert at night|80%](https://images.unsplash.com/photo-1530508777238-14544088c3ed?w=1200&q=80&auto=format&fit=crop "The Milky Way over the Atacama Desert, Chile. Photo: Raphael Nogueira, Unsplash.")

## History

In 1950, Enrico Fermi was walking to lunch at Los Alamos with Emil Konopinski, Edward Teller and Herbert York. During the meal he asked:

> Where is everybody?

In 1975, Michael Hart turned the question into a formal argument: if anyone had been able to travel between stars, they would have reached Earth long ago.[^1]

[^1]: Hart, "An Explanation for the Absence of Extraterrestrials on Earth", 1975.

## Drake equation

In 1961, Frank Drake wrote an equation to estimate $$N$$, the number of civilisations in the Milky Way we could detect:

$$
N = R_{*} \\cdot f_{p} \\cdot n_{e} \\cdot f_{l} \\cdot f_{i} \\cdot f_{c} \\cdot L
$$

<dl>
  <dt>R<sub>*</sub>, f<sub>p</sub>, n<sub>e</sub></dt>
  <dd>Star formation, planets and habitable planets. These have been measured.</dd>
  <dt>f<sub>l</sub>, f<sub>i</sub>, f<sub>c</sub>, L</dt>
  <dd>Life, intelligence, signals and how long they last. These are guesses.</dd>
</dl>

## Estimates

Because most factors are guesses, estimates of N range widely:

| Factor                            | Pessimistic |    Optimistic |
| :-------------------------------- | ----------: | ------------: |
| Planets that develop life         |         10% |          100% |
| Life that becomes intelligent     |          1% |           10% |
| Intelligent life that signals     |         10% |           20% |
| Years spent signalling            |      10,000 |     1,000,000 |
| Civilisations we could detect     |         0.4 |         8,000 |

Both columns assume 2 new stars a year and 0.2 habitable planets per star. On the pessimistic numbers, <mark>the Milky Way may hold no one but us</mark>.

## Travel time

Hart's argument rests on the age of the galaxy. A civilisation spreading at 1% of the speed of light could cross it many times:

\`\`\`python
galaxy_width = 100_000   # light-years
galaxy_age = 13e9        # years
speed = 0.01             # fraction of light speed

crossing_time = galaxy_width / speed   # 10 million years
print(galaxy_age / crossing_time)      # 1300.0
\`\`\`

Each crossing takes about 10<sup>7</sup> years. Even at \`speed = 0.001\`, there has been time for 130 crossings.

## Searches

- [x] Listen for radio signals (Project Ozma, the first <abbr title="Search for Extraterrestrial Intelligence">SETI</abbr> search, 1960)
- [x] Count planets around other stars (Kepler, 2009–2018)
- [ ] Detect a signal that can be confirmed
- [ ] Find an alien artefact

The closest result is the 1977 Wow! signal, a 72-second burst recorded by Ohio State's Big Ear telescope. It has never been detected again.

## Proposed explanations

##### They are not there

- Rare Earth: complex life almost never arises
- Great Filter: some step on the way to spacefaring life is nearly impossible
  - If it is behind us, we are rare
  - If it is ahead of us, we have not reached it yet

##### They are there, but we cannot tell

1. We are listening on the wrong frequencies or at the wrong time
2. They avoid contact on purpose (the zoo hypothesis)
3. Staying silent is safer than being found (the dark forest)

## Current status

The paradox is unresolved. ~~Decades of searching have ruled out other civilisations.~~ Decades of searching have ruled out a crowded, noisy galaxy, but most of the sky and radio spectrum has not been searched closely.

<details>
<summary>Why does it matter?</summary>

If the Great Filter is ahead of us, most civilisations stop at our stage or later. If the galaxy is quiet on purpose, the others have a reason to hide.

</details>

---

Further reading: [Fermi paradox](https://en.wikipedia.org/wiki/Fermi_paradox) and [Drake equation](https://en.wikipedia.org/wiki/Drake_equation) on Wikipedia.
`;
