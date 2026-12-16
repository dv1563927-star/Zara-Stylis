package stylist;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.system.ApplicationHome;

import java.util.Map;

@SpringBootApplication
public class StylistApplication {
    public static void main(String[] args) {
        var app = new SpringApplication(StylistApplication.class);
        var source = new ApplicationHome(StylistApplication.class).getSource();
        boolean local = source != null && source.isDirectory();
        app.setDefaultProperties(Map.of("stylist.open-browser", local));
        app.run(args);
    }
}
