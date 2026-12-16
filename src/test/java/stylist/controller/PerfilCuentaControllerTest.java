package stylist.controller;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import stylist.service.UsuarioService;

import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class PerfilCuentaControllerTest {
    @Test
    void guardarPerfilRespondeSinContenidoParaQueElClienteNoIntenteLeerJson() throws Exception {
        var usuarios = mock(UsuarioService.class);
        var mvc = MockMvcBuilders.standaloneSetup(new PerfilCuentaController(usuarios)).build();
        mvc.perform(put("/api/perfil").principal(() -> "cliente@example.com")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"estatura\":172}"))
                .andExpect(status().isNoContent())
                .andExpect(content().string(""));
        verify(usuarios).guardarPerfil(eq("cliente@example.com"),
                argThat(perfil -> perfil.estatura().intValue() == 172));
    }
}
