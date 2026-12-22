// Lane 8, batch 6: Ctrl K entries for the batch 6 pages. The weather, prayer and daily quote cards are left to
// Atlas 5.9, which serves them from the Worker. Loaded after assistant-smart14.js and before assistant.js.
(function () {
  'use strict';
  const X = window.AtlasX; if (!X) return;
  [['Print lab: design ideas, messages and failed prints', '#printlab'], ['Thumbnail maker', '#thumbs'], ['PDF form helper', '#pdfform']]
    .forEach(([lab, hash]) => X.addCommand({ lab, group:'Go', run:() => { location.hash = hash; } }));
})();
