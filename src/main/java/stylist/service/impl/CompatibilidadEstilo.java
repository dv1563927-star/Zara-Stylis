package stylist.service.impl;

import org.springframework.stereotype.Component;
import stylist.dto.request.PerfilDtoRequest;
import stylist.dto.response.CompatibilidadDtoResponse;
import stylist.model.Prenda;

import java.text.Normalizer;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Calcula compatibilidad explicable con datos del perfil y del catálogo.
 * No utiliza Gemini para inventar porcentajes: cada criterio se obtiene de reglas medibles.
 */
@Component
class CompatibilidadEstilo {
    private static final Set<String> NEUTROS = Set.of(
        "negro", "blanco", "crema", "crudo", "marfil", "gris", "arena", "chocolate", "azul marino"
    );
    private static final Map<String, List<String>> PALETAS = Map.of(
        "primavera", List.of("coral", "durazno", "melocoton", "camel", "crema", "marfil", "turquesa", "menta", "verde claro", "amarillo"),
        "verano", List.of("azul claro", "celeste", "rosa palo", "rosa empolvado", "lavanda", "lila", "gris", "azul suave", "malva", "vino suave"),
        "otono", List.of("oliva", "verde oliva", "mostaza", "terracota", "oxido", "teja", "chocolate", "camel", "canela", "beige"),
        "invierno", List.of("negro", "blanco", "azul marino", "esmeralda", "fucsia", "borgona", "burdeos", "rojo", "morado", "azul electrico")
    );
    private static final Map<String, List<String>> OCASIONES = Map.of(
        "trabajo", List.of("blazer", "camisa", "popelin", "sastre", "chino", "midi", "pinzas", "recto"),
        "fin de semana", List.of("vaquero", "algodon", "camiseta", "polo", "denim", "punto", "mochila", "cazadora"),
        "evento", List.of("saten", "vestido", "blazer", "drapeado", "midi", "blusa", "lino", "bolso"),
        "viaje", List.of("mochila", "amplia", "algodon", "cazadora", "sudadera", "recto", "bandolera")
    );

    CompatibilidadDtoResponse calcular(PerfilDtoRequest perfil, List<Prenda> prendas,
                                        Map<Integer, Double> afinidades) {
        Integer color = promedio(prendas.stream().map(p -> color(p, perfil)).toList());
        Integer estilo = promedio(prendas.stream().map(p -> estilo(p, perfil, afinidades)).toList());
        Integer medidas = promedio(prendas.stream().map(p -> medidas(p, perfil)).toList());
        Integer ocasion = promedio(prendas.stream().map(p -> ocasion(p, perfil)).toList());

        double suma = 0;
        int pesos = 0;
        if (color != null) { suma += color * 25; pesos += 25; }
        if (estilo != null) { suma += estilo * 30; pesos += 30; }
        if (medidas != null) { suma += medidas * 30; pesos += 30; }
        if (ocasion != null) { suma += ocasion * 15; pesos += 15; }
        int aplicados = (color == null ? 0 : 1) + (estilo == null ? 0 : 1)
            + (medidas == null ? 0 : 1) + (ocasion == null ? 0 : 1);
        Integer general = pesos == 0 || aplicados < 2 ? null : (int) Math.round(suma / pesos);
        String resumen = general == null
            ? "Completa tu perfil y preferencias para calcular la compatibilidad."
            : "Resultado basado en " + aplicados + " de 4 criterios. Los criterios sin información suficiente no se incluyen.";
        return new CompatibilidadDtoResponse(general, color, estilo, medidas, ocasion, resumen);
    }

