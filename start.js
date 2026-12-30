'use strict';
/* Läuft ganz am Anfang: Einstellungen für die App vom Home-Bildschirm (iPhone, iPad). Im normalen Safari passiert hier nichts.
   Die Seite füllt dort den ganzen Bildschirm, css/bereiche/app.css hält Abstand zu Uhr und Home-Balken. */
if (navigator.standalone) {
  const wurzel = document.documentElement; wurzel.classList.add('app');
  document.querySelector('meta[name=viewport]').content += ',viewport-fit=cover';
  /* Wer das Symbol vor dem 30.12.2026 hinzugefügt hat, hat noch die alte Statusleiste. iOS 26 schiebt die Seite dann um deren Höhe nach unten
     aus dem Bild (bugs.webkit.org 316008), das Ende wäre nicht erreichbar. Dafür gibt es unten mehr Platz. */
  const pruefe = () => wurzel.classList.toggle('app-versetzt', innerHeight > innerWidth && screen.height >= 800 && screen.height - innerHeight < 20 && !(parseFloat(getComputedStyle(wurzel).getPropertyValue('--oben')) > 0));
  addEventListener('load', pruefe); addEventListener('resize', pruefe);
}
