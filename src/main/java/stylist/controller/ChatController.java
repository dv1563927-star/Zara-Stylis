package stylist.controller;

import org.springframework.web.bind.annotation.*;
import stylist.dto.request.ChatDtoRequest;
import stylist.dto.response.ChatDtoResponse;
import stylist.service.impl.AsistenteChatService;

@RestController
@RequestMapping("/api")
public class ChatController {
    private final AsistenteChatService asistente;

    public ChatController(AsistenteChatService asistente) {
        this.asistente = asistente;
    }

    @PostMapping("/chat")
    public ChatDtoResponse conversar(@RequestBody ChatDtoRequest request) {
        return asistente.responder(request);
    }
}
