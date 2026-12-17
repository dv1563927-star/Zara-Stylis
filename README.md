# ZaraStylis

Asistente académico de recomendaciones de moda. El proyecto utiliza Java 17, Spring Boot, JDBC, PostgreSQL embebido o PostgreSQL externo con pgvector y una interfaz HTML, CSS y JavaScript servida desde Spring Boot.

El catálogo de demostración se importa desde `catalogo.csv` cuando la tabla heredada `inventario` está vacía y funciona como respaldo inicial. En cuanto existe al menos un producto en el catálogo administrado, las recomendaciones y la vista de catálogo utilizan exclusivamente ese catálogo normalizado para no mezclar existencias simuladas con productos reales. La interfaz comienza en una cesta de compra del propio prototipo: permite añadir hasta cuatro productos del catálogo y solicitar prendas complementarias sin reemplazar las que ya se eligieron. La cesta guarda solo los identificadores en sessionStorage durante la sesión de la pestaña y actualiza precios y existencias al recargar; todavía no está conectada a la cesta privada de Zara ni a una extensión del navegador. El catálogo normalizado cuenta con API CRUD protegida y un panel administrativo integrado. Las fotografías subidas desde el panel se almacenan en el sistema de archivos local, fuera de Git. El prototipo no está conectado al inventario real de Zara ni gestiona pagos.

## Asistente de estilo

En **Asistente**, elige sección, moneda y presupuesto. El chat envía los mensajes a `POST /api/chat`, usa Gemini para responder de forma conversacional y conserva hasta los últimos diez mensajes como contexto. El servicio recupera prendas del catálogo con búsqueda semántica y léxica para fundamentar tallas, colores, precios y stock. Si la persona solicita crear o modificar un look, la interfaz conserva el motor de combinaciones existente para actualizar las tres piezas visibles.

Cada propuesta del asistente y del estudio lleva una camisa o blusa, un pantalón o vaquero y un accesorio. El catálogo y la cesta manual permiten otras prendas. En el estudio, **Continuar con el asistente** incorpora las piezas compatibles a la conversación.

Los botones numerados recuperan propuestas. El historial permanece en la pestaña al consultar la cesta, cambiar de sección o recargar. Al pulsar **Este es el que voy a comprar**, se consulta el catálogo de nuevo. Si la cesta ya contiene artículos, se solicita confirmación para sustituirlos. Esto finaliza el chat y deja el conjunto en la cesta local, sin pagos ni reservas.

Las fichas muestran colores, tallas, medidas registradas y disponibilidad por variante. Las fotos ilustrativas pueden diferir del color seleccionado. La demostración incluye 15 variantes adicionales de dos modelos en `variantes-demo.csv`. El catálogo administrado se agrupa por identificador de producto y usa sus propias existencias.

## Arranque desde IntelliJ IDEA

1. Abre la carpeta que contiene `pom.xml` e importa el proyecto Maven. En **File → Project Structure → Project** selecciona un JDK 21 instalado. Maven mantiene compatibilidad con Java 17.
2. Si acabas de actualizar el proyecto, pulsa **Recargar todos los proyectos Maven** y espera a que se descarguen las dependencias, incluidos los binarios de PostgreSQL. Solo necesitas conexión para la descarga inicial. No hace falta instalar Docker ni PostgreSQL.
3. Selecciona **ZaraStyle** y pulsa ▶. También puedes ejecutar la clase `stylist.StylistApplication`. Se inicia PostgreSQL local en un puerto libre, se crean las tablas y se carga el catálogo si está vacío. El navegador se abre al finalizar. Si no se abre, visita http://localhost:3000.
4. Para el catálogo de demostración no hacen falta credenciales. Para administrar productos define `ADMIN_PASSWORD` en el entorno local de IntelliJ. El usuario predeterminado es `admin`. No guardes secretos en la configuración compartida. Gemini es opcional.
5. Prueba el catálogo, añade una prenda y completa el look. Al recargar la pestaña se recuperan las prendas disponibles. El estudio usa la única moneda disponible si no hay una preferencia guardada. No realiza conversiones de divisas.
6. Valida el panel en una base de pruebas. Crea un producto con varios colores, tallas e imagen, edítalo y comprueba los cambios en el catálogo. El primer producto normalizado sustituye la vista del catálogo de demostración.

### Pruebas repetibles

