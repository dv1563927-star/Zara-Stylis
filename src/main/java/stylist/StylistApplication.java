package stylist;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.system.ApplicationHome;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;

@SpringBootApplication
public class StylistApplication {
    public static void main(String[] args) {
        var app = new SpringApplication(StylistApplication.class);
        var source = new ApplicationHome(StylistApplication.class).getSource();
        boolean local = source != null && source.isDirectory() && Files.isRegularFile(Path.of("compose.yaml"));
        boolean external = !System.getenv().getOrDefault("DB_URL", "").isBlank()
                || System.getenv("SPRING_DATASOURCE_URL") != null;
        app.setDefaultProperties(Map.of(
                "spring.docker.compose.enabled", local && !external,
                "stylist.open-browser", local));
        app.run(args);
    }
}
