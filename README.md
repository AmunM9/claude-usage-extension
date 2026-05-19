# Claude Usage Extension

Una extensión minimalista para Google Chrome que monitoriza de manera local los límites y cuotas de uso de las cuentas de Anthropic (Claude.ai).

**INSTALA LA EXTENSIÓN OFICIAL AQUÍ**: https://bit.ly/4dih8Ns

## Instalación en modo desarrollador

1. Clona o descarga este repositorio y extrae la carpeta principal.
2. Abre Google Chrome y navega a `chrome://extensions/`.
3. Activa el **Modo de desarrollador** (Developer mode) en la esquina superior derecha.
4. Haz clic en **Cargar descomprimida** (Load unpacked) y selecciona la carpeta de la extensión.
5. Inicia sesión en tu cuenta de [Claude](https://claude.ai) en cualquier pestaña para habilitar el acceso a los datos.

## Estructura técnica

- **Lenguajes:** Vanilla Javascript, HTML5, CSS3.
- **Arquitectura:** Manifest V3. No emplea secuencias de comandos en segundo plano (`background.js`) ni servidores de terceros.
- **Privacidad:** La extensión localiza la cookie de sesión `lastActiveOrg` de manera estrictamente local para autenticar una petición nativa GET a `/api/organizations/[org]/usage`. Cero rastreadores.
