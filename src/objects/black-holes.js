// Famous black holes, from light to heavy. Masses are measured values in Suns; how sure each one is, its story says.
// Ages of black holes are not measured. years only sets how bright the disc is drawn: quiet ones are old here, quasars at their brightest.
const paper = (title, id) => [title, `https://arxiv.org/abs/${id}`];

export const BLACK_HOLES = Object.freeze({
  "gaia-bh1": {
    name: "Gaia BH1", kind: "black-hole", suns: 9.27, years: 1e10, source: [...paper("Its discovery, El-Badry et al., 2022", "2209.06833"), ...paper("Gaia BH1, Nagarajan et al., 2024", "2312.05313")],
    fact: "The nearest black hole we know, about 1,600 light-years away in the Milky Way. It takes in next to nothing and stays dark. The orbit of a star like the Sun, once in 185 days, gave it away and tells its mass very well: 9.3 Suns, or 9.6 in the first study."
  },
  "cygnus-x1": {
    name: "Cygnus X-1", kind: "black-hole", suns: 21.2, years: 1e6, source: paper("Miller-Jones et al., 2021", "2102.09091"),
    fact: "It pulls gas from a huge blue star beside it, and the hot gas shines in X-rays. It lies in the Milky Way, about 7,200 light-years away. The orbit of the star and its distance give 21.2 Suns, give or take 2.2."
  },
  "gaia-bh3": {
    name: "Gaia BH3", kind: "black-hole", suns: 32.7, years: 1e10, source: paper("Gaia Collaboration, 2024", "2404.10486"),
    fact: "A dark hole in the Milky Way, about 1,900 light-years away, heavier than any other known there that was born from a star. An old star poor in metals circles it once in 11.6 years. The orbit gives 32.7 Suns, give or take 0.8."
  },
  "omega-centauri": {
    name: "Omega Centauri candidate", kind: "black-hole", suns: 8200, years: 1e10, source: [...paper("Häberle et al., 2024", "2405.06015"), ...paper("The case against, Bañares-Hernández et al., 2024", "2408.00939")],
    fact: "Nobody knows whether this one exists. Seven stars in the middle of the star cluster Omega Centauri, about 17,700 light-years away, are too fast to stay without a black hole of at least 8,200 Suns. Another study, with pulsars, prefers a swarm of small dark bodies and allows a single hole 6,000 Suns at most. Here it has 8,200."
  },
  "sagittarius-a": {
    name: "Sagittarius A*", kind: "supermassive", suns: 4.3e6, years: 1e10, source: paper("GRAVITY Collaboration, 2022", "2112.07478"),
    fact: "The black hole in the middle of our Galaxy, about 27,000 light-years away, quiet today. The orbits of single stars around it give its mass very well: 4.30 million Suns, to about a quarter of a percent."
  },
  "andromeda-hole": {
    name: "Black hole of Andromeda", kind: "supermassive", suns: 1.4e8, years: 1e10, source: [...paper("Bender et al., 2005", "astro-ph/0509839"), ...paper("Another method, Menezes et al., 2013", "1212.5640"), "Messier 31, NASA", "https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-31/"],
    fact: "It sits in the middle of the Andromeda galaxy, 2.5 million light-years away, inside a small disc of blue stars. How fast they circle gives 140 million Suns. Glowing gas around it gives only about 50 million, so the methods do not agree yet."
  },
  "3c-273": {
    name: "3C 273", kind: "quasar", suns: 2.6e8, years: 1e8, source: paper("GRAVITY Collaboration, 2018", "1811.11195"),
    fact: "A quasar with a jet. Its light has been on the way for about 2 billion years. Telescopes joined together saw gas circling the hole, one side coming and the other going. That gives 260 million Suns, give or take 110 million."
  },
  "m87-hole": {
    name: "M87*", kind: "supermassive", suns: 6.5e9, years: 1e9,
    source: [...paper("Event Horizon Telescope, 2019", "1906.11238"), ...paper("Its mass, Event Horizon Telescope, 2019", "1906.11243"), ...paper("From the motion of stars, Liepold et al., 2026", "2611.05486"), "Its jet, NASA", "https://science.nasa.gov/asset/hubble/galaxy-m87-jet-annotated/"],
    fact: "The first black hole of which there is a picture, in the galaxy M87, about 55 million light-years away. The size of the bright ring gives 6.5 billion Suns, give or take 0.7. The motion of stars, measured again in 2026, gives 5.4 billion. A jet shoots out of its middle, 5,000 light-years long in visible light. That is more than a million times the width of the hole, so beside the hole it is only a drawing, and it pushes nothing."
  },
  "holm-15a": {
    name: "Holm 15A", kind: "supermassive", suns: 4e10, years: 1e10, source: paper("Mehrgan et al., 2019", "1907.10608"),
    fact: "The black hole of a giant galaxy in the cluster Abell 85, whose light left it about 0.8 billion years ago. The motion of stars gives 40 billion Suns, give or take 8. In 2019 no heavier one had been weighed this way in our part of the universe."
  },
  "ton-618": {
    name: "TON 618", kind: "quasar", suns: 4.07e10, years: 1e8, source: [...paper("The newer mass, Ge et al., 2019", "1903.08830"), ...paper("The older mass, Shemmer et al., 2004", "astro-ph/0406559")],
    fact: "A quasar whose light left it about 10.8 billion years ago. Its mass is only an estimate, from how fast its gas moves: about 41 billion Suns. An older study with the same method says 66 billion. The jets drawn here are only how this sandbox shows a quasar."
  }
});
