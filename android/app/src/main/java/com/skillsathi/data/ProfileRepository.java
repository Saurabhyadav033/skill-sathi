package com.skillsathi.data;

import com.google.android.gms.tasks.Task;
import com.google.android.gms.tasks.Tasks;
import com.google.firebase.firestore.DocumentSnapshot;
import com.google.firebase.firestore.FieldValue;
import com.google.firebase.firestore.FirebaseFirestore;
import com.google.firebase.firestore.WriteBatch;
import com.skillsathi.domain.AccountProfile;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public final class ProfileRepository {
    public static final String ROLE_WORKER = "worker";
    public static final String ROLE_CONTRACTOR = "contractor";

    private final FirebaseFirestore firestore;

    public ProfileRepository() {
        firestore = FirebaseFirestore.getInstance();
    }

    public Task<Void> createWorkerAccount(
            String uid,
            String displayName,
            String email,
            String category,
            List<String> skills,
            int experienceMonths
    ) {
        Map<String, Object> workerProfile = new HashMap<>();
        workerProfile.put("uid", uid);
        workerProfile.put("category", category);
        workerProfile.put("skills", new ArrayList<>(skills));
        workerProfile.put("experienceMonths", experienceMonths);
        workerProfile.put("availability", "available");
        workerProfile.put("profileVisibility", "public");
        workerProfile.put("updatedAt", FieldValue.serverTimestamp());

        WriteBatch batch = firestore.batch();
        batch.set(firestore.collection("users").document(uid),
                createUserDocument(uid, ROLE_WORKER, displayName, email));
        batch.set(firestore.collection("worker_profiles").document(uid), workerProfile);
        return batch.commit();
    }

    public Task<Void> createContractorAccount(
            String uid,
            String displayName,
            String email,
            String organizationName,
            String businessType
    ) {
        Map<String, Object> contractorProfile = new HashMap<>();
        contractorProfile.put("uid", uid);
        contractorProfile.put("organizationName", organizationName);
        contractorProfile.put("contactName", displayName);
        contractorProfile.put("businessType", businessType);
        contractorProfile.put("verificationStatus", "unverified");
        contractorProfile.put("createdAt", FieldValue.serverTimestamp());
        contractorProfile.put("updatedAt", FieldValue.serverTimestamp());

        WriteBatch batch = firestore.batch();
        batch.set(firestore.collection("users").document(uid),
                createUserDocument(uid, ROLE_CONTRACTOR, displayName, email));
        batch.set(firestore.collection("contractor_profiles").document(uid), contractorProfile);
        return batch.commit();
    }

    public Task<Void> updateWorkerProfile(
            String uid,
            String displayName,
            String category,
            String headline,
            String bio,
            List<String> skills,
            int experienceMonths
    ) {
        Map<String, Object> userUpdates = new HashMap<>();
        userUpdates.put("displayName", displayName);
        userUpdates.put("updatedAt", FieldValue.serverTimestamp());

        Map<String, Object> profileUpdates = new HashMap<>();
        profileUpdates.put("category", category);
        profileUpdates.put("headline", headline);
        profileUpdates.put("bio", bio);
        profileUpdates.put("skills", new ArrayList<>(skills));
        profileUpdates.put("experienceMonths", experienceMonths);
        profileUpdates.put("updatedAt", FieldValue.serverTimestamp());

        WriteBatch batch = firestore.batch();
        batch.update(firestore.collection("users").document(uid), userUpdates);
        batch.update(firestore.collection("worker_profiles").document(uid), profileUpdates);
        return batch.commit();
    }

    public Task<Void> updateContractorProfile(
            String uid,
            String displayName,
            String organizationName,
            String businessType,
            String description
    ) {
        Map<String, Object> userUpdates = new HashMap<>();
        userUpdates.put("displayName", displayName);
        userUpdates.put("updatedAt", FieldValue.serverTimestamp());

        Map<String, Object> profileUpdates = new HashMap<>();
        profileUpdates.put("contactName", displayName);
        profileUpdates.put("organizationName", organizationName);
        profileUpdates.put("businessType", businessType);
        profileUpdates.put("description", description);
        profileUpdates.put("updatedAt", FieldValue.serverTimestamp());

        WriteBatch batch = firestore.batch();
        batch.update(firestore.collection("users").document(uid), userUpdates);
        batch.update(firestore.collection("contractor_profiles").document(uid), profileUpdates);
        return batch.commit();
    }

    public Task<AccountProfile> getAccount(String uid) {
        return firestore.collection("users").document(uid).get()
                .continueWith(task -> {
                    if (!task.isSuccessful()) {
                        throw failureOf(task);
                    }

                    DocumentSnapshot document = task.getResult();
                    if (document == null || !document.exists()) {
                        throw new IllegalStateException(
                                "Account setup is incomplete. Sign out and contact support.");
                    }

                    String role = document.getString("role");
                    if (!ROLE_WORKER.equals(role) && !ROLE_CONTRACTOR.equals(role)) {
                        throw new IllegalStateException("This account has an unsupported role.");
                    }

                    return new AccountProfile(
                            uid,
                            role,
                            valueOrEmpty(document.getString("displayName")),
                            valueOrEmpty(document.getString("email")),
                            valueOrEmpty(document.getString("accountStatus"))
                    );
                });
    }

    public Task<DocumentSnapshot> getRoleProfile(String uid, String role) {
        if (ROLE_WORKER.equals(role)) {
            return firestore.collection("worker_profiles").document(uid).get();
        }
        if (ROLE_CONTRACTOR.equals(role)) {
            return firestore.collection("contractor_profiles").document(uid).get();
        }
        return Tasks.forException(new IllegalArgumentException("Unsupported account role."));
    }

    public Task<Void> activateVerifiedAccount(String uid) {
        Map<String, Object> updates = new HashMap<>();
        updates.put("accountStatus", "active");
        updates.put("emailVerified", true);
        updates.put("updatedAt", FieldValue.serverTimestamp());
        return firestore.collection("users").document(uid).update(updates);
    }

    private static Map<String, Object> createUserDocument(
            String uid,
            String role,
            String displayName,
            String email
    ) {
        Map<String, Object> user = new HashMap<>();
        user.put("uid", uid);
        user.put("role", role);
        user.put("displayName", displayName);
        user.put("email", email);
        user.put("accountStatus", "pending");
        user.put("emailVerified", false);
        user.put("createdAt", FieldValue.serverTimestamp());
        user.put("updatedAt", FieldValue.serverTimestamp());
        return user;
    }

    private static String valueOrEmpty(String value) {
        return value == null ? "" : value;
    }

    private static Exception failureOf(Task<?> task) {
        Exception exception = task.getException();
        return exception != null
                ? exception
                : new IllegalStateException("The profile request did not complete.");
    }
}
