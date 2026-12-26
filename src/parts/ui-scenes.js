/* ui-scenes.js: ten scenes for behind and in front of a character of ui-stage.js: a meadow, a night, under water, a room, code;
   rain, snow, confetti, a thinking bubble and a sleeping Z (optional part of ThemeForge; needs ui-stage.js).
   Directions: docs/parts/scenes.md. Made from src/scenes/*.json

     UIComponents.stage(host, { avatar, back: 'meadow', front: 'thinking' });
*/
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.stage) { global.console.error('ui-scenes.js needs ui-stage.js of the same release before it'); return; }
  Object.assign(UI.stage.scenes, {
    /*@scenes*/
  });
  UI.part('scenes', /*@version*/'', false);
})(typeof window !== 'undefined' ? window : globalThis);
