package com.example.notification_service.security;

import com.auth0.jwt.JWT;
import com.auth0.jwt.JWTVerifier;
import com.auth0.jwt.algorithms.Algorithm;
import com.auth0.jwt.exceptions.JWTVerificationException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

@Service
public class TokenService {
    private final JWTVerifier verifier;
    private final JdbcTemplate jdbc;

    public TokenService(@Value("${jwt.secret}") String secret, @Value("${jwt.issuer}") String issuer, JdbcTemplate jdbc) {
        this.verifier = JWT.require(Algorithm.HMAC256(secret)).withIssuer(issuer).withClaimPresence("exp").build();
        this.jdbc = jdbc;
    }

    public Optional<UUID> validateToken(String token) {
        try {
            var jwt = verifier.verify(token);
            if (jwt.getSubject() == null || jwt.getId() == null || jwt.getExpiresAt() == null) {
                return Optional.empty();
            }
            UUID usuarioId = UUID.fromString(jwt.getSubject());
            UUID sessaoId = UUID.fromString(jwt.getId());
            // A FK com exclusão em cascata também invalida as sessões de uma conta removida.
            Boolean ativa = jdbc.queryForObject("""
                    SELECT EXISTS (SELECT 1 FROM sessoes
                        WHERE id = UUID_TO_BIN(?) AND usuario_id = UUID_TO_BIN(?) AND expira_em > ?)
                    """, Boolean.class, sessaoId.toString(), usuarioId.toString(), Instant.now().getEpochSecond());
            return Boolean.TRUE.equals(ativa) ? Optional.of(usuarioId) : Optional.empty();
        } catch (JWTVerificationException | IllegalArgumentException invalid) {
            return Optional.empty();
        }
    }
}
