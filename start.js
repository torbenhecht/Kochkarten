'use strict';
/* Läuft ganz am Anfang: Einstellungen für die App vom Home-Bildschirm (iPhone, iPad). Im normalen Safari passiert hier nichts.
   Die Statusleiste zeichnet iOS selbst, in der Farbe der Kopfzeile. Kein „apple-mobile-web-app-status-bar-style: black-translucent“ verwenden:
   Damit legt iOS seit 26.1 eine Unschärfe über den oberen Rand. css/bereiche/app.css hält Abstand zum Home-Balken. */
if (navigator.standalone) {
  const wurzel = document.documentElement; wurzel.classList.add('app');
  document.querySelector('meta[name=viewport]').content += ',viewport-fit=cover';
  /* iOS 26 rechnet das Fenster manchmal um die Statusleiste zu hoch (bugs.webkit.org 316008). Das Ende der Seite wäre dann nicht erreichbar,
     deshalb gibt es in diesem Fall unten mehr Platz. */
  const pruefe = () => wurzel.classList.toggle('app-versetzt', innerHeight > innerWidth && screen.height >= 800 && screen.height - innerHeight < 20 && !(parseFloat(getComputedStyle(wurzel).getPropertyValue('--oben')) > 0));
  addEventListener('load', pruefe); addEventListener('resize', pruefe);
}
