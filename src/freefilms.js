'use strict';

/*
 * Legally free feature films.
 *
 * Every title here is in the public domain in the United States and is
 * streamed from the Internet Archive's public collections. Nebula plays the
 * files directly in its own player — no account, no embed, no ads. If you
 * swap these out, keep the same shape and point `streamUrl` at a file you
 * have the right to distribute.
 */

window.FREE_FILMS = [
  {
    id: 'his-girl-friday',
    title: 'His Girl Friday',
    year: 1940,
    runtime: 92,
    rating: 7.9,
    genres: ['Comedy', 'Romance'],
    tagline: 'The fastest newsroom in New York.',
    overview:
      'A star reporter is about to remarry and leave the paper, so her editor — who is also her ex-husband — spends one frantic afternoon trying to keep her on staff and sabotage the wedding. Dialogue lands like machine-gun fire.',
    cast: ['Cary Grant', 'Rosalind Russell', 'Ralph Bellamy'],
    archiveId: 'his_girl_friday',
    file: 'his_girl_friday_512kb.mp4',
    license: 'Public domain'
  },
  {
    id: 'house-on-haunted-hill',
    title: 'House on Haunted Hill',
    year: 1959,
    runtime: 75,
    rating: 6.9,
    genres: ['Horror', 'Mystery'],
    tagline: 'Ten thousand dollars for one night. If you survive it.',
    overview:
      'An eccentric millionaire invites five strangers to a party in a house with a body count, offering each of them a fortune to stay until morning. The doors lock at midnight and the host may not be the one in control.',
    cast: ['Vincent Price', 'Carol Ohmart', 'Richard Long'],
    archiveId: 'house_on_haunted_hill_ipod',
    file: 'house_on_haunted_hill_512kb.mp4',
    license: 'Public domain'
  },
  {
    id: 'suddenly',
    title: 'Suddenly',
    year: 1954,
    runtime: 76,
    rating: 7.3,
    genres: ['Crime', 'Thriller'],
    tagline: 'A quiet town, a clear line of sight.',
    overview:
      'Three gunmen take over a hillside home overlooking the railway station where the President is due to stop. The family inside has until the whistle blows to find a way out.',
    cast: ['Frank Sinatra', 'Sterling Hayden', 'James Gleason'],
    archiveId: 'suddenly',
    file: 'suddenly_512kb.mp4',
    license: 'Public domain'
  },
  {
    id: 'the-stranger',
    title: 'The Stranger',
    year: 1946,
    runtime: 91,
    rating: 7.5,
    genres: ['Crime', 'Drama'],
    tagline: 'A new life, built on an old name.',
    overview:
      'A war crimes investigator tracks a fugitive to a sleepy Connecticut town, where the man has rebuilt himself as a respected teacher with a clock tower and a perfect alibi. The clock is the only thing that runs on time.',
    cast: ['Orson Welles', 'Loretta Young', 'Edward G. Robinson'],
    archiveId: 'TheStranger_0',
    file: 'The_Stranger_512kb.mp4',
    license: 'Public domain'
  },
  {
    id: 'my-favorite-brunette',
    title: 'My Favorite Brunette',
    year: 1947,
    runtime: 87,
    rating: 6.8,
    genres: ['Comedy', 'Mystery'],
    tagline: 'He wanted to be a detective. He got the case.',
    overview:
      'A baby photographer borrows a private eye’s office for an afternoon and immediately inherits a kidnapping case, a femme fatale and a one-way trip to the state pen. A love letter to hard-boiled noir, played entirely for laughs.',
    cast: ['Bob Hope', 'Dorothy Lamour', 'Peter Lorre'],
    archiveId: 'my_favorite_brunette',
    file: 'my_favorite_brunette_512kb.mp4',
    license: 'Public domain'
  },
  {
    id: 'mclintock',
    title: 'McLintock!',
    year: 1963,
    runtime: 127,
    rating: 7.1,
    genres: ['Western', 'Comedy'],
    tagline: 'The biggest ranch in the territory. The biggest feud in the family.',
    overview:
      'A cattle baron’s estranged wife returns to town with a divorce lawyer and a plan, while every cowboy in the valley picks a side. Mud, fast horses and a very public reckoning.',
    cast: ['John Wayne', 'Maureen O’Hara', 'Yvonne De Carlo'],
    archiveId: 'mclintok_widescreen',
    file: 'McLintock_512kb.mp4',
    license: 'Public domain'
  },
  {
    id: 'jungle-book-1942',
    title: 'Jungle Book',
    year: 1942,
    runtime: 105,
    rating: 6.5,
    genres: ['Adventure', 'Family', 'Fantasy'],
    tagline: 'Raised by the wild, hunted by men.',
    overview:
      'A boy grows up among wolves and elephants, learns the law of the jungle from a bear and a panther, and is eventually pulled back toward a village that sees him as either a godsend or a threat. Shot in Technicolor and built for a rainy Sunday.',
    cast: ['Sabu', 'Joseph Calleia', 'John Qualen'],
    archiveId: 'JungleBook',
    file: 'Jungle_Book_512kb.mp4',
    license: 'Public domain'
  },
  {
    id: 'phantom-of-the-opera-1925',
    title: 'The Phantom of the Opera',
    year: 1925,
    runtime: 106,
    rating: 7.6,
    genres: ['Horror', 'Drama'],
    tagline: 'Beneath the stage, the music never stops.',
    overview:
      'A masked figure living under the Paris Opera takes a young soprano under his protection, then begins removing everyone who stands between her and the lead role. Silent-era horror with a candlelit, cavernous production.',
    cast: ['Lon Chaney', 'Mary Philbin', 'Norman Kerry'],
    archiveId: 'ThePhantomoftheOpera',
    file: 'Phantom_of_the_Opera_512kb.mp4',
    license: 'Public domain'
  },
  {
    id: 'the-general-1926',
    title: 'The General',
    year: 1926,
    runtime: 79,
    rating: 8.1,
    genres: ['Comedy', 'Action'],
    tagline: 'One engineer. One locomotive. Half the Confederate army.',
    overview:
      'When his beloved engine is stolen by Union spies with his sweetheart aboard, a railroad engineer gives chase on his own train — single-minded, unstoppable and almost entirely by himself. Buster Keaton’s stunt work still looks impossible.',
    cast: ['Buster Keaton', 'Marion Mack', 'Glen Cavender'],
    archiveId: 'TheGeneral1926',
    file: 'The_General_1926_720p_512kb.mp4',
    license: 'Public domain'
  },
  {
    id: 'dressed-to-kill-1946',
    title: 'Dressed to Kill',
    year: 1946,
    runtime: 71,
    rating: 6.6,
    genres: ['Mystery', 'Crime'],
    tagline: 'Three music boxes. One secret worth killing for.',
    overview:
      'A trio of cheap music boxes turns out to be stencilled with stolen bank plates, and the men who made them are being eliminated one by one. Sherlock Holmes and Dr. Watson have three boxes and no time.',
    cast: ['Basil Rathbone', 'Nigel Bruce', 'Patricia Morison'],
    archiveId: 'dressed_to_kill',
    file: 'dressed_to_kill_512kb.mp4',
    license: 'Public domain'
  }
];