    private Integer color(Prenda prenda, PerfilDtoRequest perfil) {
        String temporada = campo(perfil.solicitud(), "Colorimetría");
        String preferidos = campo(perfil.solicitud(), "Colores preferidos");
        String color = normal(prenda.color());
        if (color.isBlank()) return null;
        if (!temporada.isBlank()) {
            List<String> paleta = PALETAS.get(normal(temporada));
            if (paleta == null) return null;
            if (contiene(color, paleta)) return 100;
            if (NEUTROS.contains(color)) return 82;
            return 48;
        }
        String subtono = normal(campo(perfil.solicitud(), "Subtono"));
        if (subtono.equals("calido") || subtono.equals("frio")) {
            List<String> paleta = subtono.equals("calido")
                ? List.of("coral", "durazno", "melocoton", "camel", "mostaza", "oliva", "terracota", "chocolate", "crema")
                : List.of("azul", "celeste", "lavanda", "lila", "rosa", "malva", "gris", "esmeralda", "fucsia", "borgona");
            if (contiene(color, paleta)) return 95;
            if (NEUTROS.contains(color)) return 80;
            return 52;
        }
        if (subtono.equals("neutro") && NEUTROS.contains(color)) return 90;
        if (!preferidos.isBlank()) {
            List<String> colores = Arrays.stream(preferidos.split("[,;/]"))
                .map(CompatibilidadEstilo::normal).filter(s -> !s.isBlank()).toList();
            if (colores.isEmpty()) return null;
            return colores.stream().anyMatch(c -> color.contains(c) || c.contains(color)) ? 100
                : NEUTROS.contains(color) ? 78 : 45;
        }
        return null;
    }

    private Integer estilo(Prenda prenda, PerfilDtoRequest perfil, Map<Integer, Double> afinidades) {
        String favoritos = campo(perfil.solicitud(), "Estilos preferidos");
        String solicitud = perfil.solicitud() == null ? "" : perfil.solicitud().split("\\.", 2)[0].strip();
        boolean hayPreferencia = !favoritos.isBlank() || !solicitud.isBlank() && !solicitud.contains(":");
        if (!hayPreferencia || afinidades == null || !afinidades.containsKey(prenda.id())) return null;
        double valor = Math.max(0, Math.min(1, afinidades.get(prenda.id())));
        return (int) Math.round(valor * 100);
    }

    private Integer medidas(Prenda prenda, PerfilDtoRequest perfil) {
        List<Integer> puntuaciones = new ArrayList<>();
        boolean superior = prenda.tipo().equals("Superior");
        boolean inferior = prenda.tipo().equals("Inferior");
        if (superior || inferior) {
            agregarMedida(puntuaciones, prenda.pecho(), superior ? perfil.pecho() : null, perfil.ajuste());
            agregarMedida(puntuaciones, prenda.cintura(), perfil.cintura(), perfil.ajuste());
            agregarMedida(puntuaciones, prenda.cadera(), perfil.cadera(), perfil.ajuste());
        }
        if (puntuaciones.isEmpty()) return null;
        return promedio(puntuaciones);
    }

    private void agregarMedida(List<Integer> resultados, Integer medidaPrenda, Integer medidaPersona, String ajuste) {
        if (medidaPrenda == null || medidaPersona == null) return;
        int holgura = medidaPrenda - medidaPersona;
        int objetivo = switch (normal(ajuste)) {
            case "ajustado" -> 3;
            case "holgado" -> 12;
            default -> 6;
        };
        double puntos = 100 - Math.abs(holgura - objetivo) * 5.0;
        if (holgura < 0) puntos += holgura * 10.0;
        resultados.add((int) Math.round(Math.max(0, Math.min(100, puntos))));
    }

    private Integer ocasion(Prenda prenda, PerfilDtoRequest perfil) {
        String ocasion = normal(perfil.ocasion());
        List<String> terminos = OCASIONES.get(ocasion);
        if (terminos == null) return null;
        String ficha = normal(prenda.descripcion());
        long coincidencias = terminos.stream().filter(ficha::contains).count();
        return (int) Math.round(Math.min(100, coincidencias * 35.0));
    }

    private String campo(String texto, String nombre) {
        if (texto == null) return "";
        Matcher matcher = Pattern.compile("(?i)" + Pattern.quote(nombre) + "\\s*:\\s*([^.;]+)").matcher(texto);
        return matcher.find() ? matcher.group(1).strip() : "";
    }

    private boolean contiene(String color, List<String> opciones) {
        return opciones.stream().map(CompatibilidadEstilo::normal)
            .anyMatch(opcion -> color.contains(opcion) || opcion.contains(color));
    }

    private Integer promedio(List<Integer> valores) {
        List<Integer> disponibles = valores.stream().filter(Objects::nonNull).toList();
        if (disponibles.isEmpty()) return null;
        return (int) Math.round(disponibles.stream().mapToInt(Integer::intValue).average().orElse(0));
    }

    private static String normal(String texto) {
        return texto == null ? "" : Normalizer.normalize(texto.toLowerCase(Locale.ROOT), Normalizer.Form.NFD)
            .replaceAll("\\p{M}+", "").strip();
    }
}
