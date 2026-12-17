# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- Responsables que registran y administran la información de sus animales y quieren facilitar que vuelvan a casa si se pierden.
- Personas que encuentran un animal y escanean su código QR para consultar cómo contactar a su responsable o compartir dónde lo encontraron.

## Product Purpose

Huellitas facilita el contacto y la coordinación para que un animal encontrado pueda volver con su responsable. La ficha se consulta desde un código QR y permite compartir la ubicación de forma voluntaria, sin exponer información privada innecesaria.

## Positioning

Combina la gestión privada de la información del animal con una ficha pública de acceso por QR que limita los datos expuestos y permite a quien lo encuentra compartir una ubicación voluntariamente.

## Operating Context

- El responsable usa una cuenta y un panel para registrar animales, gestionar sus fichas y fotos, y obtener o reemplazar códigos QR para identificarlos.
- Una persona que encuentra un animal abre la ficha escaneando el QR, sin iniciar sesión, y puede elegir compartir su ubicación.
- La aplicación web también puede instalarse como PWA en móviles y escritorios.

## Capabilities and Constraints

- Las fichas pueden incluir datos del animal, fotos, información de salud y cuidados, formas de contacto y estados como activo, perdido, encontrado o fallecido.
- El QR identifica la ficha; al reemplazarlo, el código anterior deja de funcionar y la ficha se conserva.
- La ubicación se comparte únicamente tras una acción voluntaria de quien encuentra al animal. No se guarda si no se envía.
- No mostrar públicamente el número de microchip, el domicilio ni el correo electrónico del responsable.
- Los reencuentros no se verifican de forma independiente; cualquier registro debe describirse como declarado por el responsable.
- La ficha pública devuelve solo campos permitidos y no da acceso público directo a las tablas de datos.
- El dominio y la eliminación de la cuenta del propio usuario aún no están definidos; la eliminación definitiva de animales sí está implementada.

## Evidence on Hand

- La aplicación implementada, el README del proyecto y las pruebas están en este repositorio.
- No inventar testimonios, cifras, avales ni pruebas de reencuentros verificados.
- El dominio y los textos legales definitivos aún no están definidos.

## Product Principles

- Facilitar la acción y el contacto cuando alguien encuentra un animal.
- Compartir solo los datos necesarios y proteger la información privada del responsable.
- Mantener voluntario el envío de ubicación y explicar claramente cuándo se comparte.
- Distinguir los datos declarados por usuarios de los hechos verificados.
