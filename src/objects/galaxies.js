// Known galaxies and a few general types. Only the visible part counts here: "suns" is the mass that holds the stars
// of the disc on their orbits. With dark matter around it a whole galaxy weighs several times more.
// Radii are in light-years, ages are those of most of the stars. spin -1: turns clockwise on the map.
const guess = "Its mass here is our guess, because we found no published one.";

export const GALAXIES = Object.freeze({
  spiral: {
    name: "Spiral galaxy", source: ["Types of galaxies, NASA", "https://science.nasa.gov/universe/galaxies/types/"], suns: 1.5e11, lightYears: 50000, years: 6e9,
    fact: "A flat, turning disc of stars, gas and dust. The arms are places where stars and gas crowd together, like cars in a traffic jam. New blue stars light them up."
  },
  "spiral-back": {
    name: "Spiral, turning back", source: ["Simulating tidal interactions, 2018", "https://arxiv.org/abs/1812.00779"], suns: 1.5e11, lightYears: 50000, years: 6e9, spin: -1,
    fact: "The same spiral, turning the other way on the map. Passing galaxies pull long tails out of discs that turn along with the flyby, and hardly touch those that turn against it."
  },
  elliptical: {
    name: "Elliptical galaxy", source: ["Types of galaxies, NASA", "https://science.nasa.gov/universe/galaxies/types/"], suns: 3e11, lightYears: 60000, years: 1.2e10, round: true,
    fact: "A round swarm of mostly old, yellow stars that move in all directions, with little gas left for new ones. Many formed when spirals merged."
  },
  "milky-way": {
    name: "Milky Way", suns: 1.7e11, lightYears: 50000, years: 5e9, source: ["Speeds of its stars, Eilers et al., 2019", "https://arxiv.org/abs/1810.09466", "Our Galaxy, OpenStax Astronomy", "https://openstax.org/books/astronomy/pages/25-1-the-architecture-of-the-galaxy"],
    fact: "Our home: a spiral with a bar, about 100,000 light-years across, with 200 to 400 billion stars. The Sun is a little more than halfway out and needs more than 200 million years for one turn."
  },
  andromeda: {
    name: "Andromeda", suns: 4e11, lightYears: 76000, years: 1e10, source: ["Rotation of Andromeda, 2009", "https://arxiv.org/abs/0909.3846", "Messier 31, NASA", "https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-31/", "Its approach, 2026", "https://arxiv.org/abs/2601.08419"],
    fact: "The nearest large spiral, 2.5 million light-years away, and the farthest thing most people can see without a telescope. It comes closer at about 110 km/s."
  },
  triangulum: {
    name: "Triangulum", suns: 3e10, lightYears: 30000, years: 3e9, source: ["Messier 33, NASA", "https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-33", "Triangulum Galaxy, Wikipedia", "https://en.wikipedia.org/wiki/Triangulum_Galaxy"],
    fact: "The third largest galaxy of our Local Group, about half as wide as the Milky Way. It has no large bulge and makes many new stars. It may be circling Andromeda."
  },
  magellanic: {
    name: "Large Magellanic Cloud", suns: 1e10, lightYears: 16000, years: 2.5e9, source: ["Large Magellanic Cloud, Wikipedia", "https://en.wikipedia.org/wiki/Large_Magellanic_Cloud"],
    fact: "A small neighbour of ours, 160,000 light-years away, easy to see from the southern half of the Earth. The supernova of 1987 exploded there."
  },
  whirlpool: {
    name: "Whirlpool", suns: 1.2e11, lightYears: 38000, years: 4e9, source: ["Whirlpool Galaxy, Wikipedia", "https://en.wikipedia.org/wiki/Whirlpool_Galaxy", "Messier 51, NASA", "https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-51/"],
    fact: `Messier 51, the first galaxy in which spiral arms were seen, in 1845. A smaller galaxy passed it some 500 million years ago, and its pull is thought to have made the arms so clear. ${guess}`
  },
  sombrero: {
    name: "Sombrero", suns: 8e11, lightYears: 47000, years: 1.1e10, source: ["Sombrero Galaxy, Wikipedia", "https://en.wikipedia.org/wiki/Sombrero_Galaxy", "Messier 104, NASA", "https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-104/"],
    fact: "Messier 104. We see it almost edge-on: a huge bright bulge with a dark band of dust, like a hat. It weighs about 800 billion Suns."
  },
  m87: {
    name: "M87", suns: 2e12, lightYears: 66000, years: 1.25e10, round: true,
    source: ["Messier 87, NASA", "https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-87", "Its jet, NASA", "https://science.nasa.gov/asset/hubble/galaxy-m87-jet-annotated/", "Knots of the jet, Meyer et al., 2013", "https://arxiv.org/abs/1308.4633"],
    fact: `A giant elliptical galaxy with several trillion stars, 54 million light-years away. The black hole in its center was the first one ever photographed. A jet of hot gas comes from there, 5,000 light-years long in visible light. Add M87 to a map where galaxies move, such as Your own under Galaxies, and zoom in: there the jet is as long as we see it, with its bright knots in their places. ${guess}`
  }
});
