package com.example.habito_service.exception;

import com.fasterxml.jackson.annotation.JsonFormat;
import org.springframework.http.HttpStatus;

import java.time.LocalDateTime;
import java.util.Map;

public record ErrorResponse(@JsonFormat(pattern = "dd/MM/yyyy - HH:mm") LocalDateTime timestamp,
                            int status, String error, String message,
                            Map<String, String> errors) {
    public static ErrorResponse of(HttpStatus status, String message) {
        return new ErrorResponse(LocalDateTime.now(), status.value(), status.getReasonPhrase(), message, Map.of());
    }

    public static ErrorResponse unauthorized() {
        return of(HttpStatus.UNAUTHORIZED, "Sessão inválida ou expirada.");
    }
}
