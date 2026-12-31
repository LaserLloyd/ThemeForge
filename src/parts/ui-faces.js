/* ui-faces.js: eleven ready characters made from pictures: three people in photos, a drawn woman, a drawn man, a fox, a monster, a
   parrot, a cat, a dog and a robot (optional part of ThemeForge; needs ui-stage.js). They show what the maker makes.
   Directions: docs/parts/faces.md. Made from src/faces/*.json

     UIComponents.stage(host, { avatar: UIComponents.stage.rigs.mira });
*/
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.stage) { global.console.error('ui-faces.js needs ui-stage.js of the same release before it'); return; }
  Object.assign(UI.stage.rigs, {
    /*@faces*/
  });
  UI.part('faces', /*@version*/'', false);
})(typeof window !== 'undefined' ? window : globalThis);
