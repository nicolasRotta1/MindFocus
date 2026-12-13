package com.example.habito_service.Exception;

import org.springframework.http.HttpStatus;

import java.time.LocalDateTime;
import java.util.Map;

public record ErrorResponse(LocalDateTime timestamp, int status, String error, String message,
                            Map<String, String> errors) {
    public static ErrorResponse of(HttpStatus status, String message) {
        return new ErrorResponse(LocalDateTime.now(), status.value(), status.getReasonPhrase(), message, Map.of());
    }

    public static ErrorResponse unauthorized() {
        return of(HttpStatus.UNAUTHORIZED, "Sessão inválida ou expirada.");
    }
}
