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
            where r.habito.usuario.id = :usuarioId and r.date >= :hoje
            """)
    List<RegistroHoje> registrosHoje(UUID usuarioId, LocalDate hoje);

    // Equivalente a HabitoConcluido.atingiuMeta(), usando a configuração salva no dia.
    String META_ATINGIDA = "(r.tipo = SIM_NAO or (r.metaValor > 0 and r.valor >= r.metaValor))";

    interface TotaisHabito {
        UUID getHabitoId();
        int getSequencia();
        long getSemana();
    }

    // A posição coincide com a distância em períodos + 1 até a primeira lacuna.
    // Uma troca de frequência inicia outra sequência, sem apagar as conclusões anteriores.
    @Query("""
            select d.habitoId as habitoId,
                   sum(case when d.posicao = d.distancia + 1 then 1 else 0 end) as sequencia,
                   sum(case when d.dia >= :segunda then 1 else 0 end) as semana
            from (
                select r.habito.id as habitoId, r.date as dia,
                       case
                           when r.date < h.frequenciaDesde then -1
                           when h.frequencia = SEMANAL then timestampdiff(week, r.date, cast(:domingo as LocalDate))
                           when h.frequencia = MENSAL then
                               (year(cast(:hoje as LocalDate)) - year(r.date)) * 12
                               + month(cast(:hoje as LocalDate)) - month(r.date)
                           else timestampdiff(day, r.date, cast(:hoje as LocalDate))
                       end as distancia,
                       row_number() over (partition by r.habito.id order by r.date desc) as posicao
                from HabitoConcluido r join r.habito h
                where h.usuario.id = :usuarioId
            """ + " and " + META_ATINGIDA + "\n" + """
            ) d group by d.habitoId
            """)
    List<TotaisHabito> totaisPorHabito(UUID usuarioId, LocalDate hoje, LocalDate segunda, LocalDate domingo);

    interface TotalDia {
        LocalDate getDia();
        int getConcluidos();
        int getComProgresso();
    }

    @Query("select r.date as dia, sum(case when " + META_ATINGIDA + " then 1 else 0 end) as concluidos, " + """
            sum(case when r.tipo = SIM_NAO or r.valor > 0 then 1 else 0 end) as comProgresso
            from HabitoConcluido r
            where r.habito.usuario.id = :usuarioId and r.date between :inicio and :fim
              and r.date >= cast(r.habito.criadoEm as LocalDate)
            group by r.date
            """)
    List<TotalDia> totaisPorDia(UUID usuarioId, LocalDate inicio, LocalDate fim);
}
