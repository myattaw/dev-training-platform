package com.pracstack.bank.web;

import com.pracstack.bank.data.TransferRepository;
import com.pracstack.bank.model.Transfer;
import com.pracstack.bank.service.TransferResult;
import com.pracstack.bank.service.TransferService;
import java.net.URI;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/transfers")
public class TransferController {
    private final TransferService service;
    private final TransferRepository transfers;

    public TransferController(TransferService service, TransferRepository transfers) {
        this.service = service;
        this.transfers = transfers;
    }

    @PostMapping
    public ResponseEntity<?> create(@RequestBody TransferRequest request) {
        Map<String, List<String>> errors = request.validate();
        if (!errors.isEmpty()) return ResponseEntity.badRequest().body(Map.of("errors", errors));
        return switch (service.transfer(request.fromAccountId(), request.toAccountId(), request.amount())) {
            case TransferResult.Completed completed -> {
                Map<String, Object> body = view(completed.transfer());
                body.put("fromBalance", completed.fromBalance());
                body.put("toBalance", completed.toBalance());
                yield ResponseEntity.created(URI.create("/api/transfers/" + completed.transfer().getId())).body(body);
            }
            case TransferResult.InsufficientFunds insufficient -> ResponseEntity.status(422).body(Map.of(
                    "message", "Insufficient funds.",
                    "accountId", insufficient.accountId(),
                    "balance", insufficient.balance()));
            case TransferResult.AccountNotFound notFound -> ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", "Account " + notFound.accountId() + " does not exist."));
        };
    }

    @GetMapping("/{id}")
    public ResponseEntity<Map<String, Object>> get(@PathVariable long id) {
        return ResponseEntity.of(transfers.findById(id).map(TransferController::view));
    }

    private static Map<String, Object> view(Transfer transfer) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("id", transfer.getId());
        body.put("fromAccountId", transfer.getFromAccountId());
        body.put("toAccountId", transfer.getToAccountId());
        body.put("amount", transfer.getAmount());
        return body;
    }
}
