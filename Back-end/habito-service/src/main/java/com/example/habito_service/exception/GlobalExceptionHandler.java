package com.example.habito_service.exception;

import com.example.habito_service.services.HabitoService.HabitoNotFoundException;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

import java.time.LocalDateTime;
import java.time.format.DateTimeParseException;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.NoSuchElementException;

@RestControllerAdvice
public class GlobalExceptionHandler {
    private ResponseEntity<ErrorResponse> error(HttpStatus status, String message) {
        return ResponseEntity.status(status).body(ErrorResponse.of(status, message));
    }

    @ExceptionHandler({EntityNotFoundException.class, NoSuchElementException.class, HabitoNotFoundException.class})
    public ResponseEntity<ErrorResponse> notFound() {
        return error(HttpStatus.NOT_FOUND, "Recurso não encontrado.");
    }

    @ExceptionHandler({IllegalArgumentException.class, HttpMessageNotReadableException.class,
            MethodArgumentTypeMismatchException.class, DateTimeParseException.class})
    public ResponseEntity<ErrorResponse> badRequest() {
        return error(HttpStatus.BAD_REQUEST, "Dados inválidos.");
    }

    @ExceptionHandler(InvalidCredentialsException.class)
    public ResponseEntity<ErrorResponse> invalidCredentials() {
        return error(HttpStatus.UNAUTHORIZED, "E-mail, telefone ou senha incorretos.");
    }

    @ExceptionHandler(TokenNotFoundException.class)
    public ResponseEntity<ErrorResponse> unauthorized() {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(ErrorResponse.unauthorized());
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ErrorResponse> forbidden() {
        return error(HttpStatus.FORBIDDEN, "Acesso negado.");
    }

    @ExceptionHandler(UserAlreadyExistsException.class)
    public ResponseEntity<ErrorResponse> duplicateContact() {
        return error(HttpStatus.CONFLICT, "E-mail ou telefone já cadastrado.");
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<ErrorResponse> conflict() {
        return error(HttpStatus.CONFLICT, "Os dados informados entram em conflito com um registro existente.");
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErrorResponse> validation(MethodArgumentNotValidException ex) {
        Map<String, String> errors = new LinkedHashMap<>();
        ex.getFieldErrors().forEach(field -> errors.putIfAbsent(field.getField(), field.getDefaultMessage()));
        return ResponseEntity.badRequest().body(new ErrorResponse(LocalDateTime.now(), 400,
                HttpStatus.BAD_REQUEST.getReasonPhrase(), "Dados inválidos.", errors));
    }

    @ExceptionHandler(org.springframework.web.server.ResponseStatusException.class)
    public ResponseEntity<ErrorResponse> precondition(org.springframework.web.server.ResponseStatusException ex) {
        return switch (ex.getStatusCode().value()) {
            case 409 -> error(HttpStatus.CONFLICT, ex.getReason());
            case 412 -> error(HttpStatus.PRECONDITION_FAILED, ex.getReason() != null ? ex.getReason()
                    : "O perfil mudou. Recarregue os dados antes de salvar.");
            case 428 -> error(HttpStatus.PRECONDITION_REQUIRED, ex.getReason() != null ? ex.getReason()
                    : "Consulte a versão atual do perfil antes de editar.");
            default -> unexpected(ex);
        };
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErrorResponse> unexpected(Exception ex) {
        if (ex instanceof org.springframework.web.ErrorResponse webError
                && webError.getStatusCode().is4xxClientError()) {
            return error(HttpStatus.valueOf(webError.getStatusCode().value()), "Solicitação inválida.");
        }
        return error(HttpStatus.INTERNAL_SERVER_ERROR, "Erro interno do servidor. Tente novamente.");
    }
}
