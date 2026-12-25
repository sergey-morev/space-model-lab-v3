// The part of the field guide about waves and telescopes, and where to read more. How each source was checked is in docs/SOURCES.md.
const arxiv = (id) => `https://arxiv.org/abs/${id}`;

export const SCIENCE = Object.freeze([
  ["Gravitational waves", [
    ["What they are", "Ripples of space itself, predicted by Einstein in 1916. Heavy bodies circling each other send them out, lose energy and slowly fall together. A passing wave stretches and squeezes everything by a tiny amount.", ["An introduction, 2025", arxiv("2512.22679")]],
    ["The first one caught", "On 14 September 2015 the tone rose from 35 to 250 hertz in 0.2 seconds. At its peak it changed lengths by one part in a thousand billion billion. Two black holes had merged more than a billion light-years away.", ["LIGO and Virgo, 2016", arxiv("1602.03837")]],
    ["Where the mass goes", "The merged hole is lighter than the two before it. The missing mass, up to about 5% for holes without spin, leaves as waves. No light is needed for that.", ["Barausse et al., 2012", arxiv("1206.3803")]],
    ["The clearest signal", "GW250114, caught in January 2025, came through about twice as clearly as the best one before it. It let physicists test Hawking's idea that the total area of horizons never shrinks.", ["American Physical Society, 2025", "https://www.aps.org/about/news/2025/09/clearest-signal-hawkings-area-theorem"]],
    ["Gold from neutron stars", "In August 2017 two neutron stars merged. Light and gravitational waves from one event were seen for the first time. The cloud they threw out, a few hundredths of a Sun, held heavy elements; gold alone may have weighed as much as 100 to 200 Earths.", ["Metzger, 2017", arxiv("1710.05931")]]
  ]],
  ["Light and life", [
    ["Habitable zone", "The belt around a star where a rocky planet with the right air could keep liquid water. Around the Sun, for a planet as heavy as Earth, it runs from about 0.95 to 1.7 times the distance of Earth. It says that water is possible, not that there is life.", ["Kopparapu et al., 2014", arxiv("1404.5292")]],
    ["How starlight warms a planet", "Twice as far means four times less light, but only 1.4 times lower temperature. Earth would be at about 255 K, or -18 °C, without its air. The air adds some 33 degrees.", ["Greenhouse effect, NASA", "https://science.nasa.gov/climate-change/faq/what-is-the-greenhouse-effect/"]],
    ["Small red stars", "Their zone lies very close in, so a year there lasts days or weeks. TRAPPIST-1 has three planets inside it.", ["Agol et al., 2021", arxiv("2010.01074")]],
    ["Neutron star or black hole?", "There is no sharp border. In detailed models stars below 15 Suns explode easily and leave neutron stars. Between 15 and 22 Suns small differences decide, from 22 to 25 few explode, and around 25 to 27 many do again. This page draws a simple line at 20 Suns.", ["Sukhbold et al., 2016", arxiv("1510.04643")]]
  ]],
  ["Moons", [
    ["How many there are", "More than 450 are known around the eight planets: 293 at Saturn, 115 at Jupiter, 29 at Uranus, 16 at Neptune. The number grows every year, because telescopes find ever smaller ones. About twenty are large enough to be round.", ["How many moons, NASA", "https://spaceplace.nasa.gov/how-many-moons/en/"]],
    ["Captured moons", "Small moons far from their planet often move backwards or on steep paths. They cannot have formed there. Most likely they circled the Sun and were caught when the Solar System was young.", ["Jewitt and Haghighipour, 2007", arxiv("astro-ph/0703059")]],
    ["Weighing a planet by its moons", "The period of a moon and its distance give the mass of its planet: Kepler's third law. This sandbox does it the other way round and gets the distances from periods and masses. Eight of them were compared with published ones and agree within 0.4%.", ["Uranian satellites, NASA", "https://nssdc.gsfc.nasa.gov/planetary/factsheet/uraniansatfact.html"]]
  ]],
  ["Asteroids and meteors", [
    ["Gaps in the belt", "Asteroids that would circle the Sun three times while Jupiter does it once are tugged at the same places again and again. Their orbits stretch until they leave. Daniel Kirkwood noticed such gaps in the 19th century.", ["Main belt, NASA JPL", "https://ssd.jpl.nasa.gov/diagrams/mb_hist.html"]],
    ["Trojans", "Two places on the orbit of a planet, 60 degrees ahead of it and behind it, hold small bodies for ages. Almost 10,000 are known near Jupiter, and two near Earth.", ["Second Earth Trojan, ESA", "https://www.esa.int/Safety_Security/Planetary_Defence/Newly_discovered_asteroid_just_second_of_its_kind"]],
    ["Hildas", "They go around three times while Jupiter does it twice. Each time they are far from the Sun, Jupiter is somewhere else, so together they draw a triangle that turns with Jupiter.", ["A study of the Hildas, 2024", arxiv("2412.07700")]],
    ["Stones with Beauty on", "Their shapes, sizes, turning and the haze around them are drawn, not computed, and they are far too large. Where each one is, and which side the Sun lights, comes from the map. The real belt is mostly empty space.", ["Dawn, questions and answers, NASA", "https://science.nasa.gov/mission/dawn/faq/"]],
    ["Why meteors come on the same dates", "A comet or an asteroid leaves grains along its whole orbit. The Earth crosses that orbit at the same place, so on the same days every year. The Geminids come in mid-December.", ["Geminids, NASA", "https://science.nasa.gov/solar-system/meteors-meteorites/geminids/"]],
    ["Asteroids get a tan", "Solar wind and tiny impacts darken and redden bare rock. Grains brought from Itokawa by Hayabusa show it. Estimates of the pace run from a thousand to a hundred million years.", ["Jin and Ishiguro, 2022", arxiv("2209.00747")]]
  ]],
  ["Comets", [
    ["Two tails", "Gas is swept straight away from the Sun by the solar wind. Dust is pushed more gently by sunlight, lags behind and curves. So a comet that flies away from the Sun travels tail first.", ["Comets, an overview, ESA", "https://www.esa.int/Science_Exploration/Space_Science/Rosetta/Comets_an_overview"]],
    ["Stars, planets and comets with Beauty on", "Surfaces, flames, clouds and the grains of the tails are drawn, not computed. Colors of stars are deeper than real ones; the Sun is nearly white. From the simulation come the side a planet is lit from, how active a comet is, and that its gas tail points away from the Sun while the dust falls behind.", ["Comets, an overview, ESA", "https://www.esa.int/Science_Exploration/Space_Science/Rosetta/Comets_an_overview"]],
    ["When a comet wakes up", "Water ice turns into gas well inside about 2.5 to 3 times the distance of Earth. Frozen carbon dioxide and carbon monoxide start much farther out, so some comets shine early.", ["Harrington Pinto et al., 2022", arxiv("2209.09985")]],
    ["67P/Churyumov-Gerasimenko", "The comet that Rosetta orbited and Philae landed on in November 2014. In February 1959 it passed Jupiter, which pulled the nearest point of its orbit from 2.7 to 1.3 times the distance of Earth.", ["Maquet, 2015", arxiv("1412.1983")]],
    ["3I/ATLAS", "The third visitor from another star, found in July 2025. It came at 58 km/s, too fast for the Sun to hold, and will never return. Its speed suggests an age of 3 to 11 billion years, so it may be older than the Sun.", ["Taylor and Seligman, 2025", arxiv("2507.08111")]],
    ["How big is 3I/ATLAS", "Hubble pictures suggest a nucleus about 1.3 km in radius. The same team gets a similar size, 1.5 km, from its tiny rocket-like push. Some earlier estimates from the push were several times smaller. All rest on assumptions.", ["Hubble, 2026", arxiv("2601.21569")]]
  ]],
  ["How bodies turn", [
    ["Fast and slow", "Jupiter turns once in 9.9 hours, Earth in 23.9, the Sun in about 25 days. Venus needs 243 days and turns backwards. With Beauty on, all bodies turn in this order, but compressed: ten times longer looks only 1.6 times slower. The fastest pulsars are drawn no faster than one turn in 1.1 seconds, because quick flashes can harm some people. All axes are drawn with nearly the same lean, though Uranus really lies on its side.", ["Planetary fact sheet, NASA", "https://nssdc.gsfc.nasa.gov/planetary/factsheet/"]],
    ["Where a time is an example", "Known bodies of the Solar System and three pulsars, one of them in the Crab Nebula, have their own measured time here. Others turn like one measured body of their kind, for example Luhman 16 B for brown dwarfs. Heavy stars turn at 80 km/s, the most common speed among 216 of them in the Tarantula Nebula. Single stars differ a lot.", ["Ramirez-Agudelo et al., 2013", arxiv("1309.2929")]],
    ["A giant that takes decades", "Betelgeuse needs about 36 years for one turn, or less if we see it at a slant.", ["Kervella et al., 2018", arxiv("1711.07983")]],
    ["A giant that breathes", "Betelgeuse has swollen to more than 700 times the size of the Sun. It grows and shrinks again in about 400 days, because its outer layers trap heat and let it go. That is why giants here breathe a little; by how much is drawn.", ["Joyce et al., 2020", arxiv("2006.09837")]],
    ["Clouds on a star that failed", "Luhman 16 B, a brown dwarf 6.5 light-years away, turns once in 4.9 hours. Astronomers made a map of it: bright and dark patches, probably clouds. The clouds drawn here are made up.", ["Crossfield et al., 2014", arxiv("1401.8145")]],
    ["What neutron stars look like here", "Hot spots on their surface are known: the telescope NICER found one round and one drawn out into an arc on a pulsar. The beams and the lines of the field are invisible in reality; here they are drawn, and the stars are far too large.", ["Riley et al., 2019", arxiv("1912.05702")]],
    ["A magnetar in a hurry", "Swift J1818.0-1607, found in March 2020, turns once in 1.36 seconds. How fast it slows down hints at an age of only 240 years. The magnetar drawn here takes 5 seconds, as an example.", ["Esposito et al., 2020", arxiv("2004.04083")]]
  ]],
  ["Nebulae", [
    ["Crab Nebula", "The wreck of a supernova seen in 1054. Traced back at today's speed, its threads meet in about 1105 and not in 1054, so something pushed them faster on the way: the wind of the pulsar.", ["Martin et al., 2025", arxiv("2502.19632")]],
    ["Waves around the Crab pulsar", "The wind of the pulsar runs into the gas around it. There bright arcs form, and about once a year telescopes see new ones peel off. With Beauty on, rings run outwards from the pulsar all the time: far too often and far too fast.", ["Schweizer et al., 2013", arxiv("1301.1321")]],
    ["Ring Nebula", "Gas that a dying star like the Sun let go of about 6,000 years ago. It moves at 20 to 30 km/s and glows in the ultraviolet light of the hot core.", ["Molecular envelope of the Ring, 2025", arxiv("2501.12223")]],
    ["Knots and arcs of the Ring", "The Webb telescope counted some 20,000 dense knots in the bright shell, spikes that point away from the star, and about ten faint arcs further out. The arcs may come from a small companion star. With Beauty on there are far fewer knots and only two arcs.", ["Wesson et al., 2023", arxiv("2308.09027")]],
    ["Orion Nebula", "The wind of one heavy star has blown a bubble about 13 light-years wide into the cloud. It moves 2,600 Suns of gas at 13 km/s and keeps new stars from forming there.", ["Pabst et al., 2019", arxiv("1901.04221")]],
    ["The bar of Orion", "The bright stripe across the nebula is a wall of the cloud that we see from its edge, lit by the heavy stars. The Webb telescope shows ridges, waves and knots in it.", ["Habart et al., 2023", arxiv("2308.16732")]],
    ["Planets being born", "Hubble has found more than 200 discs of gas and dust around young stars in the Orion Nebula. Planets may form in them, if the light of the heavy stars does not boil the discs away first.", ["Ricci et al., 2008", arxiv("0808.3336")]],
    ["Pillars of Creation", "Towers of cold gas in the Eagle Nebula, 6,500 light-years away. Stars form inside, while the light of others boils the gas away. The same team first found that they lose 70 Suns of gas in a million years, and later 20. Out of about 200 Suns, that leaves roughly 3 or 10 million years.", ["McLeod et al., 2016", arxiv("1608.00005")]],
    ["Tarantula Nebula", "The largest birthplace of stars in our group of galaxies lies in the Large Magellanic Cloud. The cluster in its middle is only about 1.5 million years old and holds nine stars of more than 100 Suns.", ["Crowther et al., 2016", arxiv("1603.04994")]],
    ["How long the gas glows", "Gas thrown off by a star like the Sun can be seen for about 21,000 years. The Veil Nebula, the wreck of a supernova, is still bright after some 8,000. In this sandbox both kinds fade within 21,000 years, and are drawn far too small. Threads and swirls with Beauty on are invented.", ["Jacob et al., 2013", arxiv("1307.6189")]],
    ["Two ways to go", "A supernova throws gas out at thousands of kilometers per second. A star like the Sun lets it go at tens. Both return new elements to space, for the next stars and planets.", ["Hubble revisits the Crab, NASA", "https://science.nasa.gov/missions/hubble/nasas-hubble-revisits-crab-nebula-to-track-25-years-of-expansion/"]]
  ]],
  ["Giants", [
    ["The heaviest", "The black hole of the quasar TON 618 was first put at 66 billion Suns; a newer estimate gives about 40 billion. Theory suggests that growing by swallowing gas gets very hard near 50 billion, so the slider ends there.", ["List of most massive black holes, Wikipedia", "https://en.wikipedia.org/wiki/List_of_most_massive_black_holes"]],
    ["The missing middle", "Holes between a hundred and a hundred thousand Suns are hard to find. In 2024 fast stars in the cluster Omega Centauri pointed to one of at least 8,200 Suns.", ["Häberle et al., 2024", arxiv("2405.06015")]],
    ["How long a quasar shines", "Probably 10 to 100 million years in all. At full speed a black hole grows about 2.7 times every 45 million years, so the first giants had to start early or grow very fast.", ["Hopkins and Hernquist, 2008", arxiv("0809.3789")]]
  ]],
  ["Close to a black hole", [
    ["Torn apart", "A star that comes too close is stretched into a stream, because the near side is pulled harder than the far side. Part of the gas escapes, the rest forms a hot, bright disc.", ["NASA, 2019", "https://svs.gsfc.nasa.gov/13237/"]],
    ["The disc", "Falling gas cannot drop straight in: it circles, rubs against itself and heats up until it shines in X-rays. Neutron stars grow such discs too.", ["NASA", "https://www.nasa.gov/universe/nasa-gets-unusually-close-glimpse-of-black-hole-snacking-on-star/"]],
    ["The shadow", "A black hole that does not spin looks 2.6 times wider than its horizon, because light that passes closer than that is caught. The first picture of such a shadow, in the galaxy M87, was published in 2019.", ["Event Horizon Telescope, 2019", arxiv("1906.11238")]],
    ["The disc with Beauty on", "It is drawn, not computed. The far side of the disc seems to stand over the hole, because its light is bent on the way to us. Where it is seen follows a simple approximation, good from two horizon radii outward. A hole that gets hardly any gas keeps a faint disc here, only so that you can find it.", ["Beloborodov, 2002", arxiv("astro-ph/0201117")]],
    ["The center of our Galaxy", "The star S2 circles something dark of 4.3 million Suns in 16 years. In 2018 it came within 120 Earth-Sun distances, at almost 3% of the speed of light.", ["ESO", "https://eso.org/public/blog/centre-of-the-milky-way-3/"]],
    ["A crowd around the giant", "Orbits of about 40 stars have been measured there. Their directions look random, and long narrow orbits are common.", ["Gillessen et al., 2017", arxiv("1611.09144")]],
    ["Too young to be there", "Many of these stars have 8 to 14 Suns and live only for millions of years. S2 is about 7 million years old. How such young stars came so close to a giant black hole is still debated.", ["Habibi et al., 2017", arxiv("1708.06353")]],
    ["Old stars crowd inwards", "Faint old stars get denser toward the hole, about as distance to the power of minus 1.4. The brighter giants do not follow.", ["Gallego-Cano et al., 2018", arxiv("1701.03816")]]
  ]],
  ["Orbits that turn", [
    ["Mercury's missing 43", "Under Newton's law the orbit of a lone planet is an ellipse that stays where it is. Other planets turn it slowly: Mercury's by 532 arcseconds per century. Astronomers saw 575. Einstein's theory of 1915 explained the rest without any new number put in.", ["Park et al., 2017", "https://dspace.mit.edu/bitstream/handle/1721.1/109312/Park-2017-Precession%20of%20Mercury%27s%20Perihelion%20f.pdf?sequence=1"]],
    ["Stronger gravity, faster turn", "The turn grows with the mass in the middle and falls with the size of the orbit. For S2 near the black hole of our Galaxy it is 12 arcminutes each time around. For a pair of neutron stars found in 1974 it is 4.2 degrees per year.", ["GRAVITY Collaboration, 2020", arxiv("2004.07187")]],
    ["The first correction", "The full theory can be solved exactly for one round hole and almost nothing else. For many bodies it is worked out step by step in powers of speed over the speed of light. The first step was written down by Einstein, Infeld and Hoffmann in 1938, and planet positions are still computed with it. It is the third kind of gravity in the toolbar.", ["Will, 2018", arxiv("1802.05304")]]
  ]],
  ["Bent light", [
    ["Light bends too", "A mass bends light that passes by. At the edge of the Sun it is only 1.75 arcseconds, twice what Newton's gravity would give. The eclipse of 1919 let Dyson and Eddington measure it, and made Einstein famous.", ["The 1919 light deflection, a review", arxiv("1912.05587")]],
    ["Rings and arcs", "If something bright lies exactly behind a mass, its light arrives from all sides and forms a ring. The Euclid telescope found one around the galaxy NGC 6505, 590 million light-years away. The light in it comes from a galaxy 4.42 billion light-years away.", ["Euclid, ESA, 2025", "https://www.esa.int/Science_Exploration/Space_Science/Euclid/Euclid_discovers_a_stunning_Einstein_ring"]],
    ["A black hole all alone", "Most known black holes betray themselves by a neighbour or by hot gas. One of about 7 Suns was found only because it passed in front of a star in 2011: the star flared up for months and its place on the sky shifted.", ["Sahu et al., 2025", arxiv("2503.07820")]]
  ]],
  ["Galaxies", [
    ["Bridges and tails", "Two galaxies that pass each other raise tides. The near side of a disc is drawn into a bridge, the far side is flung into a long tail. The brothers Toomre showed it in 1972 with a few hundred weightless points, the method used here.", ["Toomre and Toomre, 1972", "https://ui.adsabs.harvard.edu/abs/1972ApJ...178..623T/abstract"]],
    ["The direction matters", "Tails grow long when a disc turns the same way as the other galaxy passes. If it turns against the flyby, the pulls cancel and little happens.", ["Simulating tidal interactions, a student project, 2018", arxiv("1812.00779")]],
    ["Our meeting with Andromeda", "It is no longer certain. With data from Hubble and Gaia the chance of a merger within 10 billion years is about one half. The Large Magellanic Cloud makes it less likely, the Triangulum galaxy more likely.", ["Hubble and Gaia, ESA, 2025", "https://www.esa.int/Science_Exploration/Space_Science/Hubble_and_Gaia_revisit_fate_of_our_galaxy"]],
    ["Stars do not collide", "The Sun is ten million times smaller than the distance to the next star. Two galaxies pass through each other and their stars miss. Gas clouds do collide, and new stars are born there. Slow meetings can turn two spirals into one elliptical galaxy.", ["Galaxy mergers, OpenStax Astronomy", "https://openstax.org/books/astronomy/pages/28-2-galaxy-mergers-and-active-galactic-nuclei"]],
    ["Rings", "In the Cartwheel galaxy a smaller one went straight through the middle, some 400 million years ago. A ring of new stars still spreads like a wave in a pond. The tab Cartwheel shows it from above.", ["Webb and the Cartwheel, NASA, 2022", "https://science.nasa.gov/missions/webb/webb-captures-stellar-gymnastics-in-the-cartwheel-galaxy/"]]
  ]],
  ["Clusters of galaxies", [
    ["The largest things held together", "Hundreds to thousands of galaxies in one cloud of dark matter. About 85% of the mass is dark matter, 12% hot gas and only 3% stars.", ["Chandra X-ray Center", "https://chandra.si.edu/blog/node/82"]],
    ["How dark matter was noticed", "In 1933 Fritz Zwicky used the measured speeds of galaxies in the Coma cluster. They were far too fast for the mass that could be seen. Today the measured spread is 1,000 to 1,100 km/s.", ["A history of dark matter, 2016", arxiv("1605.04909")]],
    ["The Bullet Cluster", "Two clusters went through each other. The hot gas stayed behind, the mass went on with the galaxies. The shock in the gas runs at 4,500 km/s, but the small cluster itself moves at about 2,600.", ["Springel and Farrar, 2007", arxiv("astro-ph/0703232")]],
    ["Our neighbour in Virgo", "The Virgo cluster, about 54 million light-years away, is the nearest one. It has more than 2,000 galaxies, with M87 in the middle.", ["Suzaku and the Virgo cluster, NASA", "https://svs.gsfc.nasa.gov/12028"]]
  ]],
  ["Telescopes and detectors", [
    ["LISA", "Three spacecraft, 2.5 million km apart, that will feel slow gravitational waves from space. Planned for launch in 2035.", ["ESA", "https://www.esa.int/Science_Exploration/Space_Science/LISA_factsheet"]],
    ["Chandra", "NASA's X-ray telescope, in orbit since 1999. X-rays come from very hot places: exploded stars and gas about to fall into black holes. Air blocks them, so the telescope has to be in space.", ["Chandra X-ray Center", "https://chandra.harvard.edu/"]],
    ["Webb", "The largest infrared telescope in space, launched in December 2021. It works 1.5 million km from Earth and sees through dust, into places where stars are born.", ["NASA", "https://science.nasa.gov/webb"]],
    ["Gaia", "ESA's star mapper. Tiny wobbles in the positions of stars gave away quiet black holes such as Gaia BH1.", ["El-Badry et al., 2022", arxiv("2209.06833")]],
    ["Kepler and TESS", "NASA telescopes that watch stars for small dips in brightness, made by planets or other stars passing in front. Kepler found Kepler-16 b, TESS the triple star in Stars.", ["NASA, 2024", "https://svs.gsfc.nasa.gov/14677"]]
  ]]
]);

// Further reading for objects, keyed like the facts.
export const SOURCES = Object.freeze({
  brown: ["Auddy et al., 2016", arxiv("1607.04338")],
  "blue-supergiant": ["Renzo et al., 2017", arxiv("1703.09705")],
  supernova: ["Crab Nebula by Webb, ESA", "https://www.esa.int/Science_Exploration/Space_Science/Webb/Webb_sees_Crab_Nebula_in_new_light"],
  neutron: ["Yakovlev et al., 2007", arxiv("0710.2047")],
  magnetar: ["A review, PNAS", "https://pmc.ncbi.nlm.nih.gov/articles/PMC33576"],
  quasar: ["Hopkins and Hernquist, 2008", arxiv("0809.3789")],
  "black-hole": ["LIGO and Virgo, 2016", arxiv("1602.03837")]
});
