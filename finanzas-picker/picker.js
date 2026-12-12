// Selector de carpetas de Drive para la app Finanzas (D249).
//
// Qué hace: obtiene un token `drive.file` de este cliente web (con el correo de
// la cuenta como sugerencia), abre el Picker de Google con la vista de carpetas
// y, al elegir, vuelve a la app por su esquema propio con el id de la carpeta y
// el `state` recibido. No guarda nada (ni cookies, ni almacenamiento), no envía
// métricas y no usa más terceros que Google. El token no sale de esta página
// (vive en una variable) y nunca viaja a la app: la app usa el suyo.
//
// Valores públicos (no son secretos): ver lib/core/cloud/shared_spaces_config.dart.
'use strict';

(function () {
  var CLIENT_ID = '837493649925-pl5qj75tkthhbjrun6avbru0p7n0t30a.apps.googleusercontent.com';
  var API_KEY = 'AIzaSyBmRi0HK4xb5xLjF9YOyljeyx7Cx6H0kIQ';
  var APP_ID = '837493649925';
  var SCOPE = 'https://www.googleapis.com/auth/drive.file';
  // Único destino al que se redirige: el esquema de la app. Nunca se arma desde
  // un parámetro de la dirección (sin redirección abierta).
  var APP_REDIRECT = 'com.xsantosr.finanzas:/picker';

  var STATE_RE = /^[A-Za-z0-9_-]{22,128}$/;
  var ID_RE = /^[A-Za-z0-9_-]{10,128}$/;
  var HINT_RE = /^[^\s@<>"']{1,64}@[^\s@<>"']{1,255}$/;

  var msg = document.getElementById('msg');
  var pickBtn = document.getElementById('pick');
  var back = document.getElementById('back');

  // Los datos llegan en el FRAGMENTO (#...), que el navegador nunca envía al
  // servidor: ni GitHub Pages ni ningún registro ve el correo ni el state.
  var params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  var state = params.get('state') || '';
  var hint = params.get('login_hint') || '';

  function fail(text) {
    msg.textContent = text;
    pickBtn.disabled = true;
  }

  // `state` inválido: no se redirige a ningún lado.
  if (!STATE_RE.test(state)) {
    fail('Esta página se abre desde la app Finanzas. Volvé a la app e intentá de nuevo.');
    return;
  }
  if (hint !== '' && !HINT_RE.test(hint)) hint = '';

  function toApp(query) {
    var url = APP_REDIRECT + '?' + query + '&state=' + encodeURIComponent(state);
    back.href = url;
    back.hidden = false;
    // Algunos navegadores piden un toque para abrir un esquema propio: el
    // enlace queda visible como respaldo.
    window.location.replace(url);
  }

  var accessToken = null;
  var pickerReady = false;
  var tokenClient = null;

  function onPicked(data) {
    var action = data[google.picker.Response.ACTION];
    if (action === google.picker.Action.PICKED) {
      var docs = data[google.picker.Response.DOCUMENTS] || [];
      var id = docs.length > 0 ? String(docs[0][google.picker.Document.ID]) : '';
      if (!ID_RE.test(id)) {
        fail('Google devolvió una carpeta inválida. Volvé a la app e intentá de nuevo.');
        return;
      }
      msg.textContent = 'Listo. Volviendo a la app…';
      toApp('folderId=' + encodeURIComponent(id));
    } else if (action === google.picker.Action.CANCEL) {
      toApp('error=cancelled');
    }
  }

  function openPicker() {
    var view = new google.picker.DocsView(google.picker.ViewId.FOLDERS)
      .setIncludeFolders(true)
      .setSelectFolderEnabled(true)
      .setMimeTypes('application/vnd.google-apps.folder');
    new google.picker.PickerBuilder()
      .addView(view)
      .setOAuthToken(accessToken)
      .setDeveloperKey(API_KEY)
      .setAppId(APP_ID)
      .setCallback(onPicked)
      .build()
      .setVisible(true);
  }

  pickBtn.addEventListener('click', function () {
    if (!tokenClient || !pickerReady) return;
    tokenClient.requestAccessToken({ prompt: accessToken ? '' : 'consent' });
  });

  function maybeEnable() {
    if (tokenClient && pickerReady) pickBtn.disabled = false;
  }

  function loadScript(src, onload) {
    var s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = onload;
    s.onerror = function () { fail('No se pudo cargar Google. Revisá la conexión e intentá de nuevo.'); };
    document.head.appendChild(s);
  }

  loadScript('https://accounts.google.com/gsi/client', function () {
    tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope: SCOPE,
      login_hint: hint || undefined,
      callback: function (resp) {
        if (resp.error || !resp.access_token) {
          toApp('error=denied');
          return;
        }
        accessToken = resp.access_token;
        openPicker();
      },
      error_callback: function () { toApp('error=denied'); }
    });
    maybeEnable();
  });
  loadScript('https://apis.google.com/js/api.js', function () {
    gapi.load('picker', function () {
      pickerReady = true;
      maybeEnable();
    });
  });
})();
