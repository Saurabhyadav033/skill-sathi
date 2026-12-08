package com.skillsathi.feature.profile;

import com.skillsathi.domain.ProfileSummary;

public final class ProfileUiState {
    public enum Status {
        LOADING,
        LOADED,
        ERROR,
        SIGNED_OUT
    }

    public final Status status;
    public final String message;
    public final ProfileSummary summary;

    private ProfileUiState(Status status, String message, ProfileSummary summary) {
        this.status = status;
        this.message = message;
        this.summary = summary;
    }

    public static ProfileUiState loading() {
        return new ProfileUiState(Status.LOADING, "", null);
    }

    public static ProfileUiState loaded(ProfileSummary summary, String message) {
        return new ProfileUiState(Status.LOADED, message, summary);
    }

    public static ProfileUiState error(String message) {
        return new ProfileUiState(Status.ERROR, message, null);
    }

    public static ProfileUiState signedOut() {
        return new ProfileUiState(Status.SIGNED_OUT, "", null);
    }
}
