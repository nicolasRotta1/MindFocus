package com.example.habito_service.controllers;

import com.example.habito_service.dto.AuthResponse;
import com.example.habito_service.dto.LoginRequest;
import com.example.habito_service.dto.RegisterRequest;
import com.example.habito_service.services.AuthService;
import com.example.habito_service.security.TokenService.SessaoAutenticada;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
@CrossOrigin(origins = "*")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    public ResponseEntity<String> register(@Valid @RequestBody RegisterRequest dto) {
        return ResponseEntity.ok(authService.register(dto));
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest dto) {
        return ResponseEntity.ok(new AuthResponse(authService.login(dto)));
    }

    @PostMapping("/logout")
    public ResponseEntity<String> logout(@AuthenticationPrincipal SessaoAutenticada sessao) {
        return ResponseEntity.ok(authService.logout(sessao));
    }
}
