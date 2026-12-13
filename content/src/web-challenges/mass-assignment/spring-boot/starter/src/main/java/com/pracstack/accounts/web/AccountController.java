package com.pracstack.accounts.web;

// BEGIN EDITABLE: imports
import com.pracstack.accounts.data.AccountRepository;
import com.pracstack.accounts.model.UserAccount;
import com.pracstack.accounts.security.AppUser;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.databind.json.JsonMapper;
// END EDITABLE: imports

@RestController
public class AccountController {
    private final AccountRepository accounts;
    private final JsonMapper jsonMapper;

    public AccountController(AccountRepository accounts, JsonMapper jsonMapper) {
        this.accounts = accounts;
        this.jsonMapper = jsonMapper;
    }

    /** GET /api/account: the signed-in user's account. */
    @GetMapping("/api/account")
    public AccountView myAccount(@RequestAttribute(AppUser.REQUEST_ATTRIBUTE) AppUser user) {
        return AccountView.of(accounts.findById(user.accountId()).orElseThrow(AccountNotFoundException::new));
    }

    // BEGIN EDITABLE: profile-patch-handler
    /** PATCH /api/account: the signed-in user changes their profile. */
    @PatchMapping("/api/account")
    public AccountView updateProfile(
            @RequestAttribute(AppUser.REQUEST_ATTRIBUTE) AppUser user, @RequestBody Map<String, Object> changes) {
        UserAccount account = accounts.findById(user.accountId()).orElseThrow(AccountNotFoundException::new);
        // Partial update: copies the properties present in the body onto the account.
        jsonMapper.updateValue(account, changes);
        return AccountView.of(accounts.save(account));
    }
    // END EDITABLE: profile-patch-handler

    /** GET /api/admin/accounts/{id}: any account (administrators only). */
    @GetMapping("/api/admin/accounts/{accountId}")
    public AccountView getAccount(
            @RequestAttribute(AppUser.REQUEST_ATTRIBUTE) AppUser user, @PathVariable long accountId) {
        if (!user.isAdmin()) {
            throw new AdminOnlyException();
        }
        return AccountView.of(accounts.findById(accountId).orElseThrow(AccountNotFoundException::new));
    }

    /** PATCH /api/admin/accounts/{id}: an administrator changes a role or a credit limit. */
    @PatchMapping("/api/admin/accounts/{accountId}")
    public AccountView updateAccountAsAdmin(
            @RequestAttribute(AppUser.REQUEST_ATTRIBUTE) AppUser user,
            @PathVariable long accountId,
            @RequestBody AdminAccountUpdate changes) {
        // BEGIN EDITABLE: admin-patch-handler
        // TODO (task "Add the admin-only endpoint"): administrators change role and creditLimitCents.
        throw new UnsupportedOperationException("Not implemented yet.");
        // END EDITABLE: admin-patch-handler
    }
}
