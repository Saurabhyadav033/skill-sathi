package com.skillsathi.feature.chatbot;

import android.content.Context;

import com.skillsathi.R;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

final class SkillSathiBot {
    private static final Set<String> STOP_WORDS = new HashSet<>(Arrays.asList(
            "a", "an", "all", "and", "by", "can", "do", "find", "for", "have",
            "help", "hire", "i", "in", "is", "looking", "me", "near", "need",
            "of", "please", "search", "show", "some", "the", "to", "worker", "workers", "with",
            "connect",
            "you", "skill", "skills", "trade"
    ));

    private static final List<SampleWorker> WORKERS = Arrays.asList(
            new SampleWorker(
                    "Arjun Patel",
                    "Electrician",
                    "Jaipur, Rajasthan",
                    "ITI Certificate in Electrical Installation",
                    "6 years",
                    "Residential wiring, lighting installation, and electrical safety checks.",
                    "Wiring, Lighting, Safety checks"
            ),
            new SampleWorker(
                    "Meera Sharma",
                    "Tailor",
                    "Pune, Maharashtra",
                    "Certificate in Garment Construction",
                    "4 years",
                    "Custom alterations, garment fitting, and machine stitching.",
                    "Alterations, Fitting, Stitching"
            ),
            new SampleWorker(
                    "Rafiq Khan",
                    "Plumber",
                    "Bhopal, Madhya Pradesh",
                    "Vocational Certificate in Plumbing",
                    "8 years",
                    "Pipe installation, bathroom fittings, and leak repairs.",
                    "Pipe fitting, Repairs, Installations"
            )
    );

    private SkillSathiBot() {}

    static String reply(Context context, String input) {
        String query = input.trim().toLowerCase(Locale.ROOT);

        if (isGreeting(query)) {
            return context.getString(R.string.chatbot_reply_greeting);
        }
        if (containsAny(query, "what is skill sathi", "what does skill sathi do",
                "about skill sathi", "what is this app")) {
            return context.getString(R.string.chatbot_reply_about);
        }

        boolean asksToSignUp = containsAny(
                query, "register", "sign up", "create", "join", "start"
        );
        if (containsAny(query, "contractor", "employer", "business") && asksToSignUp) {
            return context.getString(R.string.chatbot_reply_contractor_signup);
        }
        if (containsAny(query, "worker", "workman", "tradesperson") && asksToSignUp) {
            return context.getString(R.string.chatbot_reply_worker_signup);
        }
        if (asksToSignUp) {
            return context.getString(R.string.chatbot_reply_signup_role);
        }
        if (asksToSignUp) {
            return context.getString(R.string.chatbot_reply_signup_role);
        }

        if (containsAny(query, "job", "jobs", "vacancy", "vacancies", "employment", "find work")) {
            return context.getString(R.string.chatbot_reply_jobs);
        }

        if (containsAny(query, "find", "search", "hire", "looking for")
                || containsAny(query, "electrician", "electricians", "tailor", "tailors",
                "plumber", "plumbers", "jaipur", "pune", "bhopal", "arjun", "meera", "rafiq",
                "wiring", "stitching", "repairs")) {
            return searchWorkers(context, query);
        }

        if (containsAny(query, "sample", "demo", "real", "fictional")
                && containsAny(query, "profile", "profiles", "worker", "workers", "people", "data")) {
            return context.getString(R.string.chatbot_reply_sample_data);
        }

        if (containsAny(query, "qualification", "experience", "profile", "skills", "skill",
                "resume", "cv")) {
            return context.getString(R.string.chatbot_reply_profile);
        }
        if (containsAny(query, "fee", "fees", "cost", "charge", "price", "payment")) {
            return context.getString(R.string.chatbot_reply_fees);
        }
        if (containsAny(query, "firebase", "login", "log in", "sign in", "account", "verify",
                "email")) {
            return context.getString(R.string.chatbot_reply_account);
        }
        return context.getString(R.string.chatbot_reply_fallback);
    }

    private static String searchWorkers(Context context, String query) {
        List<String> terms = new ArrayList<>();
        for (String token : query.split("[^a-z0-9]+")) {
            if (token.length() < 2 || STOP_WORDS.contains(token)) {
                continue;
            }
            terms.add(token.endsWith("s") ? token.substring(0, token.length() - 1) : token);
        }

        if (terms.isEmpty()) {
            return context.getString(R.string.chatbot_reply_search_prompt);
        }

        List<SampleWorker> matches = new ArrayList<>();
        for (SampleWorker worker : WORKERS) {
            String profileText = worker.searchText().toLowerCase(Locale.ROOT);
            boolean matchesAllTerms = true;
            for (String term : terms) {
                if (!profileText.contains(term)) {
                    matchesAllTerms = false;
                    break;
                }
            }
            if (matchesAllTerms) {
                matches.add(worker);
            }
        }

        if (matches.isEmpty()) {
            return context.getString(R.string.chatbot_reply_search_empty);
        }
        if (matches.size() == 1) {
            SampleWorker worker = matches.get(0);
            return context.getString(
                    R.string.chatbot_reply_search_result,
                    worker.name,
                    worker.role,
                    worker.location,
                    worker.qualification,
                    worker.experience
            );
        }

        List<String> lines = new ArrayList<>();
        for (SampleWorker worker : matches) {
            lines.add(context.getString(
                    R.string.chatbot_reply_profile_line,
                    worker.name,
                    worker.role,
                    worker.location,
                    worker.qualification,
                    worker.experience
            ));
        }
        return context.getString(
                R.string.chatbot_reply_search_results,
                android.text.TextUtils.join("\n", lines)
        );
    }

    private static boolean isGreeting(String query) {
        return query.equals("hi") || query.startsWith("hi ")
                || query.equals("hello") || query.startsWith("hello ")
                || query.equals("hey") || query.startsWith("hey ")
                || query.equals("namaste") || query.startsWith("namaste ");
    }

    private static boolean containsAny(String query, String... values) {
        for (String value : values) {
            if (query.contains(value)) {
                return true;
            }
        }
        return false;
    }

    private static final class SampleWorker {
        private final String name;
        private final String role;
        private final String location;
        private final String qualification;
        private final String experience;
        private final String summary;
        private final String skills;

        private SampleWorker(
                String name,
                String role,
                String location,
                String qualification,
                String experience,
                String summary,
                String skills
        ) {
            this.name = name;
            this.role = role;
            this.location = location;
            this.qualification = qualification;
            this.experience = experience;
            this.summary = summary;
            this.skills = skills;
        }

        private String searchText() {
            return name + " " + role + " " + location + " " + qualification + " "
                    + experience + " " + summary + " " + skills;
        }
    }
}
