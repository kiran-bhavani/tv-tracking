const ytSearch = require('yt-search');
ytSearch('Yali Capkini Full Episodes').then(r => {
  console.log("Playlists:", r.playlists ? r.playlists.slice(0, 3).map(p => p.title) : 'none');
  console.log("Lists:", r.lists ? r.lists.slice(0, 3).map(p => p.title) : 'none');
}).catch(console.error);
