/* ui-rigs.js: two ready characters for ui-stage.js, a person drawn in shapes and a pixel frog: use
   them as they are or as examples to copy (optional part of ThemeForge; needs ui-stage.js).
   Directions: docs/parts/rigs.md. Made from src/rigs/*.json

     UIComponents.stage(host, { avatar: UIComponents.stage.rigs.frog });
*/
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.stage) { global.console.error('ui-rigs.js needs ui-stage.js of the same release before it'); return; }
  Object.assign(UI.stage.rigs, {
    /*@rigs*/
  });
  UI.part('rigs', /*@version*/'', false);
})(typeof window !== 'undefined' ? window : globalThis);
