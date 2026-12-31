// Famous stars, from small to large, as papers describe them today: mass, size and surface temperature, in Suns and kelvin.
// How sure each value is, its story says. life is our choice: where on the age slider our own model comes near this star.
// born: mass at birth, where no mass of today is published. turn: hours for one turn, where published.
// between: the published range of its mass, of which we use the middle.
// rough: its size is uncertain by more than a twentieth, so its width is told in two digits. unsure: what this width hangs on.
// UY Scuti: 1,708 Suns at 2,900 parsecs (2013) become 950 to 1,030 at the 1,620 to 1,749 parsecs of Gaia DR4; 990 is the middle (D-v3-148).
const paper = (title, id) => [title, `https://arxiv.org/abs/${id}`];
const benchmark = paper("Its temperature, Heiter et al., 2015", "1506.06095");

export const STARS = Object.freeze({
  "proxima-centauri": {
    name: "Proxima Centauri", kind: "star", label: "Red dwarf", suns: 0.1221, radius: 0.162, kelvin: 2833, life: 0.25, source: [...paper("Anugu et al., 2026", "2610.33373"), ...paper("An older size, Demory et al., 2009", "0906.0602")],
    fact: "The nearest star after the Sun, 4.25 light-years away, and still far too faint for the naked eye. It is only about 1.6 times as wide as Jupiter, but 128 times as heavy. The newest measurement gives 0.162 times the size of the Sun; an older one gave 0.141, so this is not settled."
  },
  "alpha-centauri-b": {
    name: "Alpha Centauri B", kind: "star", label: "Orange dwarf", suns: 0.9092, radius: 0.8591, kelvin: 5231, life: 0.36, source: [...paper("Akeson et al., 2021", "2104.10086"), ...benchmark],
    fact: "The smaller one of the pair Alpha Centauri, about 4.3 light-years away. It circles star A, and both together tell their masses very well. A little lighter, smaller and cooler than the Sun."
  },
  "alpha-centauri-a": {
    name: "Alpha Centauri A", kind: "star", label: "Sun-like star", suns: 1.0788, radius: 1.2175, kelvin: 5792, life: 0.518, source: [...paper("Akeson et al., 2021", "2104.10086"), ...benchmark],
    fact: "The nearest star that is much like the Sun, about 4.3 light-years away: 8 percent heavier, 22 percent wider and almost equally hot. Its mass and size are known to better than one percent."
  },
  "sirius-a": {
    name: "Sirius A", kind: "star", label: "A-type star", suns: 2.063, radius: 1.7144, kelvin: 9845, life: 0.3, source: paper("Bond et al., 2017", "1703.10625"),
    fact: "The brightest star of the night sky, 8.6 light-years away. A white dwarf circles it once in 50 years, and that orbit tells its mass to about one percent."
  },
  vega: {
    name: "Vega", kind: "star", label: "A-type star", suns: 2.15, radius: 2.726, kelvin: 9660, life: 0.52, turn: 24 * 0.71, source: paper("Monnier et al., 2012", "1211.6055"),
    fact: "25 light-years away. It turns once in 17 hours, so fast that it bulges: 2.73 times the size of the Sun at its equator, but 2.42 at the poles, which are hotter. We look at one of its poles. Here it is drawn as a ball as wide as its equator, with the temperature that we see from here."
  },
  arcturus: {
    name: "Arcturus", kind: "star", label: "Red giant", suns: 1.08, radius: 25.4, kelvin: 4286, life: 0.735, source: paper("Ramírez and Allende Prieto, 2011", "1109.4425"),
    fact: "A red giant 37 light-years away, hardly heavier than the Sun but 25 times as wide. Its size is known to about one percent; its mass comes from comparing it with models of stars."
  },
  aldebaran: {
    name: "Aldebaran", kind: "star", label: "Red giant", suns: 1.16, radius: 44.2, kelvin: 3927, life: 0.758,
    source: [...paper("Its size, Richichi and Roccatagliata, 2005", "astro-ph/0502181"), ...benchmark, ...paper("Its mass, Farr et al., 2018", "1802.09812")],
    fact: "The red eye of the Bull, 65 light-years away. The Moon sometimes passes in front of it, which helped to measure its size: 44 times that of the Sun, give or take one. Its surface trembles, and this trembling gives its mass."
  },
  polaris: {
    name: "Polaris", kind: "star", label: "Yellow supergiant", suns: 5.13, radius: 46.27, kelvin: 6017, life: 0.727,
    source: [...paper("Evans et al., 2024", "2407.09641"), ...paper("Its temperature, Usenko et al., 2016", "1610.03813")],
    fact: "The North Star, about 450 light-years away. It is a Cepheid: it swells and shrinks again every four days. A small star circles it, and that gives its mass, 5.1 Suns. The average size is used here."
  },
  rigel: {
    name: "Rigel", kind: "star", label: "Blue supergiant", suns: 23, radius: 78.9, rough: true, kelvin: 12100, life: 0.72, source: [...paper("Moravveji et al., 2012", "1201.0843"), ...paper("Another study, Baines et al., 2017", "1712.08109")],
    fact: "The blue foot of Orion, about 860 light-years away, give or take 80. Its mass comes from models of stars, not from an orbit. Another study finds it a little smaller, 74 times the size of the Sun instead of 79, and cooler, 10,600 K."
  },
  deneb: {
    name: "Deneb", kind: "star", label: "White supergiant", suns: 19, radius: 203, rough: true, kelvin: 8525, life: 0.763, source: paper("Schiller and Przybilla, 2007", "0712.0040"),
    fact: "One of the farthest stars that look bright to the naked eye, about 2,600 light-years away. In the Sun's place it would almost reach the orbit of the Earth. The size hangs on that distance, which is uncertain, and the mass may be off by a fifth."
  },
  antares: {
    name: "Antares", kind: "star", label: "Red supergiant", suns: 12.7, between: "11 to 14.3", radius: 680, rough: true, kelvin: 3660, life: 0.841, source: paper("Ohnaka et al., 2013", "1304.4800"),
    fact: "The red heart of the Scorpion, about 550 light-years away. In the Sun's place it would swallow Mars. Its distance is uncertain by a sixth, and so is its size. The mass comes from models: born with about 15 Suns, 11 to 14.3 are left. The middle is used here."
  },
  betelgeuse: {
    name: "Betelgeuse", kind: "star", label: "Red supergiant", suns: 17.75, between: "16.5 to 19", radius: 764, rough: true, kelvin: 3600, life: 0.846, turn: 36 * 8766,
    source: [...paper("Joyce et al., 2020", "2006.09837"), ...paper("Its turn, Kervella et al., 2018", "1711.07983")],
    fact: "The red shoulder of Orion, about 550 light-years away. It swells and shrinks, and a model of this breathing gives its size, 702 to 880 times that of the Sun, and its mass, 16.5 to 19 Suns. The middle of the mass is used here. One day it will explode, but nobody knows when."
  },
  "uy-scuti": {
    name: "UY Scuti", kind: "star", label: "Red supergiant", born: 20, radius: 990, rough: true, unsure: "by our calculation from its newest distance", kelvin: 3365, life: 0.849,
    source: [...paper("Its angle and temperature, Arroyo-Torres et al., 2013", "1305.6179"), ...paper("The distances of Gaia, December 2026", "2612.06191")],
    fact: "Many lists still call it the largest star, with 1,708 Suns. That was its size in 2013, for a distance of 9,500 light-years. In December 2026 the space telescope Gaia found it much nearer, at about 5,300 to 5,700 light-years. The same angle on the sky then makes about 1,000 Suns. This is our calculation from two measurements, and nobody can be sure yet: giants boil, and that makes their distances hard to measure. Nobody has weighed it. The mass is our estimate from its brightness."
  },
  "vy-canis-majoris": {
    name: "VY Canis Majoris", kind: "star", label: "Red supergiant", suns: 17, radius: 1420, rough: true, kelvin: 3490, life: 0.849, source: paper("Wittkowski et al., 2012", "1203.5194"),
    fact: "One of the largest stars we know, about 3,800 light-years away. In the Sun's place it would reach beyond the orbit of Jupiter. Its distance was measured directly, so the size is trusted to about 8 percent. The mass comes from models and is very uncertain: 17 Suns, give or take 8."
  }
});
