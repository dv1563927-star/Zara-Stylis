package stylist.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.DisabledIfSystemProperty;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.jdbc.core.JdbcTemplate;
import stylist.model.EmbeddingPrenda;
import stylist.repository.CatalogoRepository;
import stylist.repository.EmbeddingRepository;

import java.nio.file.Path;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

class PostgresLocalTest {
    @Test
    @DisabledIfSystemProperty(named = "user.name", matches = "root", disabledReason = "initdb requiere un usuario sin privilegios")
    void conservaCatalogoYCalculaSimilitudTrasReiniciar(@TempDir Path dir) throws Exception {
        var local = new PostgresLocal();
        double[] a = new double[768];
        double[] b = new double[768];
        a[0] = 1;
        b[1] = 1;
        for (int arranque = 0; arranque < 2; arranque++) {
            try (var postgres = local.postgres(dir); var pool = local.dataSource(postgres)) {
                local.localSchema(pool).afterPropertiesSet();
                var db = new JdbcTemplate(pool);
                new CatalogoInitializer(new CatalogoRepository(db)).run(null);
                assertEquals(120, db.queryForObject("SELECT count(*) FROM inventario", Integer.class));
                var repo = new EmbeddingRepository(db, new ObjectMapper());
                if (arranque == 0) {
                    repo.guardar("test", List.of(new EmbeddingPrenda(1, "A", a), new EmbeddingPrenda(2, "B", b)));
                }
                var scores = repo.buscarPorSimilitud("test", a, List.of(1, 2));
                assertEquals(1.0, scores.get(1), 1e-6);
                assertEquals(0.0, scores.get(2), 1e-6);
            }
        }
    }
}
