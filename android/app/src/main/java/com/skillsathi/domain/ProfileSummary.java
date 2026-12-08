package com.skillsathi.domain;

import java.util.List;

public final class ProfileSummary {
    public final AccountProfile account;
    public final List<String> details;
    public final boolean emailVerified;

    public ProfileSummary(AccountProfile account, List<String> details, boolean emailVerified) {
        this.account = account;
        this.details = details;
        this.emailVerified = emailVerified;
    }
}
