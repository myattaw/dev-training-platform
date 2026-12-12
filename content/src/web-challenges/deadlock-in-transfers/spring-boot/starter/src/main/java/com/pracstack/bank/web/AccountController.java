package com.pracstack.bank.web;

import com.pracstack.bank.data.AccountRepository;
import com.pracstack.bank.model.Account;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/accounts")
public class AccountController {
    private final AccountRepository accounts;

    public AccountController(AccountRepository accounts) {
        this.accounts = accounts;
    }

    @GetMapping
    public List<Account> all() {
        return accounts.findAllByOrderByIdAsc();
    }

    @GetMapping("/{id}")
    public ResponseEntity<Account> get(@PathVariable long id) {
        return ResponseEntity.of(accounts.findById(id));
    }
}
