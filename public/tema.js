// Antes de pintar la página: modo claro u oscuro, para que no parpadee.
// Va en un archivo aparte (y no dentro de index.html) para que la política de seguridad (CSP)
// pueda prohibir todo JavaScript escrito dentro del HTML.
try {
  var t = localStorage.getItem('mi-folder-tema');
  document.documentElement.dataset.theme =
    t === 'dark' || t === 'light' ? t : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
} catch (e) {}
