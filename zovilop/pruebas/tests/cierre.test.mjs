import { test } from 'node:test';
import assert from 'node:assert/strict';
import { signal } from '@angular/core';
import { angularFingido, cargar } from './arnes.mjs';

// Cerrar la sesión descarta lo que quedó a medias (`cerrarSesion`): el aviso
// lo dice antes, y solo una vez.
const seguidos = [];
const { CierreDeSesion } = cargar('src/components/ui/cierre-de-sesion.ts', { '@angular/core': angularFingido({ inject: () => ({}) }),
  './atajo': { segundoClic: (evento) => evento?.detail > 1 }, './vista': { seguirAlBoton: (boton) => { seguidos.push(boton); } } });

// Lo que el aviso lee del servicio: lo que se descartaría, quién cierra y de
// quién es la visita que terminaría; y el cierre.
const servicio = (aMedias = [], rol = 'Participante', visita = null) => ({
  borradoresQueSeDescartan: signal(aMedias),
  miRol: () => rol,
  visitaQueSeCierra: signal(visita),
  nombreDeLaCasa: () => 'Coral de Torrecierzo',
  cierres: 0,
  cerrarSesion() { this.cierres++; }
});

test('sin nada a medias, cerrar la sesión cierra al primer clic', () => {
  const s = servicio();
  const cierre = new CierreDeSesion(s);
  assert.equal(cierre.rotulo(), 'Cerrar sesión');
  assert.equal(cierre.avisara(), false, 'el clic no se queda en avisar: el menú se pliega');
  cierre.pulsar();
  assert.equal(s.cierres, 1);
  assert.equal(cierre.descartes(), '');
});

test('con algo a medias, el primer clic lo enumera y el segundo cierra', () => {
  const s = servicio(['tu contribución sin firmar en «Asamblea de primavera»', 'tu mensaje sin enviar a María González']);
  const cierre = new CierreDeSesion(s);
  assert.equal(cierre.avisara(), true, 'el primer clic solo avisa: el menú no se pliega');
  cierre.pulsar();
  assert.equal(s.cierres, 0, 'y no cierra');
  assert.equal(cierre.descartes(), 'Cerrar la sesión descarta tu contribución sin firmar en «Asamblea de primavera» y tu mensaje sin enviar a María González.');
  assert.equal(cierre.rotulo(), 'Cerrar sesión igualmente');
  assert.equal(cierre.avisara(), false);
  cierre.pulsar();
  assert.equal(s.cierres, 1, 'el segundo cierra');
  assert.equal(cierre.descartes(), '', 'y el aviso no queda para la sesión siguiente');
  assert.equal(cierre.rotulo(), 'Cerrar sesión');
});

// El cierre finaliza la visita de un Técnico y firma su salida en la casa, como
// visitar otra, que también lo dice antes.
test('de visita, el primer clic dice que el cierre la finaliza y la firma', () => {
  const s = servicio(['tu mensaje sin enviar a María González'], 'Técnico', 'Miguel Serrano');
  const cierre = new CierreDeSesion(s);
  assert.equal(cierre.avisara(), true, 'el primer clic solo avisa');
  cierre.pulsar();
  assert.equal(s.cierres, 0, 'y no cierra');
  const visita = 'Cerrar la sesión finaliza tu visita a «Coral de Torrecierzo», y tu salida quedará firmada en su registro.';
  assert.equal(cierre.descartes(), `${visita} También descarta tu mensaje sin enviar a María González.`);
  s.borradoresQueSeDescartan.set([]);
  assert.equal(cierre.descartes(), visita, 'la visita se dice también sin nada a medias');
  s.visitaQueSeCierra.set(null);
  assert.equal(cierre.descartes(), '', 'y, finalizada, ya no');
  cierre.pulsar();
  assert.equal(s.cierres, 1, 'sin visita ni nada a medias, cierra al primero');
});

// Entrar con otro puesto no termina la visita, y cerrar la sesión sí, la cierre
// quien la cierre: también se dice, sin hablar de «tu visita».
test('con otro puesto, el primer clic dice que el cierre finaliza la visita que el Técnico dejó abierta', () => {
  const s = servicio([], 'Participante', 'Miguel Serrano');
  const cierre = new CierreDeSesion(s);
  assert.equal(cierre.avisara(), true, 'el primer clic solo avisa');
  cierre.pulsar();
  const visita = 'En la DEMO, cerrar la sesión finaliza la visita de soporte de Miguel Serrano, y su salida quedará firmada en el registro de la casa que visita.';
  assert.deepEqual([s.cierres, cierre.descartes()], [0, visita]);
  s.borradoresQueSeDescartan.set(['tu mensaje sin enviar a María González']);
  assert.equal(cierre.descartes(), `${visita} También descarta tu mensaje sin enviar a María González.`);
  cierre.pulsar();
  assert.equal(s.cierres, 1);
});

test('el segundo clic del doble clic que pide el aviso no cierra', () => {
  const s = servicio(['tu mensaje sin enviar a María González']);
  const cierre = new CierreDeSesion(s);
  cierre.pulsar({ detail: 1 });
  cierre.pulsar({ detail: 2 });
  assert.equal(s.cierres, 0, 'el aviso sigue sin contestar');
  assert.equal(cierre.rotulo(), 'Cerrar sesión igualmente');
  cierre.pulsar({ detail: 1 });
  assert.equal(s.cierres, 1, 'otro clic, sí');
});

test('el aviso sale encima del botón y lo empuja: se le sigue con el primer clic, y no con el que cierra', () => {
  const cierre = new CierreDeSesion(servicio(['tu mensaje sin enviar a María González']));
  const boton = {};
  seguidos.length = 0;
  cierre.pulsar({ detail: 1, currentTarget: boton });
  assert.deepEqual(seguidos, [boton]);
  cierre.pulsar({ detail: 1, currentTarget: boton });
  assert.deepEqual(seguidos, [boton]);
});

test('lo que se resuelve tras el aviso deja de decirse, y entonces cierra al primero', () => {
  const s = servicio(['tu mensaje sin enviar a María González']);
  const cierre = new CierreDeSesion(s);
  cierre.pulsar();
  s.borradoresQueSeDescartan.set([]);
  assert.equal(cierre.descartes(), '');
  assert.equal(cierre.rotulo(), 'Cerrar sesión');
  cierre.pulsar();
  assert.equal(s.cierres, 1);
});
