package com.example.habito_service.security;

import com.auth0.jwt.JWT;
import com.auth0.jwt.JWTVerifier;
import com.auth0.jwt.algorithms.Algorithm;
import com.auth0.jwt.exceptions.JWTVerificationException;
import com.example.habito_service.models.Sessao;
import com.example.habito_service.models.Usuario;
import com.example.habito_service.repositories.SessaoRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;
import java.util.UUID;

@Service
public class TokenService {
    public record SessaoAutenticada(UUID usuarioId, UUID sessaoId) {}

    private final Algorithm algorithm;
    private final JWTVerifier verifier;
    private final String issuer;
    private final int expirationHours;
    private final Clock clock;
    private final SessaoRepository sessoes;

    public TokenService(@Value("${jwt.secret}") String secret, @Value("${jwt.issuer}") String issuer,
                        @Value("${jwt.expiration-hours}") int expirationHours, Clock clock, SessaoRepository sessoes) {
        this.algorithm = Algorithm.HMAC256(secret);
        this.issuer = issuer;
        this.expirationHours = expirationHours;
        this.clock = clock;
        this.sessoes = sessoes;
        var verification = JWT.require(algorithm).withIssuer(issuer).withClaimPresence("exp");
        // Na versão 4.4, só BaseVerification expõe a sobrecarga que recebe Clock.
        this.verifier = ((JWTVerifier.BaseVerification) verification).build(clock);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public String generateToken(Usuario usuario) {
        Instant agora = clock.instant().truncatedTo(ChronoUnit.SECONDS);
        Instant fim = agora.plus(expirationHours, ChronoUnit.HOURS);
        sessoes.removerExpiradas(agora.getEpochSecond());
        var sessao = sessoes.save(new Sessao(usuario, fim.getEpochSecond()));
        return JWT.create()
                .withIssuer(issuer)
                .withSubject(usuario.getId().toString())
                .withJWTId(sessao.getId().toString())
                .withIssuedAt(agora)
                .withExpiresAt(fim)
                .sign(algorithm);
    }

    public Optional<SessaoAutenticada> validateToken(String token) {
        try {
            var jwt = verifier.verify(token);
            if (jwt.getSubject() == null || jwt.getId() == null || jwt.getExpiresAt() == null) {
                return Optional.empty();
            }
            UUID usuarioId = UUID.fromString(jwt.getSubject());
            UUID sessaoId = UUID.fromString(jwt.getId());
            if (!sessoes.existsByIdAndUsuarioIdAndExpiraEmGreaterThan(sessaoId, usuarioId, clock.instant().getEpochSecond())) {
                return Optional.empty();
            }
            return Optional.of(new SessaoAutenticada(usuarioId, sessaoId));
        } catch (JWTVerificationException | IllegalArgumentException invalid) {
            return Optional.empty();
        }
    }

    public void revogar(SessaoAutenticada sessao) {
        sessoes.deleteById(sessao.sessaoId());
    }
}
