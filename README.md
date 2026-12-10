# Zara AI Stylist

Prototipo académico de un asistente de outfits. Usa Java 17+, Spring Boot, HTML, CSS, JavaScript y MySQL 8.4. El catálogo simulado contiene 120 filas del CSV proporcionado, una talla por referencia. Las fotos son ilustraciones generadas por categoría. El prototipo estima el ajuste por comparación de medidas y trabaja como invitado. La aplicación no gestiona pagos ni inventario de Zara.

## Ejecutar localmente

Requiere Java 17 o posterior, Maven 3.9+ y Docker Compose.

1. Iniciar MySQL.

   ```sh
   docker compose up -d --wait
   ```

2. Configurar `GEMINI_API_KEY` como variable de entorno del servidor para habilitar la búsqueda semántica y las explicaciones generadas. Si la variable está vacía o la API falla, el recomendador usa reglas del catálogo.
3. Iniciar la aplicación.

   ```sh
   mvn spring-boot:run
   ```

4. Abrir `http://localhost:3000`.

Spring inicializa las tablas e importa el CSV al arrancar con el inventario vacío. Las credenciales de Compose son para la base de datos local de demostración. Para otra instalación, configurar `DB_URL`, `DB_USER`, `DB_PASSWORD` y, si es necesario, `PORT`. Los modelos configurables son `GEMINI_EMBEDDING_MODEL` y `GEMINI_CHAT_MODEL`. La aplicación espera que el modelo de embeddings admita las tareas de recuperación y vectores de 768 dimensiones.

## Arquitectura en capas

La estructura de paquetes sigue el patrón de [LogiTrack](https://github.com/dv1563927-star/LogiTrack).

| Paquete | Responsabilidad |
| --- | --- |
| `controller` | Recibe las peticiones HTTP y delega en las interfaces de servicio. |
| `dto/request`, `dto/response` | Definen los datos de entrada y salida de la API. |
| `service`, `service/impl` | Contienen los contratos de servicio y la lógica de catálogo, búsqueda y recomendación. |
| `repository` | Ejecuta las consultas y escrituras en MySQL mediante JDBC. |
| `model` | Representa las prendas y los embeddings almacenados. |
| `mapper` | Convierte prendas del modelo a respuestas de la API. |
| `integration` | Gestiona la comunicación con Gemini y las solicitudes de generación y embeddings. |
| `config`, `exception` | Inicializan el catálogo y traducen errores a respuestas HTTP. |

El flujo de una solicitud es `controller → service → repository → MySQL`. La búsqueda semántica también usa el cliente de Gemini. HTML, CSS y JavaScript se sirven desde `src/main/resources/static`.

## Cómo se produce una propuesta

- Spring Boot interpreta el presupuesto y las exclusiones habituales en español y aplica filtros de inventario, sección, composición y medidas. Los controles del formulario permiten fijar esas condiciones de manera explícita.
- Gemini vectoriza la descripción de las prendas candidatas y la solicitud de estilo. MySQL guarda los vectores por referencia y modelo. Java compara su similitud coseno.
- Java combina una prenda superior y otra inferior, o selecciona un vestido. Según el presupuesto puede agregar un bolso o una capa exterior. La puntuación incorpora ocasión, ajuste, coincidencia semántica y colores.
- El cambio de prenda conserva las demás piezas. El botón de disponibilidad vuelve a leer precio y stock de MySQL.
- A Gemini se le envían descripciones del catálogo y texto de estilo. Las medidas introducidas en los campos del formulario se procesan en Java. El perfil solo se guarda en el navegador si se activa la casilla correspondiente. Las valoraciones se registran en MySQL sin un perfil asociado.

## Guion de demostración

1. Generar un conjunto para una entrevista por menos de 100 € y excluir el negro. Revisar el total, colores y referencias.
2. Introducir pecho, cintura y cadera. Abrir la ficha de una prenda para ver las medidas del catálogo y la estimación de talla.
3. Reemplazar una pieza y verificar disponibilidad. Comprobar que las demás prendas se conservan.
4. Abrir el catálogo, desactivar «Solo disponibles» y revisar una referencia agotada.
5. Elegir un límite de 1 € y comprobar que se informa que no hay coincidencias.
