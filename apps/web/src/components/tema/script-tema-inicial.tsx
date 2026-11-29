/**
 * Aplica el tema antes del primer pintado para evitar destello.
 */
export function ScriptTemaInicial() {
  const codigo = `(function(){try{var k='taco-tema';var t=localStorage.getItem(k);if(!t){t=window.matchMedia('(prefers-color-scheme: light)').matches?'claro':'oscuro';}if(t==='claro'){document.documentElement.setAttribute('data-tema','claro');}else{document.documentElement.removeAttribute('data-tema');}}catch(e){}})();`;

  return (
    <script
      // El tema debe fijarse antes de hidratar; no hay alternativa sin flash.
      dangerouslySetInnerHTML={{ __html: codigo }}
    />
  );
}