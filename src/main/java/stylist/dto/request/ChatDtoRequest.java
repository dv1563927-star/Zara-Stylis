package stylist.dto.request;

import java.math.BigDecimal;
import java.util.List;

public record ChatDtoRequest(
    String mensaje,
    List<TurnoChat> historial,
    String seccion,
    String moneda,
    BigDecimal presupuesto,
    List<Integer> idsConjunto
) {
    public record TurnoChat(String rol, String contenido) {}
}
