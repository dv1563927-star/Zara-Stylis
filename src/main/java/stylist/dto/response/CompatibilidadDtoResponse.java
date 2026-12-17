package stylist.dto.response;

/**
 * Compatibilidad calculada con reglas deterministas a partir del perfil y las fichas del catálogo.
 * Los criterios nulos no cuentan en el promedio general porque no hay datos suficientes.
 */
public record CompatibilidadDtoResponse(
    Integer general,
    Integer colorimetria,
    Integer estilo,
    Integer medidas,
    Integer ocasion,
    String resumen
) {}
