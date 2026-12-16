package stylist.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.boot.web.context.WebServerApplicationContext;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.util.Locale;

@Component
@ConditionalOnProperty(name = "stylist.open-browser", havingValue = "true")
public class NavegadorLocal {
    private static final Logger log = LoggerFactory.getLogger(NavegadorLocal.class);

    @EventListener
    public void abrir(ApplicationReadyEvent event) {
        if (!(event.getApplicationContext() instanceof WebServerApplicationContext web)) return;
        String url = "http://localhost:" + web.getWebServer().getPort() + "/";
        log.info("ZaraStyle disponible en {}", url);
        String os = System.getProperty("os.name").toLowerCase(Locale.ROOT);
        ProcessBuilder browser = os.startsWith("windows")
                ? new ProcessBuilder("rundll32.exe", "url.dll,FileProtocolHandler", url)
                : new ProcessBuilder(os.startsWith("mac") ? "open" : "xdg-open", url);
        try {
            browser.inheritIO().start().onExit().thenAccept(process -> {
                if (process.exitValue() != 0) log.warn("Abre manualmente {}", url);
            });
        } catch (IOException | SecurityException e) {
            log.warn("Abre manualmente {} ({})", url, e.getMessage());
        }
    }
}