Ejecuta `./mvnw test` en Linux o macOS, o `.\mvnw.cmd test` en PowerShell. Para probar la interfaz con el catálogo de demostración original en euros y la aplicación iniciada sin Gemini, instala Playwright en un entorno Python y ejecuta lo siguiente.

```shell
python -m pip install playwright
python -m playwright install chromium
python tests/interfaz.py
python tests/asistente.py
```

El script admite las variables opcionales `BASE_URL` y `CHROMIUM` (ruta al ejecutable). Comprueba los presupuestos, la generación de conjuntos, la cesta, la recarga y el ancho de cuatro pantallas entre 320 y 1280 píxeles.

## Requisitos

- JDK 17 o posterior.
- Para el modo local, un usuario sin privilegios de administrador con permisos de escritura en el proyecto y ejecución en la carpeta temporal.
- Maven (o el wrapper Maven del entorno de desarrollo).
- Una clave de Gemini es opcional para activar embeddings y explicaciones generadas.

## Compatibilidad del Estudio de estilo

El endpoint de conjuntos devuelve un objeto `compatibilidad` con un porcentaje general y el desglose de colorimetría, afinidad de estilo, medidas/ajuste y ocasión. La interfaz muestra estos valores en el Estudio de estilo. Los porcentajes se calculan en Java con reglas deterministas a partir de la solicitud, el perfil y los atributos registrados en el catálogo; Gemini no genera ni inventa las cifras.

El promedio general utiliza estos pesos cuando los datos están disponibles:

| Criterio | Peso |
| --- | ---: |
| Colorimetría o colores preferidos | 25 % |
| Afinidad con la solicitud y estilos preferidos | 30 % |
| Medidas y ajuste estimado | 30 % |
| Adecuación a la ocasión | 15 % |

Los pesos se normalizan entre los criterios que sí pueden calcularse. El porcentaje general solo aparece cuando hay al menos dos criterios calculables. Si falta información, el criterio aparece como **Sin datos** y no reduce artificialmente el promedio. La afinidad de estilo reutiliza la puntuación híbrida: 70 % similitud semántica de Gemini y 30 % coincidencia léxica. El criterio de medidas compara las medidas registradas de la prenda con las medidas corporales y la holgura elegida. Colorimetría utiliza la estación o el subtono y, como alternativa, los colores preferidos. La ocasión se estima mediante términos asociados a cada ocasión presentes en la ficha de la prenda.

Estos resultados son estimaciones orientativas, no una garantía de ajuste ni un diagnóstico profesional de colorimetría. El tipo de cuerpo y el tono de piel descriptivo todavía no se puntúan: para hacerlo de forma responsable hacen falta atributos estructurados de silueta y reglas de diseño registradas para cada prenda. Si el catálogo no contiene medidas suficientes, el criterio de ajuste no se calcula.

## Persistencia y base externa opcional

La base local se guarda en `.stylist/postgres-14`. Al detener la aplicación normalmente, Spring cierra PostgreSQL y conserva los datos. Usa la misma carpeta del proyecto, evita ejecutar dos instancias con el mismo directorio y no borres `.stylist`. Esta carpeta está excluida de Git. Puedes cambiar la ubicación con `STYLIST_DATA_DIR` y desactivar el navegador con `STYLIST_OPEN_BROWSER=false`.

El modo embebido está pensado para desarrollo en un equipo personal. PostgreSQL acepta conexiones locales de confianza. En equipos compartidos o en producción usa una base externa con autenticación. El modo local guarda vectores de 768 componentes en JSONB y calcula la distancia coseno en SQL. El modo externo utiliza pgvector con índices HNSW.

### Si ya usabas Docker

La base embebida es independiente del volumen anterior. Los datos de Docker se conservan pero no se importan automáticamente. Para seguir usando esa base, inicia el servicio anterior desde la misma carpeta con `docker compose up -d --wait` y configura `DB_URL=jdbc:postgresql://127.0.0.1:5433/stylist` en IntelliJ. Deja `DB_URL` sin definir para volver al modo local.

Para otro servidor PostgreSQL con pgvector, configura `DB_URL`, `DB_USER` y `DB_PASSWORD`. El usuario necesita permisos para crear el esquema y habilitar la extensión si todavía no está activa.

## Ejecutar Spring Boot

Abre el proyecto como Maven en IntelliJ, selecciona un JDK 17 o posterior y ejecuta `stylist.StylistApplication`.

