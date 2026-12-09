# ev3

Controlador para robots LEGO EV3 escrito en Rust. Incluye una interfaz gráfica (egui/eframe) para conectarse al brick por SSH, enviar comandos desde una terminal y monitorear el estado del robot.

## Módulos

connection.rs: conexión SSH con el EV3 (crate ssh2).
polling.rs: consulta periódica del estado.
state.rs: estado compartido de la aplicación.
app.rs: interfaz gráfica principal.
editor.rs: editor incluido en la interfaz.

## Requisitos

Rust (edición 2021) y un EV3 accesible por red con SSH.

## Ejecutar

cargo run
