package com.example.habito_service.repositories;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;

import com.example.habito_service.models.HabitoConcluido;

public interface HabitoConcluidoRepository extends Repository<HabitoConcluido, UUID> {

    List<HabitoConcluido> findByHabitoIdAndDateBetweenOrderByDate(UUID habitoId, LocalDate inicio, LocalDate fim);

    interface RegistroHoje {
        UUID getHabitoId();
        HabitoConcluido getRegistro();
    }

    @Query("""
            select r.habito.id as habitoId, r as registro
            from HabitoConcluido r
            where r.habito.usuario.id = :usuarioId and r.date = :hoje
            """)
    List<RegistroHoje> registrosHoje(UUID usuarioId, LocalDate hoje);

    // Equivalente a HabitoConcluido.atingiuMeta(), usando a configuração salva no dia.
    String META_ATINGIDA = """
            and (r.tipo = SIM_NAO or (r.metaValor > 0 and r.valor >= r.metaValor))
            """;

    interface TotaisHabito {
        UUID getHabitoId();
        int getSequencia();
        long getSemana();
    }

    // Sem lacunas, a posição de cada conclusão (1, 2, ...) é a distância até hoje + 1.
    // Depois do primeiro dia ausente, todas as posições ficam abaixo dessa distância.
    @Query("""
            select d.habitoId as habitoId,
                   sum(case when d.posicao = d.distancia + 1 then 1 else 0 end) as sequencia,
                   sum(case when d.dia >= :segunda then 1 else 0 end) as semana
            from (
                select r.habito.id as habitoId, r.date as dia,
                       timestampdiff(day, r.date, cast(:hoje as LocalDate)) as distancia,
                       row_number() over (partition by r.habito.id order by r.date desc) as posicao
                from HabitoConcluido r
                where r.habito.usuario.id = :usuarioId and r.date <= :hoje
            """ + META_ATINGIDA + """
            ) d group by d.habitoId
            """)
    List<TotaisHabito> totaisPorHabito(UUID usuarioId, LocalDate hoje, LocalDate segunda);

    interface TotalDia {
        LocalDate getDia();
        int getTotal();
    }

    @Query("""
            select r.date as dia, count(r) as total
            from HabitoConcluido r
            where r.habito.usuario.id = :usuarioId and r.date between :inicio and :fim
            """ + META_ATINGIDA + " group by r.date")
    List<TotalDia> totaisPorDia(UUID usuarioId, LocalDate inicio, LocalDate fim);
}
