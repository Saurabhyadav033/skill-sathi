package com.skillsathi.feature.auth;

import com.skillsathi.domain.AccountProfile;

public final class AuthUiState {
    public enum Status {
        IDLE,
        LOADING,
        ERROR,
        VERIFICATION_REQUIRED,
        AUTHENTICATED,
        PASSWORD_RESET_SENT
    }

    public final Status status;
    public final String message;
    public final AccountProfile account;

    private AuthUiState(Status status, String message, AccountProfile account) {
        this.status = status;
        this.message = message;
        this.account = account;
    }

    public static AuthUiState idle() {
        return new AuthUiState(Status.IDLE, "", null);
    }

    public static AuthUiState loading() {
        return new AuthUiState(Status.LOADING, "", null);
    }

    public static AuthUiState error(String message) {
        return new AuthUiState(Status.ERROR, message, null);
    }

    public static AuthUiState verificationRequired(String message) {
        return new AuthUiState(Status.VERIFICATION_REQUIRED, message, null);
    }

    public static AuthUiState authenticated(AccountProfile account) {
        return new AuthUiState(Status.AUTHENTICATED, "", account);
    }

    public static AuthUiState passwordResetSent(String message) {
        return new AuthUiState(Status.PASSWORD_RESET_SENT, message, null);
    }
}
