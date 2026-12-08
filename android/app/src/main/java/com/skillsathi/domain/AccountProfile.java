package com.skillsathi.domain;

public final class AccountProfile {
    public final String uid;
    public final String role;
    public final String displayName;
    public final String email;
    public final String accountStatus;

    public AccountProfile(
            String uid,
            String role,
            String displayName,
            String email,
            String accountStatus
    ) {
        this.uid = uid;
        this.role = role;
        this.displayName = displayName;
        this.email = email;
        this.accountStatus = accountStatus;
    }
}
