package com.example.habito_service.repositories;

import com.example.habito_service.models.Sessao;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.UUID;

public interface SessaoRepository extends JpaRepository<Sessao, UUID> {
    boolean existsByIdAndUsuarioIdAndExpiraEmGreaterThan(UUID id, UUID usuarioId, long agora);

    @Modifying
    @Query("delete from Sessao s where s.expiraEm <= :agora")
    void removerExpiradas(@Param("agora") long agora);
}
