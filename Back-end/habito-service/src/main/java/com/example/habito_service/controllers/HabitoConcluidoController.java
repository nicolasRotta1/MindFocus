package com.example.habito_service.controllers;

import java.time.LocalDate;
import java.util.Map;
import java.util.UUID;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.example.habito_service.dto.HabitoStats;
import com.example.habito_service.dto.ProgressHistoryDTO;
import com.example.habito_service.services.HabitoConcluidoService;
import com.example.habito_service.services.HabitoConcluidoService.Historico;
import com.example.habito_service.services.HabitoConcluidoService.ResumoDia;

@RestController
@RequestMapping("/api/habitos")
@CrossOrigin(origins = "*", allowedHeaders = "*")
public class HabitoConcluidoController {

    private final HabitoConcluidoService concluidoService;

    public HabitoConcluidoController(HabitoConcluidoService concluidoService) {
        this.concluidoService = concluidoService;
    }

    @PostMapping("/{habitoId}/concluir")
    public HabitoConcluidoService.RegistroPeriodo concluirHoje(
            @PathVariable UUID habitoId,
            @RequestHeader(value = "If-Match", required = false) String revisao,
            @RequestParam(required = false) Double valor) {
        return concluidoService.registrarHoje(habitoId, valor, revisao);
    }

    @PostMapping("/{habitoId}/desconcluir")
    public ResponseEntity<?> desconcluirHoje(@PathVariable UUID habitoId,
            @RequestHeader(value = "If-Match", required = false) String revisao) {
        concluidoService.desfazerHoje(habitoId, revisao);
        return ResponseEntity.ok(Map.of(
                "mensagem", "Registro do período atual removido.",
                "habitoId", habitoId,
                "streakAtual", 0
        ));
    }

    @GetMapping("/{habitoId}/concluido-hoje")
    public ResponseEntity<?> estaConcluidoHoje(@PathVariable UUID habitoId) {
        return ResponseEntity.ok(Map.of("concluidoHoje", concluidoService.concluidoHoje(habitoId)));
    }

    @GetMapping("/{habitoId}/stats")
    public HabitoStats stats(@PathVariable UUID habitoId) {
        return concluidoService.habitoStats(habitoId);
    }

    @GetMapping("/{habitoId}/historico")
    public ResponseEntity<?> historico(
            @PathVariable UUID habitoId,
            @RequestParam String de,
            @RequestParam String ate) {

        LocalDate inicio = LocalDate.parse(de);
        LocalDate fim = LocalDate.parse(ate);

        var datas = concluidoService.getHistory(habitoId, inicio, fim);
        return ResponseEntity.ok(Map.of(
                "habitoId", habitoId,
                "periodo", Map.of("de", de, "ate", ate),
                "datasConcluidas", datas
        ));
    }

    @GetMapping("/{habitoId}/historico-progresso")
    public Historico<ProgressHistoryDTO> historicoProgresso(
            @PathVariable UUID habitoId,
            @RequestParam String de,
            @RequestParam String ate) {

        LocalDate inicio = LocalDate.parse(de);
        LocalDate fim = LocalDate.parse(ate);

        return concluidoService.getProgressHistory(habitoId, inicio, fim);
    }

    @GetMapping({"/dashboard/usuario", "/dashboard/overview"})
    public HabitoConcluidoService.Resumo dashboardUsuario() {
        return concluidoService.resumo();
    }

    @GetMapping("/dashboard/historico")
    public Historico<ResumoDia> dashboardHistorico(
            @RequestParam(required = false) String de, @RequestParam(required = false) String ate) {
        return concluidoService.historicoDashboard(de == null ? null : LocalDate.parse(de),
                ate == null ? null : LocalDate.parse(ate));
    }
}
