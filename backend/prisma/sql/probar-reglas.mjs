// Prueba el esquema + reglas SQL de TACO en PostgreSQL real (PGlite) y verifica las reglas de negocio.
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import { readFileSync } from 'node:fs';

const [esquemaPath, reglasPath] = process.argv.slice(2);
const db = new PGlite({ extensions: { btree_gist } });

await db.exec(readFileSync(esquemaPath, 'utf8'));
console.log('OK esquema generado');
await db.exec(readFileSync(reglasPath, 'utf8'));
console.log('OK reglas-base.sql');

let fallos = 0;
async function debeFallar(nombre, sql) {
  try { await db.exec(sql); console.log('FALLO (debió rechazar):', nombre); fallos++; }
  catch (e) { console.log('OK rechaza:', nombre, '→', e.message.split('\n')[0].slice(0, 90)); }
}
async function debePasar(nombre, sql) {
  try { await db.exec(sql); console.log('OK pasa:', nombre); }
  catch (e) { console.log('FALLO (debió pasar):', nombre, '→', e.message.split('\n')[0]); fallos++; }
}
const u = (n) => `00000000-0000-7000-8000-${String(n).padStart(12, '0')}`;

await debePasar('datos base', `
  INSERT INTO organizacion (id, nombre_comercial, actualizado_en) VALUES ('${u(1)}','Billar El Junte', now());
  INSERT INTO organizacion (id, nombre_comercial, actualizado_en) VALUES ('${u(2)}','Otro billar', now());
  INSERT INTO sucursal (id, organizacion_id, codigo, nombre, actualizado_en) VALUES ('${u(10)}','${u(1)}','CEN','Centro', now());
  INSERT INTO sucursal (id, organizacion_id, codigo, nombre, actualizado_en) VALUES ('${u(11)}','${u(1)}','EQU','Equipetrol', now());
  INSERT INTO persona (id, organizacion_id, nombres, actualizado_en) VALUES ('${u(20)}','${u(1)}','Mariela', now());
  INSERT INTO usuario (id, organizacion_id, persona_id, actualizado_en) VALUES ('${u(30)}','${u(1)}','${u(20)}', now());
  INSERT INTO caja (id, sucursal_id, codigo, nombre) VALUES ('${u(40)}','${u(10)}','099','Caja 1');
  INSERT INTO caja (id, sucursal_id, codigo, nombre) VALUES ('${u(41)}','${u(11)}','057','Caja Equ');
  INSERT INTO jornada (id, sucursal_id, fecha_operativa) VALUES ('${u(50)}','${u(10)}','2026-11-28');
  INSERT INTO jornada (id, sucursal_id, fecha_operativa) VALUES ('${u(51)}','${u(11)}','2026-11-28');
  INSERT INTO turno_caja (id, sucursal_id, caja_id, jornada_id, numero, cajero_id, abierto_por_id, fondo_inicial)
    VALUES ('${u(60)}','${u(10)}','${u(40)}','${u(50)}',1,'${u(30)}','${u(30)}',200);
  INSERT INTO metodo_pago (id, organizacion_id, codigo, nombre, afecta_efectivo) VALUES ('${u(70)}','${u(1)}','EFECTIVO','Efectivo',true);
  INSERT INTO cuenta (id, sucursal_id, turno_id, jornada_id, numero, origen, abierta_por_id, total, saldo)
    VALUES ('${u(80)}','${u(10)}','${u(60)}','${u(50)}',1,'MOSTRADOR','${u(30)}',165,165);
`);

await debePasar('segundo cajero', `
  INSERT INTO persona (id, organizacion_id, nombres, actualizado_en) VALUES ('${u(23)}','${u(1)}','Carla', now());
  INSERT INTO usuario (id, organizacion_id, persona_id, actualizado_en) VALUES ('${u(33)}','${u(1)}','${u(23)}', now());`);
await debeFallar('turno con caja de otra sucursal', `
  INSERT INTO turno_caja (id, sucursal_id, caja_id, jornada_id, numero, cajero_id, abierto_por_id, fondo_inicial)
  VALUES ('${u(61)}','${u(10)}','${u(41)}','${u(50)}',2,'${u(33)}','${u(33)}',0);`);
await debeFallar('segundo turno abierto en la misma caja', `
  INSERT INTO turno_caja (id, sucursal_id, caja_id, jornada_id, numero, cajero_id, abierto_por_id, fondo_inicial)
  VALUES ('${u(62)}','${u(10)}','${u(40)}','${u(50)}',3,'${u(30)}','${u(30)}',0);`);
await debeFallar('usuario sin organización que no es admin', `
  INSERT INTO persona (id, nombres, actualizado_en) VALUES ('${u(21)}','X', now());
  INSERT INTO usuario (id, persona_id, actualizado_en) VALUES ('${u(31)}','${u(21)}', now());`);
await debePasar('cobro en efectivo 165', `
  INSERT INTO pago (id, sucursal_id, cuenta_id, jornada_id, turno_id, metodo_pago_id, monto, monto_recibido, cambio, estado, registrado_por_id)
  VALUES ('${u(90)}','${u(10)}','${u(80)}','${u(50)}','${u(60)}','${u(70)}',165,200,35,'CONFIRMADO','${u(30)}');`);
