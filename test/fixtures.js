'use strict';

/* Recorded-shape fixtures for offline tests, and a fetch stub that serves them. */

const movie = {
  status_code: 200, type: 'movie', imdb_id: 'tt1300854', tmdb_id: '68721', title: 'Iron Man 3', year: 2013, quality: '1080p',
  poster: 'https://image.tmdb.org/t/p/w500/qhPtAc1TKbMPqNvcdXSOn9Bn7hZ.jpg', imdb_rating: 7.1,
  embed_url: 'https://vidsrc.sh/embed/movie/tt1300854', time_added: '2021-03-18 23:43:39', embed_url_tmdb: 'https://vidsrc.sh/embed/movie/68721'
};
const seasons = [1, 2, 3, 4, 5, 6, 7, 8].map((season) => ({
  season, episodes: season === 7 ? 7 : season === 8 ? 6 : 10, first_episode: 1, last_episode: season === 7 ? 7 : season === 8 ? 6 : 10, quality: '1080p'
}));
const show = {
  status_code: 200, type: 'tv', imdb_id: 'tt0944947', tmdb_id: '1399', title: 'Game of Thrones', year: 2011, quality: '1080p', seasons,
  total_episodes: 73, poster: 'https://image.tmdb.org/t/p/w500/37sTgAG9QardbdzCq51FoUw1Ijb.jpg', imdb_rating: 9.2,
  embed_url: 'https://vidsrc.sh/embed/tv/tt0944947', embed_url_tmdb: 'https://vidsrc.sh/embed/tv/1399'
};
const episode = (s, e) => ({
  status_code: 200, type: 'episode', imdb_id: 'tt0944947', tmdb_id: '1399', show_title: 'Game of Thrones', year: 2011, season: s, episode: e,
  quality: '1080p', imdb_rating: 9.2, embed_url: `https://vidsrc.sh/embed/tv/tt0944947/${s}/${e}`,
  embed_url_tmdb: `https://vidsrc.sh/embed/tv/1399/${s}/${e}`, time_added: '2021-03-18 23:58:40'
});
const notFound = { status_code: 404, error: 'not found', message: 'This title is not available.' };

const teMovie = {
  title: 'Iron Man 3', original_title: 'Iron Man 3', year: '2013', imdb_id: 'tt1300854', tmdb_id: 68721,
  embed_imdb: 'https://www.2embed.cc/embed/tt1300854', overview: 'Tony Stark rebuilds.', genres: ['Action'], runtime: 130,
  poster: 'https://image.tmdb.org/t/p/original/qhPtAc1TKbMPqNvcdXSOn9Bn7hZ.jpg', backdrops: ['https://image.tmdb.org/t/p/original/b.jpg'], vote_average: 6.9
};
const teShow = {
  name: 'Game of Thrones', tmdb_id: 1399, imdb_id: 'tt0944947', first_air_date: '2011-04-17', overview: 'Seven noble families…',
  genres: ['Drama'], poster: 'https://image.tmdb.org/t/p/original/1XS.jpg', backdrops: [], vote_average: 8.5,
  seasons: [{ season_number: 0, name: 'Specials', episode_count: 300 }, ...seasons.map((s) => ({ season_number: s.season, name: `Season ${s.season}`, episode_count: s.episodes }))]
};
const teSeason = (n) => ({
  tmdb_id: 1399, season_number: n, name: `Season ${n}`,
  episodes: Array.from({ length: seasons[n - 1]?.episodes || 0 }, (_, i) => ({ episode_number: i + 1, name: n === 1 && i === 0 ? 'Winter Is Coming' : `Episode ${i + 1}`, air_date: '2011-04-17', still: null }))
});
const latest = { result: [{ imdb_id: 'tt39308609', tmdb_id: '1806266', title: 'Frosty Nights 2026', embed_url: 'https://vidsrc.sh/embed/movie?imdb=tt39308609', quality: '1080p', time_added: '2026-11-30 23:10:40' }], pages: 3120 };
const trending = { page: 1, total_pages: 500, results: [
  { title: 'Iron Man 3', year: '2013', imdb_id: 'tt1300854', tmdb_id: 68721, poster: teMovie.poster, backdrops: teMovie.backdrops, genres: ['Action'], plot: 'Tony Stark builds armor suits.', vote_average: 6.9, vote_count: 22000, status: 'released', release_date: '2013-04-18' },
  { title: 'Future Film', year: '2099', imdb_id: 'tt9900001', tmdb_id: 990001, poster: teMovie.poster, backdrops: [], genres: ['Drama'], plot: 'Not out yet.', vote_count: 0, status: 'upcoming', release_date: '2099-01-01' }
] };

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/** fetch replacement. `calls` records every URL requested. */
function mockFetch(calls = []) {
  return async (input) => {
    const url = new URL(String(input));
    calls.push(url.href);
    if (url.host === 'vidsrc.sh') {
      const p = url.pathname;
      if (/^\/info\/movie\/(tt1300854|68721)\.json$/.test(p)) return json(movie);
      if (/^\/info\/tv\/(tt0944947|1399)\.json$/.test(p)) return json(show);
      const ep = /^\/info\/tv\/(tt0944947|1399)\/(\d+)\/(\d+)\.json$/.exec(p);
      if (ep) {
        const s = Number(ep[2]);
        const e = Number(ep[3]);
        return seasons[s - 1] && e <= seasons[s - 1].episodes ? json(episode(s, e)) : json(notFound, 404);
      }
      if (/^\/(movies|tvshows|episodes)\/latest\/page-\d+\.json$/.test(p)) return json(latest);
      if (/^\/ids\/\w+\.txt$/.test(p)) return new Response('tt1300854\ntt0944947\n', { status: 200 });
      return json(notFound, 404);
    }
    if (url.host === 'api.2embed.cc') {
      const id = url.searchParams.get('imdb_id') || url.searchParams.get('tmdb_id');
      if (url.pathname === '/movie') return ['tt1300854', '68721'].includes(id) ? json(teMovie) : json({ error: 'Missing or invalid imdb_id or tmdb_id' }, 400);
      if (url.pathname === '/tv') return ['tt0944947', '1399'].includes(id) ? json(teShow) : json({ error: 'Missing or invalid imdb_id or tmdb_id' }, 400);
      if (url.pathname === '/season') return json(teSeason(Number(url.searchParams.get('season'))));
      if (url.pathname.startsWith('/trending') || url.pathname.startsWith('/search') || url.pathname.startsWith('/similar')) return json(trending);
      return json({ error: 'unknown' }, 404);
    }
    throw new TypeError(`Unexpected network request in tests: ${url.href}`);
  };
}

module.exports = { mockFetch, movie, show, teMovie, teShow };
