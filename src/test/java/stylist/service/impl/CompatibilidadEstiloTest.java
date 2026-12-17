package stylist.service.impl;

import org.junit.jupiter.api.Test;
import stylist.dto.request.PerfilDtoRequest;
import stylist.model.Prenda;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class CompatibilidadEstiloTest {
    private final CompatibilidadEstilo compatibilidad = new CompatibilidadEstilo();

    @Test
    void calculaCompatibilidadConColorEstiloMedidasYOcasion() {
        var perfil = new PerfilDtoRequest(
            "Estilos preferidos: minimalista. Colorimetría: Invierno. Subtono: Frío.",
            "Trabajo", "Mujer", "Regular", BigDecimal.valueOf(200000),
            94, 80, 100, 165, "M", "M", List.of(), null, 0, "COP"
        );
        var camisa = new Prenda(
            1, "SKU-1", "Camisa minimalista", "Mujer", "Camisa", "Negro", "M", "EU",
            "Algodón", 100, 86, 106, null, null, null, null,
            BigDecimal.valueOf(50000), "COP", 5, "Superior", null, "corte recto", null, null
        );

        var resultado = compatibilidad.calcular(perfil, List.of(camisa), Map.of(1, 0.80));

        assertEquals(100, resultado.colorimetria());
        assertEquals(80, resultado.estilo());
        assertEquals(100, resultado.medidas());
        assertEquals(70, resultado.ocasion());
        assertEquals(90, resultado.general());
    }

    @Test
    void noInventaCompatibilidadDeColorNiMedidasSiFaltanDatos() {
        var perfil = new PerfilDtoRequest(
            "", null, "Mujer", "Regular", BigDecimal.valueOf(200000),
            null, null, null, null, null, null, List.of(), null, 0, "COP"
        );
        var prenda = new Prenda(
            1, "SKU-1", "Bolso", "Mujer", "Bolso", "Negro", "Única", "Única",
            "Poliéster", null, null, null, null, null, null, null,
            BigDecimal.valueOf(50000), "COP", 5, "Accesorio", null, null, null, null
        );

        var resultado = compatibilidad.calcular(perfil, List.of(prenda), Map.of());

        assertNull(resultado.general());
        assertNull(resultado.colorimetria());
        assertNull(resultado.estilo());
        assertNull(resultado.medidas());
        assertNull(resultado.ocasion());
    }
}
