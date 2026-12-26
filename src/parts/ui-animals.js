/* ui-animals.js: eleven more characters for ui-stage.js: seven pixel animals, a duck, a cat, a dog and a robot. Use
   them as they are or as examples to copy (optional part of ThemeForge; needs ui-stage.js).
   Directions: docs/parts/animals.md. Made from src/animals/*.json

     UIComponents.stage(host, { avatar: UIComponents.stage.rigs.owl });
*/
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.stage) { global.console.error('ui-animals.js needs ui-stage.js of the same release before it'); return; }
  Object.assign(UI.stage.rigs, {
    /*@animals*/
  });
  UI.part('animals', /*@version*/'', false);
})(typeof window !== 'undefined' ? window : globalThis);
