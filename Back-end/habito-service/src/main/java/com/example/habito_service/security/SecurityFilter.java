package com.example.habito_service.security;

import com.example.habito_service.repositories.UsuarioRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.UUID;

@Component
public class SecurityFilter extends OncePerRequestFilter {

    private final TokenService tokenService;
    private final UsuarioRepository usuarioRepository;
    private final TokenBlacklistService tokenBlacklistService;

    public SecurityFilter(
            TokenService tokenService,
            UsuarioRepository usuarioRepository,
            TokenBlacklistService tokenBlacklistService
    ) {
        this.tokenService = tokenService;
        this.usuarioRepository = usuarioRepository;
        this.tokenBlacklistService = tokenBlacklistService;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {

        String token = recoverToken(request);

        if (token != null && !tokenBlacklistService.isBlacklisted(token)) {
            String subject = tokenService.validateToken(token);
            if (subject != null && !subject.isBlank()) {
                try {
                    usuarioRepository.findById(UUID.fromString(subject)).ifPresent(usuario ->
                            SecurityContextHolder.getContext().setAuthentication(
                                    new UsernamePasswordAuthenticationToken(usuario.getId(), null, usuario.getAuthorities())));
                } catch (IllegalArgumentException invalidSubject) {
                    // Sem autenticação, o Spring envia 401 nas rotas privadas.
                }
            }
        }

        filterChain.doFilter(request, response);
    }

    private String recoverToken(HttpServletRequest request) {
        var authHeader = request.getHeader("Authorization");
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            return null;
        }
        return authHeader.substring(7);
    }
}
