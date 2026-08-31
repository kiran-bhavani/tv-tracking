const ytSearch = require('yt-search');
console.time("ytSearch");
ytSearch('test').then(r => {
  console.timeEnd("ytSearch");
  console.log(r.videos.length);
}).catch(console.error);
