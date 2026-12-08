package com.skillsathi.feature.profile;

import com.google.firebase.firestore.DocumentSnapshot;
import com.skillsathi.domain.AccountProfile;

public final class ProfileEditUiState {
    public enum Status {
        LOADING,
        READY,
        SAVING,
        SAVED,
        ERROR
    }

    public final Status status;
    public final AccountProfile account;
    public final DocumentSnapshot profile;
    public final String message;

    private ProfileEditUiState(
            Status status,
            AccountProfile account,
            DocumentSnapshot profile,
            String message
    ) {
        this.status = status;
        this.account = account;
        this.profile = profile;
        this.message = message;
    }

    public static ProfileEditUiState loading() {
        return new ProfileEditUiState(Status.LOADING, null, null, "");
    }

    public static ProfileEditUiState ready(AccountProfile account, DocumentSnapshot profile) {
        return new ProfileEditUiState(Status.READY, account, profile, "");
    }

    public static ProfileEditUiState saving(AccountProfile account, DocumentSnapshot profile) {
        return new ProfileEditUiState(Status.SAVING, account, profile, "");
    }

    public static ProfileEditUiState saved() {
        return new ProfileEditUiState(Status.SAVED, null, null, "");
    }

    public static ProfileEditUiState error(
            String message,
            AccountProfile account,
            DocumentSnapshot profile
    ) {
        return new ProfileEditUiState(Status.ERROR, account, profile, message);
    }
}