await debeFallar('doble cobro de la misma cuenta', `
  INSERT INTO pago (id, sucursal_id, cuenta_id, jornada_id, turno_id, metodo_pago_id, monto, estado, registrado_por_id)
  VALUES ('${u(91)}','${u(10)}','${u(80)}','${u(50)}','${u(60)}','${u(70)}',165,'CONFIRMADO','${u(30)}');`);
await debeFallar('editar el monto de un pago', `UPDATE pago SET monto = 100 WHERE id = '${u(90)}';`);
await debeFallar('borrar un pago', `DELETE FROM pago WHERE id = '${u(90)}';`);
await debePasar('revertir un pago confirmado', `UPDATE pago SET estado = 'REVERTIDO' WHERE id = '${u(90)}';`);
await debeFallar('recibido menor que lo cobrado', `
  INSERT INTO pago (id, sucursal_id, cuenta_id, jornada_id, turno_id, metodo_pago_id, monto, monto_recibido, estado, registrado_por_id)
  VALUES ('${u(92)}','${u(10)}','${u(80)}','${u(50)}','${u(60)}','${u(70)}',100,10,'CONFIRMADO','${u(30)}');`);
await debePasar('bitácora: insertar', `
  INSERT INTO bitacora (id, organizacion_id, modulo, accion) VALUES ('${u(100)}','${u(1)}','caja','abrir');`);
await debeFallar('bitácora: modificar', `UPDATE bitacora SET accion = 'x' WHERE id = '${u(100)}';`);
await debeFallar('bitácora: borrar', `DELETE FROM bitacora WHERE id = '${u(100)}';`);
await debeFallar('correo repetido con mayúsculas', `
  UPDATE usuario SET correo = 'mariela@junte.bo' WHERE id = '${u(30)}';
  INSERT INTO persona (id, organizacion_id, nombres, actualizado_en) VALUES ('${u(22)}','${u(1)}','Otra', now());
  INSERT INTO usuario (id, organizacion_id, persona_id, correo, actualizado_en) VALUES ('${u(32)}','${u(1)}','${u(22)}','MARIELA@junte.bo', now());`);
await debePasar('cerrar turno', `UPDATE turno_caja SET estado = 'CERRADO' WHERE id = '${u(60)}';`);
await debeFallar('cobrar en turno cerrado', `
  INSERT INTO pago (id, sucursal_id, cuenta_id, jornada_id, turno_id, metodo_pago_id, monto, estado, registrado_por_id)
  VALUES ('${u(93)}','${u(10)}','${u(80)}','${u(50)}','${u(60)}','${u(70)}',10,'CONFIRMADO','${u(30)}');`);
await debePasar('mesa + reserva 21:00–23:00', `
  INSERT INTO tipo_mesa (id, organizacion_id, codigo, nombre) VALUES ('${u(110)}','${u(1)}','POOL','Pool');
  INSERT INTO mesa (id, sucursal_id, tipo_mesa_id, codigo, nombre, actualizado_en) VALUES ('${u(120)}','${u(10)}','${u(110)}','1','Pool 1', now());
  INSERT INTO reserva (id, sucursal_id, mesa_id, nombre_contacto, inicia_en, termina_en, registrada_por_id, actualizado_en)
  VALUES ('${u(130)}','${u(10)}','${u(120)}','Carla','2026-11-29 21:00-04','2026-11-29 23:00-04','${u(30)}', now());`);
await debeFallar('reserva que se solapa (22:00)', `
  INSERT INTO reserva (id, sucursal_id, mesa_id, nombre_contacto, inicia_en, termina_en, registrada_por_id, actualizado_en)
  VALUES ('${u(131)}','${u(10)}','${u(120)}','Diego','2026-11-29 22:00-04','2026-11-29 23:00-04','${u(30)}', now());`);
await debePasar('reserva a las 23:00 (no se solapa)', `
  INSERT INTO reserva (id, sucursal_id, mesa_id, nombre_contacto, inicia_en, termina_en, registrada_por_id, actualizado_en)
  VALUES ('${u(132)}','${u(10)}','${u(120)}','Diego','2026-11-29 23:00-04','2026-11-30 00:00-04','${u(30)}', now());`);
await debeFallar('código de mesa repetido (activa)', `
  INSERT INTO mesa (id, sucursal_id, tipo_mesa_id, codigo, nombre, actualizado_en) VALUES ('${u(121)}','${u(10)}','${u(110)}','1','Otra', now());`);
await debePasar('reusar código tras borrado lógico', `
  UPDATE mesa SET eliminado_en = now() WHERE id = '${u(120)}';
  INSERT INTO mesa (id, sucursal_id, tipo_mesa_id, codigo, nombre, actualizado_en) VALUES ('${u(122)}','${u(10)}','${u(110)}','1','Pool 1 nueva', now());`);

console.log(fallos === 0 ? '\nTODAS LAS PRUEBAS PASARON' : `\n${fallos} PRUEBAS FALLARON`);
process.exit(fallos ? 1 : 0);
