package com.skillsathi.feature.chatbot;

import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.View;
import android.view.inputmethod.EditorInfo;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import androidx.appcompat.app.AppCompatActivity;

import com.google.android.material.button.MaterialButton;
import com.skillsathi.R;

public final class ChatbotActivity extends AppCompatActivity {
    private LinearLayout messages;
    private ScrollView scrollView;
    private EditText messageInput;
    private MaterialButton sendButton;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_chatbot);

        messages = findViewById(R.id.chatbot_messages);
        scrollView = findViewById(R.id.chatbot_scroll);
        messageInput = findViewById(R.id.chatbot_input);
        sendButton = findViewById(R.id.chatbot_send);

        appendMessage(getString(R.string.chatbot_welcome), false);
        sendButton.setEnabled(false);
        sendButton.setOnClickListener(view -> sendCurrentMessage());
        messageInput.addTextChangedListener(new TextWatcher() {
            @Override
            public void beforeTextChanged(CharSequence value, int start, int count, int after) {}

            @Override
            public void onTextChanged(CharSequence value, int start, int before, int count) {
                sendButton.setEnabled(value.toString().trim().length() > 0);
            }

            @Override
            public void afterTextChanged(Editable value) {}
        });
        messageInput.setOnEditorActionListener((view, actionId, event) -> {
            if (actionId == EditorInfo.IME_ACTION_SEND) {
                sendCurrentMessage();
                return true;
            }
            return false;
        });

        findViewById(R.id.chatbot_suggestion_worker).setOnClickListener(view ->
                sendSuggestedMessage(R.string.chatbot_worker_signup_query));
        findViewById(R.id.chatbot_suggestion_search).setOnClickListener(view ->
                sendSuggestedMessage(R.string.chatbot_search_query));
        findViewById(R.id.chatbot_suggestion_jobs).setOnClickListener(view ->
                sendSuggestedMessage(R.string.chatbot_jobs_query));
    }

    private void sendSuggestedMessage(int messageResource) {
        String message = getString(messageResource);
        appendMessage(message, true);
        appendMessage(SkillSathiBot.reply(this, message), false);
    }

    private void sendCurrentMessage() {
        String message = messageInput.getText().toString().trim();
        if (message.isEmpty()) {
            return;
        }

        appendMessage(message, true);
        messageInput.setText("");
        appendMessage(SkillSathiBot.reply(this, message), false);
    }

    private void appendMessage(String text, boolean isUser) {
        TextView messageView = new TextView(this);
        messageView.setText(text);
        messageView.setTextSize(14);
        messageView.setTextColor(isUser ? Color.WHITE : getColor(R.color.ss_navy));
        messageView.setPadding(dp(13), dp(10), dp(13), dp(10));
        messageView.setMaxWidth(getResources().getDisplayMetrics().widthPixels - dp(96));

        GradientDrawable bubble = new GradientDrawable();
        bubble.setColor(isUser ? getColor(R.color.ss_blue) : Color.WHITE);
        bubble.setCornerRadius(dp(14));
        messageView.setBackground(bubble);
        messageView.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);

        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
        );
        params.gravity = isUser ? Gravity.END : Gravity.START;
        params.bottomMargin = dp(9);
        messages.addView(messageView, params);
        scrollView.post(() -> scrollView.fullScroll(View.FOCUS_DOWN));
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }
}
