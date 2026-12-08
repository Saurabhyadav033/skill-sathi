package com.skillsathi.data;

import com.google.android.gms.tasks.Task;
import com.google.android.gms.tasks.Tasks;
import com.google.firebase.auth.AuthResult;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseUser;

public final class AuthRepository {
    private final FirebaseAuth auth;

    public AuthRepository() {
        auth = FirebaseAuth.getInstance();
    }

    public Task<AuthResult> createAccount(String email, String password) {
        return auth.createUserWithEmailAndPassword(email, password);
    }

    public Task<AuthResult> signIn(String email, String password) {
        return auth.signInWithEmailAndPassword(email, password);
    }

    public Task<Void> sendVerificationEmail() {
        FirebaseUser user = auth.getCurrentUser();
        if (user == null) {
            return Tasks.forException(new IllegalStateException("Sign in before requesting email verification."));
        }
        return user.sendEmailVerification();
    }

    public Task<Boolean> refreshEmailVerification() {
        FirebaseUser user = auth.getCurrentUser();
        if (user == null) {
            return Tasks.forException(new IllegalStateException("Your session has expired. Sign in again."));
        }

        return user.reload()
                .continueWithTask(reloadTask -> {
                    if (!reloadTask.isSuccessful()) {
                        return Tasks.forException(failureOf(reloadTask));
                    }
                    return user.getIdToken(true);
                })
                .continueWith(tokenTask -> {
                    if (!tokenTask.isSuccessful()) {
                        throw failureOf(tokenTask);
                    }
                    return user.isEmailVerified();
                });
    }

    public Task<Void> sendPasswordReset(String email) {
        return auth.sendPasswordResetEmail(email);
    }

    public Task<Void> deleteCurrentUser() {
        FirebaseUser user = auth.getCurrentUser();
        if (user == null) {
            return Tasks.forException(new IllegalStateException("The new account could not be found for cleanup."));
        }
        return user.delete();
    }

    public FirebaseUser currentUser() {
        return auth.getCurrentUser();
    }

    public void signOut() {
        auth.signOut();
    }

    private static Exception failureOf(Task<?> task) {
        Exception exception = task.getException();
        return exception != null
                ? exception
                : new IllegalStateException("The authentication request did not complete.");
    }
}