También puedes usar:

```bash
mvn spring-boot:run
```

Abre [http://localhost:3000](http://localhost:3000).

La conexión predeterminada está definida en `application.properties`. Puedes cambiarla con estas variables de entorno:

| Variable | Valor predeterminado |
| --- | --- |
| `DB_URL` | `jdbc:postgresql://127.0.0.1:5433/stylist` |
| `DB_USER` | `stylist` |
| `DB_PASSWORD` | `stylist-demo` |
| `PORT` | `3000` |
| `ADMIN_USERNAME` | `admin` |
| `ADMIN_PASSWORD` | Sin valor predeterminado; debe configurarse |
| `STYLIST_UPLOAD_DIR` | `.stylist/uploads` |

En el primer arranque Spring ejecuta `schema.sql`; después `CatalogoInitializer` importa el CSV si `inventario` está vacío. El script usa `CREATE TABLE IF NOT EXISTS`, por lo que no elimina tablas existentes. Esta preparación de esquema no importa automáticamente los datos que estuvieran guardados en una antigua instalación H2 o MySQL: esa migración debe hacerse aparte antes de retirar la base anterior.

## Administración del catálogo

Abre [http://localhost:3000/admin.html](http://localhost:3000/admin.html). El panel utiliza HTTP Basic con rol `ADMIN`; configura las credenciales antes de iniciar Spring Boot:

| `DB_URL` | `embedded` |
```powershell
$env:ADMIN_USERNAME="admin"
$env:ADMIN_PASSWORD="una-clave-larga-y-unica"
mvn spring-boot:run
```

**Linux / macOS**
```bash
export ADMIN_USERNAME=admin
export ADMIN_PASSWORD='una-clave-larga-y-unica'
mvn spring-boot:run
```

Si `ADMIN_PASSWORD` está vacío, no se crea ninguna cuenta administrativa y las rutas `/api/admin/**` permanecen inaccesibles. No uses la contraseña de demostración de PostgreSQL como contraseña de administrador.

Rutas principales:
- `POST /api/chat`: recibe `mensaje`, `historial` (hasta 12 turnos), `seccion`, `moneda`, `presupuesto` e `idsConjunto`; devuelve `respuesta` generada por Gemini con contexto de conversación, prendas recuperadas y el look seleccionado.
- `POST /api/cesta/completar`: recibir los IDs de la cesta y un perfil de preferencias; conserva los productos elegidos y propone prendas principales o accesorios faltantes dentro del presupuesto y stock.
- `GET /api/admin/productos`: listar productos.
- `GET /api/admin/productos/{id}`: consultar ficha completa.
- `POST /api/admin/productos`: crear producto con colores, variantes, medidas y etiquetas.
- `PUT /api/admin/productos/{id}`: reemplazar la ficha y sus variaciones.
- `DELETE /api/admin/productos/{id}`: eliminar el producto.
- `POST /api/admin/productos/{id}/imagenes`: subir una imagen PNG/JPEG (máximo 8 MB).
- `GET /api/admin/productos/{id}/imagenes`: listar fotografías.
- `GET /media/{id}`: servir una fotografía guardada localmente.
- `DELETE /api/admin/imagenes/{id}`: eliminar una fotografía.

El panel permite registrar múltiples colores y, dentro de cada color, múltiples tallas con SKU, precio, moneda, stock y medidas; también permite editar esas combinaciones. Los vestidos se pueden seleccionar en la cesta manual, pero no se combinan con camisas ni pantalones. La búsqueda filtra por moneda COP o EUR para no comparar importes de monedas distintas. Las imágenes se guardan bajo `.stylist/uploads` (o `STYLIST_UPLOAD_DIR`), esa carpeta está excluida de Git y la fotografía principal se muestra en el catálogo y en las recomendaciones. Haz copias de seguridad de esa carpeta junto con la base de datos. En producción, sirve el panel exclusivamente mediante HTTPS.

## Configurar Gemini

Define `GEMINI_API_KEY` en las variables de entorno del proceso que ejecuta Spring Boot. Opcionalmente puedes configurar:

| Variable | Valor predeterminado |
| --- | --- |
| `GEMINI_EMBEDDING_MODEL` | `gemini-embedding-001` |
| `GEMINI_CHAT_MODEL` | `gemini-3.5-flash-lite` |

El modelo de embeddings debe admitir las tareas de recuperación utilizadas por el cliente y generar vectores de 768 dimensiones. Sin una clave válida, las recomendaciones basadas en reglas y términos siguen disponibles, pero el chat conversacional y la búsqueda semántica con Gemini no estarán disponibles.

## Arquitectura

| Paquete | Responsabilidad |
| --- | --- |
| `controller` | Endpoints HTTP. |
| `dto/request`, `dto/response` | Datos de entrada y salida de la API. |
| `service`, `service/impl` | Reglas de catálogo, búsqueda y recomendación. |
| `repository` | Consultas PostgreSQL mediante JDBC. |
| `model` | Modelos de prendas y embeddings. |
| `mapper` | Conversión del modelo a DTO. |
| `integration` | Cliente REST de Gemini. |
| `config`, `exception` | Inicialización y manejo de errores. |
| `src/main/resources/static` | Interfaz web actual. |

## Búsqueda híbrida

La recomendación combina dos mecanismos independientes:

1. **Búsqueda semántica:** Gemini genera embeddings para las descripciones de las prendas y para la consulta. Se almacenan en columnas `vector(768)` y PostgreSQL calcula similitud coseno con el operador `<=>`.
2. **Búsqueda por términos:** el motor inspirado en el ejercicio de clase normaliza el texto, elimina stopwords, construye el vocabulario de la consulta y del catálogo, cuenta frecuencias y compara vectores mediante coseno.

Cuando Gemini está disponible, las puntuaciones se combinan dando un 70 % a la similitud semántica y un 30 % a la similitud por términos. Los productos heredados usan la tabla `embedding`; el catálogo normalizado genera un embedding por variación de color y lo guarda en `product_embeddings`, compartiendo esa señal semántica entre sus tallas. Si una ficha todavía no tiene vector, conserva la puntuación léxica. Si Gemini no está configurado o falla temporalmente, la recomendación puede continuar con el motor léxico y las reglas Java.

Los filtros duros —stock, presupuesto, sección, material y medidas— se aplican antes de ordenar las coincidencias. Gemini no determina el stock ni inventa atributos de las fichas.

## Esquema de datos en evolución

El esquema conserva temporalmente `inventario`, `embedding` y `opinion` para que el recomendador actual siga funcionando mientras se incorpora el catálogo normalizado:

- `products`: información general de cada prenda.
- `product_colorways`: colores y patrones disponibles.
- `product_variants`: SKU, talla, precio y stock por variante.
- `variant_measurements`: medidas de la prenda por talla.
- `product_images`: rutas de fotografías asociadas al producto.
- `product_embeddings`: vectores semánticos de las variaciones de color.
- `app_user` y `user_profile`: cuentas, credenciales cifradas y preferencias personales persistentes.

Las tablas nuevas del catálogo están conectadas a la API de administración. Las cuentas de cliente también están implementadas: el registro almacena contraseñas con BCrypt, el inicio de sesión utiliza una sesión del servidor y cada cliente puede guardar su perfil en `user_profile`. El perfil admite medidas corporales, tallas habituales diferenciadas para la parte superior y la inferior, tipo de cuerpo, tono y subtono de piel, estación de colorimetría, colores preferidos y evitados, estilos, prendas que evita, ajuste y presupuesto con su moneda.

Rutas de cuenta:
- `POST /api/auth/registro`: crear una cuenta.
- `POST /api/auth/login`: iniciar sesión.
- `GET /api/auth/me`: consultar la sesión actual.
- `POST /api/auth/logout`: cerrar sesión.
- `GET /api/perfil`: recuperar el perfil del usuario autenticado.
- `PUT /api/perfil`: guardar o actualizar el perfil del usuario autenticado.

La interfaz permite consultar el clima actual como señal opcional para las recomendaciones. Solo se solicita la ubicación cuando la persona pulsa `Usar clima de mi ubicación`; las coordenadas se consultan con el servicio público Open-Meteo y no se guardan en el perfil ni en la base de datos. La ubicación requiere permiso del navegador y un contexto seguro (HTTPS o localhost).

## Alcance y seguridad

Este repositorio es un prototipo académico. No utiliza el catálogo real, el stock ni los sistemas internos de Zara. Los datos corporales y de colorimetría son opcionales y no deben utilizarse como restricciones absolutas. No se deben subir claves API, contraseñas ni fotografías privadas al repositorio.
