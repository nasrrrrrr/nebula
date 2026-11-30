'use strict';

/*
 * Bundled demo catalog. All titles, people and synopses here are fictional
 * and written for this app, so the catalog ships offline with no licensing
 * or network requirements. Drop in your own API later if you want more.
 */

window.CATALOG = [
  {
    id: 'nightfall-kestrel-bay',
    title: 'Nightfall Over Kestrel Bay',
    backdrop: '../../assets/kestrel-bay.jpg',
    type: 'movie',
    year: 2024,
    rating: 7.9,
    runtime: 118,
    genres: ['Mystery', 'Thriller'],
    accent: '#ff8f5a',
    tagline: 'Every lighthouse keeps a secret.',
    synopsis:
      'When a lighthouse keeper vanishes the night a storm cuts Kestrel Bay off from the mainland, the only witness is a ferryman who insists he never left his dock. As the tide recedes, the town discovers the harbour has been hiding more than wreckage.',
    cast: ['Maren Oyelowo', 'Tobias Renn', 'Ines Valcourt']
  },
  {
    id: 'the-long-static',
    title: 'The Long Static',
    type: 'series',
    year: 2023,
    rating: 8.4,
    seasons: 3,
    episodes: 26,
    genres: ['Sci-Fi', 'Drama'],
    accent: '#5ce1e6',
    tagline: 'The signal never stops. Neither does the silence.',
    synopsis:
      'A radio astronomer in a decommissioned Arctic station starts receiving a broadcast that predicts her colleagues\u2019 conversations hours before they happen. Season by season, the transmissions grow more personal, and more demanding.',
    cast: ['Yuki Harada', 'Callum Reyes', 'Nadia Sorensen']
  },
  {
    id: 'copper-and-ash',
    title: 'Copper & Ash',
    type: 'movie',
    year: 2025,
    rating: 8.1,
    runtime: 134,
    genres: ['Western', 'Drama'],
    accent: '#d98a4a',
    tagline: 'A town built on smoke owes the fire nothing.',
    synopsis:
      'Two estranged sisters return to the mining town that ruined their family, only to find the smelter still running and the man who owns it asking for their help. What begins as a debt collection becomes a reckoning with everything the town agreed to forget.',
    cast: ['Delia Marsh', 'Ruth Okonkwo', 'Emmet Vance']
  },
  {
    id: 'saltwater-orchestra',
    title: 'Saltwater Orchestra',
    type: 'movie',
    year: 2022,
    rating: 7.4,
    runtime: 106,
    genres: ['Drama', 'Music'],
    accent: '#6fd3c7',
    tagline: 'Some songs only work at low tide.',
    synopsis:
      'A disgraced conductor takes a job leading a youth ensemble in a dying fishing village, where the instruments are salvaged and the audience is mostly gulls. Their first concert is scheduled for the night the harbour floods.',
    cast: ['Anton Berisha', 'Mireille Fontaine', 'Sam Oduya']
  },
  {
    id: 'hollow-crown-protocol',
    title: 'Hollow Crown Protocol',
    type: 'series',
    year: 2025,
    rating: 8.8,
    seasons: 2,
    episodes: 16,
    genres: ['Thriller', 'Spy'],
    accent: '#c9a227',
    tagline: 'Loyalty is a budget line.',
    synopsis:
      'A mid-level analyst at a dissolving intelligence agency discovers her department has been quietly funding both sides of a border dispute for eleven years. Staying useful keeps her alive; staying honest gets her erased.',
    cast: ['Iris Kovač', 'Daniel Achebe', 'Petra Lindqvist']
  },
  {
    id: 'paper-moons-of-arcadia',
    title: 'Paper Moons of Arcadia',
    type: 'movie',
    year: 2021,
    rating: 7.1,
    runtime: 96,
    genres: ['Animation', 'Fantasy'],
    accent: '#b78bff',
    tagline: 'The map is the country.',
    synopsis:
      'A young cartographer\u2019s drawings start coming true, so she folds her hometown into a paper boat and sails it down a river that exists only on the reverse of her charts. Hand-painted and entirely without dialogue.',
    cast: ['Voice ensemble', 'Studio Halcyon']
  },
  {
    id: 'tenth-floor-quiet',
    title: 'The Tenth Floor Is Quiet',
    type: 'series',
    year: 2024,
    rating: 8.0,
    seasons: 1,
    episodes: 8,
    genres: ['Horror', 'Mystery'],
    accent: '#8b9dc3',
    tagline: 'Nobody works late up there.',
    synopsis:
      'A night-shift cleaner in a nearly empty office tower is told never to answer the phone on the tenth floor. The phone rings at 3:07 every morning, and the voice on the line knows what she did last summer.',
    cast: ['Joanna Pike', 'Hiro Tanaka', 'Bea Whitlock']
  },
  {
    id: 'gravel-and-glass',
    title: 'Gravel & Glass',
    type: 'movie',
    year: 2023,
    rating: 6.8,
    runtime: 121,
    genres: ['Crime', 'Drama'],
    accent: '#9aa5b1',
    tagline: 'Everyone drives away from something.',
    synopsis:
      'A getaway driver with a failing heart takes one last job to pay for surgery, then discovers the cargo in the boot is a witness who has been waiting three years for a ride out of the city.',
    cast: ['Marco Deniz', 'Alina Petrov', 'Owen Blackwood']
  },
  {
    id: 'sunken-cathedral',
    title: 'The Sunken Cathedral',
    type: 'movie',
    year: 2025,
    rating: 8.3,
    runtime: 142,
    genres: ['Adventure', 'Fantasy'],
    accent: '#4aa3ff',
    tagline: 'The bells still ring underwater.',
    synopsis:
      'A marine archaeologist and a bell-ringer from a drowned valley dive toward a cathedral that should not be intact. At forty metres the stone is warm, the hymns are audible, and the doors are open from the inside.',
    cast: ['Freya Lindstrom', 'Kwame Mensah', 'Sister Adaeze']
  },
  {
    id: 'motel-verity',
    title: 'Motel Verity',
    type: 'series',
    year: 2022,
    rating: 7.6,
    seasons: 4,
    episodes: 42,
    genres: ['Comedy', 'Drama'],
    accent: '#ffb454',
    tagline: 'Check in. Stay a while. Nobody judges.',
    synopsis:
      'The staff of a roadside motel on a highway that was rerouted in 1978 keep the place alive out of stubbornness and free coffee. Each season follows the guests who arrive with nowhere else to go.',
    cast: ['Gwen Alcott', 'Rusty Delacroix', 'Priya Raghunathan']
  },
  {
    id: 'halfway-to-halcyon',
    title: 'Halfway to Halcyon',
    type: 'movie',
    year: 2020,
    rating: 7.0,
    runtime: 108,
    genres: ['Romance', 'Sci-Fi'],
    accent: '#ff9ec7',
    tagline: 'Two people. One message. Nine years of delay.',
    synopsis:
      'A colonist on a slow ship to a distant moon falls for the voice on the other end of a nine-year relay. By the time her reply arrives, he will be either famous, married, or dead, and she has to decide which version of him to write to.',
    cast: ['Lena Okafor', 'Theo Marchetti', 'Ingrid Sahl']
  },
  {
    id: 'ironwood-hollow',
    title: 'Ironwood Hollow',
    type: 'series',
    year: 2025,
    rating: 8.2,
    seasons: 1,
    episodes: 10,
    genres: ['Western', 'Horror'],
    accent: '#a8b545',
    tagline: 'The trees remember the hangings.',
    synopsis:
      'A retired marshal buys a homestead in a valley where the ironwoods grow too straight and the local children refuse to go into the woods after dark. Something in the grove has been keeping a ledger of the town\u2019s debts.',
    cast: ['Silas Boone', 'Ada Merriweather', 'Crow Feathers']
  },
  {
    id: 'thirteen-ways-to-say-goodbye',
    title: 'Thirteen Ways to Say Goodbye',
    type: 'movie',
    year: 2024,
    rating: 8.5,
    runtime: 127,
    genres: ['Drama'],
    accent: '#e0b0a0',
    tagline: 'One family. One week. Thirteen attempts.',
    synopsis:
      'Four siblings gather to empty their mother\u2019s house and cannot agree on a single object, a single memory, or a single version of the story. Told across the seven days before the sale closes, in rooms that keep changing shape.',
    cast: ['Hana Weiss', 'Gabriel Arriaga', 'Noor Haddad']
  },
  {
    id: 'neon-monastery',
    title: 'Neon Monastery',
    type: 'movie',
    year: 2026,
    rating: 8.6,
    runtime: 131,
    genres: ['Action', 'Sci-Fi'],
    accent: '#ff5fa2',
    tagline: 'Discipline is the only upgrade.',
    synopsis:
      'In a megacity where memory is a subscription service, a retired courier is hired to extract an unlicensed memory from a temple of silent monks. The monks have been waiting for a courier who can carry it without remembering it.',
    cast: ['Rin Nakamura', 'Osman Kaya', 'Vera Sokolova']
  },
  {
    id: 'the-quietest-astronaut',
    title: 'The Quietest Astronaut',
    type: 'movie',
    year: 2023,
    rating: 8.9,
    runtime: 98,
    genres: ['Documentary'],
    accent: '#7fd1ff',
    tagline: 'Eighteen months alone, and she liked it.',
    synopsis:
      'Assembled from four hundred hours of onboard recordings, this documentary follows a mission specialist through a solo orbital deployment. She speaks to the camera twice a week, and gradually stops explaining herself.',
    cast: ['Dr. Amara Bello', 'Archive footage']
  },
  {
    id: 'broken-compass-club',
    title: 'The Broken Compass Club',
    type: 'series',
    year: 2021,
    rating: 7.8,
    seasons: 3,
    episodes: 36,
    genres: ['Adventure', 'Family'],
    accent: '#ffd166',
    tagline: 'Wrong turns, right people.',
    synopsis:
      'Three kids and a retired surveyor start a club for getting deliberately lost, using a compass that points to whatever you are missing. Their weekend detours keep turning into rescues the grown-ups cannot explain.',
    cast: ['Milo Bright', 'Tess Adeyemi', 'Grandpa Hal']
  },
  {
    id: 'winter-of-small-miracles',
    title: 'Winter of Small Miracles',
    type: 'movie',
    year: 2022,
    rating: 7.7,
    runtime: 112,
    genres: ['Family', 'Drama'],
    accent: '#a5d8ff',
    tagline: 'Nothing huge. Everything enough.',
    synopsis:
      'A widowed bus driver in a snowed-in mountain town agrees to drive the school choir to a competition nine hours away. The road closes behind them, and the trip becomes a series of small, improvised kindnesses.',
    cast: ['Ernesto Silva', 'Klara Nowak', 'The Mountainview Choir']
  },
  {
    id: 'dead-channel',
    title: 'Dead Channel',
    type: 'series',
    year: 2026,
    rating: 8.1,
    seasons: 2,
    episodes: 14,
    genres: ['Horror', 'Thriller'],
    accent: '#8c7bff',
    tagline: 'Off air since 1994. Still broadcasting.',
    synopsis:
      'A pair of video archivists restoring a defunct local station\u2019s tapes find episodes of a children\u2019s show that were never logged, never aired, and somehow address them by name. The station\u2019s transmitter has had no power for thirty years.',
    cast: ['Cole Ferrante', 'Aisha Bangura', 'Mr. Marrow']
  },
  {
    id: 'brass-and-bone',
    title: 'Brass & Bone',
    type: 'movie',
    year: 2021,
    rating: 7.3,
    runtime: 124,
    genres: ['Mystery', 'Period'],
    accent: '#c78d5b',
    tagline: 'A clockmaker never lies about time.',
    synopsis:
      'In 1911 Edinburgh, a watchmaker is asked to repair a music box that plays a tune nobody has written down. Each repair reveals another layer of a forty-year-old disappearance the city has agreed to call an accident.',
    cast: ['Alasdair Finn', 'Margaret Doon', 'Constable Iyer']
  },
  {
    id: 'solar-husbands',
    title: 'Solar Husbands',
    type: 'series',
    year: 2024,
    rating: 7.9,
    seasons: 3,
    episodes: 30,
    genres: ['Comedy', 'Sci-Fi'],
    accent: '#ffcd57',
    tagline: 'Marriage is hard. Marriage in orbit is harder.',
    synopsis:
      'Two underqualified engineers win a government contest to become the first married couple running a solar farm on the Moon. Their marriage survives the launch; the farm does not survive their marriage.',
    cast: ['Ben Osei', 'Tomas Lindgren', 'Dottie Park']
  },
  {
    id: 'the-last-ferry-home',
    title: 'The Last Ferry Home',
    type: 'movie',
    year: 2025,
    rating: 8.0,
    runtime: 115,
    genres: ['Drama', 'Romance'],
    accent: '#6fbfa8',
    tagline: 'The 11:40 never waits. Tonight it might.',
    synopsis:
      'A ferry captain on his final route before retirement recognises a passenger he last saw twenty years ago, on the night he chose the job over her. The crossing takes ninety minutes and the fog takes longer.',
    cast: ['Ismail Demir', 'Claire Beaumont', 'Nico Alvarez']
  },
  {
    id: 'glasshouse-rules',
    title: 'Glasshouse Rules',
    type: 'series',
    year: 2023,
    rating: 7.2,
    seasons: 2,
    episodes: 20,
    genres: ['Drama', 'Legal'],
    accent: '#9db4c0',
    tagline: 'Transparency is a litigation strategy.',
    synopsis:
      'A boutique law firm that only takes cases against its own former clients hires a young attorney with a photographic memory and a grudge. Her first file is the firm\u2019s founding partnership agreement.',
    cast: ['Simone Duarte', 'Elliot Kwan', 'Judge Rasmussen']
  },
  {
    id: 'midnight-cartographers',
    title: 'Midnight Cartographers',
    type: 'movie',
    year: 2026,
    rating: 8.4,
    runtime: 129,
    genres: ['Mystery', 'Adventure'],
    accent: '#7d8cff',
    tagline: 'Some streets only exist after 2 a.m.',
    synopsis:
      'A night-shift taxi driver keeps picking up passengers who ask for addresses that do not appear on any map. He starts drawing them, and the city begins rearranging itself to match his notebook.',
    cast: ['Dario Lupo', 'Nkechi Obi', 'The Dispatcher']
  },
  {
    id: 'static-bloom',
    title: 'Static Bloom',
    type: 'series',
    year: 2025,
    rating: 7.5,
    seasons: 1,
    episodes: 12,
    genres: ['Animation', 'Sci-Fi'],
    accent: '#66e0a3',
    tagline: 'The garden is listening.',
    synopsis:
      'In a city where plants are grown from recorded sound, a teenage botanist cultivates a flower from her mother\u2019s voicemail archive. It blooms into something that remembers a life she was never told about.',
    cast: ['Voice ensemble', 'Studio Fern']
  },
  {
    id: 'paper-lantern-season',
    title: 'Paper Lantern Season',
    type: 'series',
    year: 2024,
    rating: 8.7,
    seasons: 2,
    episodes: 24,
    genres: ['Animation', 'Fantasy'],
    accent: '#f2a0c4',
    tagline: 'One wish per lantern. One regret per year.',
    synopsis:
      'A shy calligrapher inherits her grandmother\u2019s lantern workshop and discovers the paper remembers every wish written on it. When a lantern from forty years ago starts answering back, she has to decide which promises are still worth keeping.',
    cast: ['Voice ensemble', 'Studio Kite']
  },
  {
    id: 'signal-garden',
    title: 'Signal Garden',
    type: 'movie',
    year: 2025,
    rating: 8.2,
    runtime: 112,
    genres: ['Animation', 'Sci-Fi', 'Adventure'],
    accent: '#78c8ff',
    tagline: 'The last city grows its own sky.',
    synopsis:
      'In a vertical city where sunlight is manufactured, a rooftop gardener and a runaway engineer build a machine that can grow clouds. Their first storm is beautiful, illegal, and exactly what the city needs.',
    cast: ['Voice ensemble', 'Studio Halo']
  },
  {
    id: 'the-quiet-blade',
    title: 'The Quiet Blade',
    type: 'series',
    year: 2023,
    rating: 8.5,
    seasons: 1,
    episodes: 13,
    genres: ['Animation', 'Action', 'Drama'],
    accent: '#c0a6ff',
    tagline: 'A sword drawn only once is still a sword.',
    synopsis:
      'A retired swordsman runs a tea house at the edge of a mountain pass. Travellers keep arriving with the same scar, the same story, and the same request: teach us the strike you swore never to use again.',
    cast: ['Voice ensemble', 'Studio Ember']
  }
];
