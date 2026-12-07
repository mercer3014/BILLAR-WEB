/** Apariencia común de los menús desplegables de la barra superior. */
export const CLASES_MENU = [
  'z-40 flex min-w-[14rem] max-w-[calc(100vw-1rem)] flex-col gap-0.5 p-1',
  'max-h-[var(--radix-dropdown-menu-content-available-height)] overflow-y-auto',
  'rounded-md border border-[var(--lin)] bg-[var(--sup)] text-[var(--txt)] shadow-[var(--sombra-dialogo)]',
].join(' ');

export const CLASES_ITEM_MENU = [
  'flex min-h-[var(--control-h)] shrink-0 cursor-pointer select-none items-center gap-2 rounded-sm px-3 text-sm font-semibold',
  'data-[highlighted]:bg-[var(--ele)]',
  'focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--pano)]',
].join(' ');
